#!/usr/bin/env python3
"""
Checks every original textbook PDF is live on nursinguganda.com and byte-exact.

Compares each URL in assets/data/ebook-originals.json against the live site:
HTTP status, Content-Type, and Content-Length vs the local file size.

    python scripts/verify_live_ebooks.py
"""
import concurrent.futures as cf
import json
import os
import ssl
import sys
import urllib.request

SITE = "https://nursinguganda.com"
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0 Safari/537.36")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = os.path.join(ROOT, "assets", "data", "ebook-originals.json")


def check(book, ctx):
    url = SITE + book["url"]
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=45, context=ctx) as r:
            return {
                "slug": book["slug"],
                "status": r.status,
                "length": int(r.headers.get("content-length") or -1),
                "type": (r.headers.get("content-type") or "").split(";")[0],
                "want": book["bytes"],
            }
    except Exception as exc:
        return {"slug": book["slug"], "status": str(exc)[:60],
                "length": -1, "type": "", "want": book["bytes"]}


def main():
    books = json.load(open(MANIFEST, encoding="utf-8"))["books"]
    ctx = ssl.create_default_context()
    with cf.ThreadPoolExecutor(max_workers=8) as ex:
        rows = list(ex.map(lambda b: check(b, ctx), books))

    good = [r for r in rows
            if r["status"] == 200 and r["length"] == r["want"]
            and r["type"] == "application/pdf"]
    bad = [r for r in rows if r not in good]

    print(f"live and byte-exact: {len(good)}/{len(books)}")
    total = sum(r["want"] for r in good)
    print(f"serving {total / 1048576:.0f} MB of original textbooks")

    if bad:
        print(f"\n{len(bad)} problem(s):")
        for r in bad:
            print(f"  {r['slug']}")
            print(f"     status={r['status']} got={r['length']} "
                  f"want={r['want']} type={r['type'] or '-'}")
        sys.exit(1)
    print("\nAll original textbooks are live.")


if __name__ == "__main__":
    main()
