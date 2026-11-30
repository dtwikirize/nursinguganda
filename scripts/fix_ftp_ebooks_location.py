#!/usr/bin/env python3
"""
Moves the uploaded textbook PDFs into the real document root.

The first upload wrote to /assets/ebooks relative to the FTP chroot (the account
home), but this site is served by the Node app in /nodejs -- see server.js, which
mounts __dirname/assets at the /assets URL. The files uploaded fine and served
as 404.

This relocates them with a server-side FTP rename: instant, no re-upload.

Diagnose only (default -- changes nothing):
    python scripts/fix_ftp_ebooks_location.py

Apply:
    python scripts/fix_ftp_ebooks_location.py --apply

Override the detected root:
    python scripts/fix_ftp_ebooks_location.py --apply --root /nodejs
"""
import ftplib
import getpass
import os
import ssl
import sys

HOST = "ftp.nursinguganda.com"
SOURCE = "/assets/ebooks"              # where the first upload landed
PROBE = "assets/data/ebooks.json"      # known to serve 200 on the live site
CANDIDATE_ROOTS = ["/nodejs", "/public_html", "/", "/hbuilds"]


def connect(user, password):
    ctx = ssl._create_unverified_context()
    ftp = ftplib.FTP_TLS(context=ctx, timeout=180)
    ftp.connect(HOST, 21)
    ftp.login(user, password)
    ftp.prot_p()
    ftp.set_pasv(True)
    return ftp


def has_file(ftp, path):
    try:
        ftp.voidcmd("TYPE I")
        return ftp.size(path)
    except Exception:
        return None


def is_dir(ftp, path):
    cur = ftp.pwd()
    try:
        ftp.cwd(path)
        return True
    except Exception:
        return False
    finally:
        try:
            ftp.cwd(cur)
        except Exception:
            pass


def pdfs_in(ftp, path):
    try:
        ftp.cwd(path)
        return sorted(f.rsplit("/", 1)[-1] for f in ftp.nlst()
                      if f.lower().endswith(".pdf"))
    except Exception:
        return []


def main():
    apply_now = "--apply" in sys.argv
    root = None
    if "--root" in sys.argv:
        root = sys.argv[sys.argv.index("--root") + 1].rstrip("/")

    user = os.environ.get("FTP_USERNAME") or input("FTP username: ").strip()
    password = os.environ.get("FTP_PASSWORD") or getpass.getpass("FTP password: ")

    ftp = connect(user, password)
    print(f"login directory: {ftp.pwd()}\n")

    source_pdfs = pdfs_in(ftp, SOURCE)
    print(f"PDFs at {SOURCE}: {len(source_pdfs)}")

    # Identify the document root by finding the file we know serves live.
    if root:
        size = has_file(ftp, f"{root}/{PROBE}")
        print(f"using --root {root}  ({PROBE} "
              f"{'found, ' + str(size) + ' bytes' if size else 'NOT FOUND'})")
    else:
        for cand in CANDIDATE_ROOTS:
            base = "" if cand == "/" else cand
            size = has_file(ftp, f"{base}/{PROBE}")
            print(f"  {cand:16} {PROBE} -> "
                  f"{str(size) + ' bytes' if size else 'not found'}")
            if size and root is None:
                root = base or "/"
        print()

    if not root:
        print(f"Could not find {PROBE} under any candidate root.")
        ftp.quit()
        sys.exit(1)

    base = "" if root == "/" else root
    target = f"{base}/assets/ebooks"
    existing = pdfs_in(ftp, target) if is_dir(ftp, target) else []

    print(f"\ndocument root : {root}")
    print(f"move          : {SOURCE}  ->  {target}")
    print(f"               {len(source_pdfs)} PDFs to move, "
          f"{len(existing)} already at target")

    if not apply_now:
        print("\nDiagnose only. Re-run with --apply to perform the move.")
        ftp.quit()
        return

    if not source_pdfs:
        print("\nNothing to move.")
        ftp.quit()
        return

    moved = failed = 0
    if not is_dir(ftp, target):
        # Fast path: rename the whole directory in one operation.
        try:
            ftp.rename(SOURCE, target)
            moved = len(source_pdfs)
            print(f"\nrenamed {SOURCE} -> {target} ({moved} PDFs)")
        except Exception as exc:
            print(f"\ndirectory rename failed ({exc}); moving file by file")
            ftp.mkd(target)

    if moved == 0:
        for i, name in enumerate(source_pdfs, 1):
            try:
                ftp.rename(f"{SOURCE}/{name}", f"{target}/{name}")
                moved += 1
                print(f"[{i:2}/{len(source_pdfs)}] moved {name}")
            except Exception as exc:
                failed += 1
                print(f"[{i:2}/{len(source_pdfs)}] FAIL  {name}: {exc}")

    final = pdfs_in(ftp, target)
    print(f"\n{len(final)} PDFs now at {target}  (moved {moved}, failed {failed})")

    # Remove the stray directory next to Hostinger's DO_NOT_UPLOAD_HERE marker.
    if not pdfs_in(ftp, SOURCE):
        for path in (SOURCE, "/assets"):
            try:
                ftp.rmd(path)
                print(f"removed empty {path}")
            except Exception:
                pass

    ftp.quit()
    print("\nVerify: python scripts/verify_live_ebooks.py")


if __name__ == "__main__":
    main()
