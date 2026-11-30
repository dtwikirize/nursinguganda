#!/usr/bin/env python3
"""
Uploads the original textbook PDFs in assets/ebooks/ to Hostinger over FTPS.

The PDFs (~420 MB) are far too large for git, so they are not part of the normal
dist/ deploy. They are uploaded straight to the web root once and left there:
the FTPS mirror in .github/workflows/deploy.yml runs WITHOUT --delete, so a
routine deploy never removes them.

Re-running this is safe and cheap. Every file is size-checked against the server
first, so already-uploaded books are skipped -- which also makes it the way to
resume after an interrupted run, or to top up after adding a book.

Usage (PowerShell):
    $env:FTP_USERNAME="your_user"; $env:FTP_PASSWORD="your_pass"
    python scripts/upload_original_ebooks.py

Usage (Git Bash):
    FTP_USERNAME=your_user FTP_PASSWORD=your_pass python scripts/upload_original_ebooks.py

With no environment variables set it prompts for the credentials instead.
"""
import ftplib
import getpass
import os
import ssl
import sys
import time

HOST = "ftp.nursinguganda.com"
# Generous: a 60 MB book on a 0.2 MB/s uplink needs ~5 minutes, and the control
# connection must stay alive long enough to read the server's "226 Transfer
# complete" at the end of it. A short timeout kills big files, not slow ones.
TIMEOUT = int(os.environ.get("FTP_TIMEOUT", "900"))
# The FTP login is chrooted to the account home, whose children are
# public_html/, nodejs/, hbuilds/ and Hostinger's DO_NOT_UPLOAD_HERE marker.
# This site is served by the Node app in /nodejs -- server.js mounts
# __dirname/assets at the /assets URL -- so the web root is /nodejs, NOT the
# login directory and NOT public_html. Writing to "/assets/ebooks" uploads
# successfully and then serves 404.
REMOTE_DIR = os.environ.get("FTP_REMOTE_DIR", "/nodejs/assets/ebooks")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCAL_DIR = os.path.join(ROOT, "assets", "ebooks")
RETRIES = 4


def human(n):
    return f"{n / 1048576:.1f} MB"


def connect(user, password):
    # Matches `ssl:verify-certificate no` in .github/workflows/deploy.yml --
    # Hostinger's FTP certificate does not match the bare hostname.
    ctx = ssl._create_unverified_context()
    ftp = ftplib.FTP_TLS(context=ctx, timeout=TIMEOUT)
    ftp.connect(HOST, 21)
    ftp.login(user, password)
    ftp.prot_p()          # encrypt the data channel, not just the commands
    ftp.set_pasv(True)
    return ftp


def ensure_remote_dir(ftp, path):
    parts = [p for p in path.split("/") if p]
    ftp.cwd("/")
    for part in parts:
        try:
            ftp.cwd(part)
        except ftplib.error_perm:
            ftp.mkd(part)
            ftp.cwd(part)


def remote_size(ftp, name):
    try:
        ftp.voidcmd("TYPE I")
        return ftp.size(name)
    except Exception:
        return None


def main():
    if not os.path.isdir(LOCAL_DIR):
        sys.exit(f"No {LOCAL_DIR}\nRun: node scripts/map_original_ebooks.js && "
                 f"python scripts/prepare_original_ebooks.py")

    files = sorted(f for f in os.listdir(LOCAL_DIR) if f.lower().endswith(".pdf")
                   and f != "_work.pdf")
    if not files:
        sys.exit(f"No PDFs in {LOCAL_DIR}")

    total = sum(os.path.getsize(os.path.join(LOCAL_DIR, f)) for f in files)
    print(f"{len(files)} PDFs, {human(total)} -> ftps://{HOST}{REMOTE_DIR}/\n")

    user = os.environ.get("FTP_USERNAME") or input("FTP username: ").strip()
    password = os.environ.get("FTP_PASSWORD") or getpass.getpass("FTP password: ")

    ftp = connect(user, password)
    ensure_remote_dir(ftp, REMOTE_DIR)
    print(f"Connected as {user}\n")

    sent = skipped = failed = 0
    sent_bytes = 0
    t_start = time.time()

    for i, name in enumerate(files, 1):
        local = os.path.join(LOCAL_DIR, name)
        size = os.path.getsize(local)

        if remote_size(ftp, name) == size:
            skipped += 1
            print(f"[{i:2}/{len(files)}] skip  {human(size):>9}  {name}")
            continue

        for attempt in range(1, RETRIES + 1):
            try:
                # A timeout can fire after the bytes actually landed -- the data
                # transfer finished but the "226" never made it back. Check the
                # server before resending several minutes of upload.
                if attempt > 1 and remote_size(ftp, name) == size:
                    sent += 1
                    sent_bytes += size
                    print(f"[{i:2}/{len(files)}] ok    {human(size):>9}  "
                          f"(landed despite the timeout)  {name}")
                    break

                t0 = time.time()
                with open(local, "rb") as fh:
                    ftp.storbinary(f"STOR {name}", fh, blocksize=1024 * 256)
                dt = max(time.time() - t0, 0.001)
                sent += 1
                sent_bytes += size
                print(f"[{i:2}/{len(files)}] sent  {human(size):>9}  "
                      f"{size / 1048576 / dt:5.1f} MB/s  {name}")
                break
            except Exception as exc:
                if attempt == RETRIES:
                    failed += 1
                    print(f"[{i:2}/{len(files)}] FAIL  {name}: {exc}")
                else:
                    print(f"   retry {attempt}/{RETRIES - 1} after {exc}")
                    try:
                        ftp.quit()
                    except Exception:
                        pass
                    try:
                        ftp = connect(user, password)
                        ensure_remote_dir(ftp, REMOTE_DIR)
                    except Exception as reconnect_exc:
                        failed += 1
                        print(f"[{i:2}/{len(files)}] FAIL  {name}: "
                              f"reconnect failed: {reconnect_exc}")
                        break

    try:
        ftp.quit()
    except Exception:
        pass

    mins = (time.time() - t_start) / 60
    print(f"\nsent {sent}, skipped {skipped}, failed {failed} "
          f"({human(sent_bytes)} in {mins:.1f} min)")
    if failed:
        print("Re-run to retry the failures -- completed files are skipped.")
        sys.exit(1)
    print(f"Spot-check: https://nursinguganda.com{REMOTE_DIR}/"
          f"book-clinical-methods-in-cardiology.pdf")


if __name__ == "__main__":
    main()
