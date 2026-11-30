#!/usr/bin/env python3
"""
Prepares the original textbook PDFs for hosting.

Reads assets/data/ebook-originals.map.json (written by scripts/map_original_ebooks.js),
optimises each source PDF from extracted/, and writes it to assets/ebooks/<slug>.pdf
along with a manifest at assets/data/ebook-originals.json.

Optimisation is deliberately conservative: images are only re-encoded when that saves
real weight, and the optimised file is only kept when it is at least ACCEPT_GAIN
smaller than the source AND preserves the original page count. Otherwise the source
PDF is copied through byte-for-byte. Fidelity beats bytes.

Run locally (needs PyMuPDF):  python scripts/prepare_original_ebooks.py
"""
import json, os, shutil, sys, time
import fitz

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAP = os.path.join(ROOT, "assets", "data", "ebook-originals.map.json")
OUT_DIR = os.path.join(ROOT, "assets", "ebooks")
MANIFEST = os.path.join(ROOT, "assets", "data", "ebook-originals.json")

MAX_DIM = 1500        # ~150 DPI across a 10in page
JPEG_QUALITY = 80
MIN_PIXELS = 700      # leave small inline figures and icons untouched
MIN_BYTES = 32_000    # only bother with images that actually weigh something
ACCEPT_GAIN = 0.20    # keep the optimised file only if it saves >= 20%


def optimise(src, dst):
    doc = fitz.open(src)
    seen = set()
    for pno in range(doc.page_count):
        page = doc[pno]
        for img in doc.get_page_images(pno, full=True):
            xref, smask, w, h = img[0], img[1], img[2], img[3]
            if xref in seen or smask:
                continue  # skip masked images so transparency survives
            seen.add(xref)
            if max(w, h) <= MIN_PIXELS:
                continue
            try:
                old = len(doc.extract_image(xref)["image"])
            except Exception:
                continue
            if old < MIN_BYTES:
                continue
            try:
                pix = fitz.Pixmap(doc, xref)
                if pix.n - pix.alpha >= 4:
                    pix = fitz.Pixmap(fitz.csRGB, pix)
                if pix.alpha:
                    pix = fitz.Pixmap(pix, 0)
                scale = min(1.0, MAX_DIM / max(pix.width, pix.height))
                if scale < 1.0:
                    pix = fitz.Pixmap(pix, int(pix.width * scale), int(pix.height * scale), None)
                new = pix.tobytes("jpeg", jpg_quality=JPEG_QUALITY)
                pix = None
            except Exception:
                continue
            if len(new) < old * 0.85:
                try:
                    page.replace_image(xref, stream=new)
                except Exception:
                    pass
    doc.save(dst, garbage=4, deflate=True, deflate_images=True,
             deflate_fonts=True, clean=True)
    pages = doc.page_count
    doc.close()
    return pages


def main():
    data = json.load(open(MAP, encoding="utf-8"))
    os.makedirs(OUT_DIR, exist_ok=True)
    tmp = os.path.join(OUT_DIR, "_work.pdf")
    manifest, src_total, out_total = [], 0, 0

    for i, entry in enumerate(data["mapping"], 1):
        slug, src = entry["slug"], os.path.join(ROOT, entry["source"])
        dst = os.path.join(OUT_DIR, slug + ".pdf")
        src_bytes = os.path.getsize(src)
        t0 = time.time()

        try:
            src_pages = fitz.open(src).page_count
        except Exception as exc:
            print(f"[{i:2}/79] SKIP {slug}: unreadable ({exc})", flush=True)
            continue

        compressed = False
        try:
            out_pages = optimise(src, tmp)
            gain = 1 - os.path.getsize(tmp) / src_bytes
            if out_pages == src_pages and gain >= ACCEPT_GAIN:
                shutil.move(tmp, dst)
                compressed = True
            else:
                shutil.copyfile(src, dst)
                if os.path.exists(tmp):
                    os.remove(tmp)
        except Exception as exc:
            print(f"   ! optimise failed for {slug} ({exc}); copying source", flush=True)
            shutil.copyfile(src, dst)
            if os.path.exists(tmp):
                os.remove(tmp)

        out_bytes = os.path.getsize(dst)
        src_total += src_bytes
        out_total += out_bytes
        manifest.append({
            "slug": slug,
            "title": entry["title"],
            "category": entry["category"],
            "url": "/assets/ebooks/%s.pdf" % slug,
            "bytes": out_bytes,
            "pages": src_pages,
            "optimised": compressed,
        })
        tag = "opt " if compressed else "copy"
        print(f"[{i:2}/79] {tag} {src_bytes/1048576:6.1f} -> {out_bytes/1048576:6.1f}MB  "
              f"{time.time()-t0:5.1f}s  {slug}", flush=True)

    manifest.sort(key=lambda m: m["slug"])
    json.dump({"total": len(manifest), "books": manifest},
              open(MANIFEST, "w", encoding="utf-8"), indent=2)
    print(f"\nDONE  {len(manifest)} books  {src_total/1048576:.0f}MB -> "
          f"{out_total/1048576:.0f}MB  ({100 - out_total*100/src_total:.0f}% smaller)")


if __name__ == "__main__":
    main()
