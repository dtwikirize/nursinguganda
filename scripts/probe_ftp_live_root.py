#!/usr/bin/env python3
"""
Identifies which FTP directory actually serves nursinguganda.com.

Guessing from directory names has been wrong twice: /nodejs holds a stale build,
/hbuilds/last-source is a deploy snapshot, /public_html holds only .htaccess.
So instead of inferring, this writes a tiny uniquely-named marker file into each
candidate's assets/ directory, fetches https://nursinguganda.com/assets/<marker>
over HTTPS, and reports which candidate the live site served it from.

Every marker is deleted afterwards, whether or not it was found.

    python scripts/probe_ftp_live_root.py
"""
import ftplib
import getpass
import io
import os
import ssl
import urllib.request
import uuid

HOST = "ftp.nursinguganda.com"
SITE = "https://nursinguganda.com"
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0 Safari/537.36")

CANDIDATES = [
    "/nodejs/assets",
    "/hbuilds/last-source/assets",
    "/hbuilds/current/nodejs/assets",
    "/hbuilds/current/public_html/assets",
    "/public_html/assets",
    "/assets",
]


def connect(user, password):
    ctx = ssl._create_unverified_context()
    ftp = ftplib.FTP_TLS(context=ctx, timeout=120)
    ftp.connect(HOST, 21)
    ftp.login(user, password)
    ftp.prot_p()
    ftp.set_pasv(True)
    return ftp


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=30,
                                    context=ssl.create_default_context()) as r:
            return r.status, r.read(200).decode("utf-8", "replace").strip()
    except Exception as exc:
        return None, str(exc)[:50]


def main():
    user = os.environ.get("FTP_USERNAME") or input("FTP username: ").strip()
    password = os.environ.get("FTP_PASSWORD") or getpass.getpass("FTP password: ")

    ftp = connect(user, password)
    print(f"login directory: {ftp.pwd()}\n")

    token = uuid.uuid4().hex[:12]
    placed = []

    for cand in CANDIDATES:
        name = f"nu-probe-{token}-{len(placed)}.txt"
        marker = f"{cand}/{name}"
        body = f"{cand}\n".encode()
        try:
            ftp.storbinary(f"STOR {marker}", io.BytesIO(body))
            placed.append((cand, name, marker))
            print(f"  placed marker in {cand}")
        except Exception as exc:
            print(f"  skip  {cand}: {str(exc)[:60]}")

    if not placed:
        print("\nCould not write to any candidate directory.")
        ftp.quit()
        return

    print("\nfetching over HTTPS...\n")
    winner = None
    for cand, name, _ in placed:
        status, body = fetch(f"{SITE}/assets/{name}")
        if status == 200:
            print(f"  LIVE -> {cand}   (served, body={body!r})")
            winner = cand
        else:
            print(f"  ---     {cand}   ({body})")

    print("\ncleaning up markers")
    for _, _, marker in placed:
        try:
            ftp.delete(marker)
        except Exception:
            pass

    print()
    if winner:
        root = winner.rsplit("/assets", 1)[0] or "/"
        print(f"document root : {root}")
        print(f"PDFs belong at: {winner}/ebooks")
        print(f"\nMove them:\n  python scripts/fix_ftp_ebooks_location.py "
              f"--apply --root {root}")
    else:
        print("No candidate served the marker.")
        print("The live site is not served from this FTP account "
              "(CDN, different host, or a path not listed above).")
    try:
        ftp.quit()
    except Exception:
        pass


if __name__ == "__main__":
    main()
