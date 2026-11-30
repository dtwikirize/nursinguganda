#!/usr/bin/env python3
"""
Locates the real document root on the Hostinger FTP account.

Rather than guessing at conventional paths, this searches for a file that is
known to be live on the site -- assets/data/ebooks.json -- and reports every
directory that contains it. That directory is the document root.

    python scripts/find_ftp_web_root.py

Set FTP_USERNAME / FTP_PASSWORD to skip the prompts:
    $env:FTP_USERNAME="user"; $env:FTP_PASSWORD="pass"
"""
import ftplib
import getpass
import os
import ssl

HOST = "ftp.nursinguganda.com"
PROBE = "assets/data/ebooks.json"   # known to serve 200 on the live site
MAX_DEPTH = 3
SKIP = {".", "..", "node_modules", ".git", "DO_NOT_UPLOAD_HERE"}


def connect(user, password):
    ctx = ssl._create_unverified_context()
    ftp = ftplib.FTP_TLS(context=ctx, timeout=120)
    ftp.connect(HOST, 21)
    ftp.login(user, password)
    ftp.prot_p()
    ftp.set_pasv(True)
    return ftp


def entries(ftp, path):
    try:
        ftp.cwd(path)
        return [e for e in ftp.nlst() if e.strip("/") not in SKIP]
    except Exception:
        return []


def is_dir(ftp, path):
    try:
        ftp.cwd(path)
        return True
    except Exception:
        return False


def has_file(ftp, path):
    try:
        ftp.voidcmd("TYPE I")
        return ftp.size(path) is not None
    except Exception:
        return False


def main():
    user = os.environ.get("FTP_USERNAME") or input("FTP username: ").strip()
    password = os.environ.get("FTP_PASSWORD") or getpass.getpass("FTP password: ")

    ftp = connect(user, password)
    print(f"login directory: {ftp.pwd()}\n")

    found, seen = [], set()
    queue = [("/", 0)]

    while queue:
        path, depth = queue.pop(0)
        norm = path.rstrip("/") or "/"
        if norm in seen or depth > MAX_DEPTH:
            continue
        seen.add(norm)

        base = "" if norm == "/" else norm
        if has_file(ftp, f"{base}/{PROBE}"):
            size = ftp.size(f"{base}/{PROBE}")
            found.append((norm, size))
            print(f"  FOUND document root: {norm}   ({PROBE} = {size} bytes)")

        kids = entries(ftp, norm)
        print(f"{norm:46} {len(kids):3} entries  {kids[:6]}")
        for k in kids:
            child = f"{base}/{k}"
            if is_dir(ftp, child):
                queue.append((child, depth + 1))

    print()
    if not found:
        print(f"No directory containing {PROBE} was reachable within "
              f"{MAX_DEPTH} levels.")
        print("Paste the tree above and I'll pick the right target.")
    else:
        for path, size in found:
            print(f"document root : {path}")
            print(f"PDFs belong at: {path.rstrip('/')}/assets/ebooks")
    ftp.quit()


if __name__ == "__main__":
    main()
