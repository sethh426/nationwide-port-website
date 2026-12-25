"""Health check or supervised switch between two already verified PORT releases."""
import argparse
import fcntl
import http.client
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import time

ROOT = Path("/opt/port-releases")
HOST = "nationwideport.com"
SHA = re.compile("[a-f0-9]{40}")
SERVICE = "port-intelligence.service"


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def installed(root, commit):
    require(SHA.fullmatch(commit), "Invalid version")
    release = root / commit
    require(release.resolve(strict=True) == release, "Unexpected release path")
    for name in ["COMMIT", "intelligence/server/http.ts", "intelligence/dist-admin/admin.html"]:
        file = release / name
        require(file.resolve(strict=True) == file and file.is_file(), "Missing release component")
    require((release / "COMMIT").read_text().strip() == commit, "Release identity mismatch")
    return release


def trusted(path):
    stat = path.lstat()
    require(not stat.st_uid and not (stat.st_mode & 0o022), "Untrusted release installation")


def promote(root, commit):
    # Both the service and nginx follow this one pointer.
    tmp = root / (".pending-" + secrets.token_hex(12))
    tmp.symlink_to(commit, target_is_directory=True)
    try:
        os.replace(tmp, root / "current")
    finally:
        tmp.unlink(missing_ok=True)


def switch(root, target, restart, check):
    with (root / ".switch.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        previous = os.readlink(root / "current")
        old, new = installed(root, previous), installed(root, target)
        check(old)
        if previous == target:
            return
        try:
            promote(root, target)
            restart()
            check(new)
        except BaseException as failure:
            try:
                promote(root, previous)
                restart()
                check(old)
            except BaseException as recovery:
                raise RuntimeError("Rollback health failed. Manual recovery required.") from recovery
            raise RuntimeError("Release failed. Previous version restored and checked.") from failure


def edge(path, status, private=True):
    raw = subprocess.run(
        ["/usr/bin/curl", "-q", "--silent", "--max-time", "4", "--noproxy", "*",
         "--resolve", HOST + ":443:127.0.0.1", "--http1.1", "-i", "https://" + HOST + path],
        check=True, capture_output=True, timeout=6, env={"PATH": "/usr/bin:/bin"}
    ).stdout
    header, _, body = raw.partition(b"\r\n\r\n")
    require(header.split()[1] == str(status).encode(), "Unexpected edge status")
    if private:
        lines = header.lower().splitlines()
        for name, expected in [(b"x-robots-tag:", b"noindex"), (b"cache-control:", b"no-store")]:
            require(any(line.startswith(name) and expected in line for line in lines),
                    "Private headers missing")
    return body


def probe(release):
    token = os.environ.get("PORT_INQUIRY_TOKEN", "")
    require(len(token) >= 43, "Missing readiness credential")
    conn = http.client.HTTPConnection("127.0.0.1", 8788, timeout=4)
    try:
        conn.request("GET", "/internal/release/ready", headers={"Authorization": token})
        reply = conn.getresponse()
        require(reply.status == 200 and json.loads(reply.read(512)) ==
                {"ok": True, "commit": release.name}, "Unexpected API identity or storage failure")
    finally:
        conn.close()
    edge("/api/admin/status", 401)
    edge("/internal/release/ready", 404, private=False)
    html = edge("/private/admin.html", 200)
    folder = release / "intelligence/dist-admin"
    require(html == (folder / "admin.html").read_bytes(), "Stale admin shell")
    assets = re.findall(rb'/private/(assets/[A-Za-z0-9_-]+\.(?:js|css))"', html)
    require(any(a.endswith(b".js") for a in assets) and any(a.endswith(b".css") for a in assets),
            "Missing admin entry assets")
    for asset in set(assets):
        path = asset.decode("ascii")
        require(edge("/private/" + path, 200) == (folder / path).read_bytes(),
                "Stale admin assets")


def ready(release):
    for attempt in range(5):
        try:
            probe(release)
            return
        except Exception:
            if attempt == 4:
                raise RuntimeError("Readiness verification failed") from None
            time.sleep(1 + attempt)


def restart():
    subprocess.run(["/usr/bin/systemctl", "restart", SERVICE],
                   env={"PATH": "/usr/bin:/bin"}, check=True, timeout=40)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--activate", metavar="APPROVED_COMMIT")
    args = parser.parse_args()
    trusted(ROOT)
    current = installed(ROOT, os.readlink(ROOT / "current"))
    if args.activate:
        require(os.geteuid() == 0, "Requires the installed root-owned release guard")
        trusted(Path(__file__).resolve())
        trusted(current)
        release = installed(ROOT, args.activate)
        trusted(release)
        approval = ROOT / "approved" / args.activate
        trusted(approval.parent)
        trusted(approval)
        require(approval.is_file() and approval.read_text().strip() == args.activate,
                "Missing release approval")
        require(os.path.realpath("/opt/port-intelligence") == str(current / "intelligence")
                and os.path.realpath("/var/www/port-private/private") ==
                str(current / "intelligence/dist-admin"), "Service or assets not linked")
        require(os.readlink("/opt/port-intelligence") == str(ROOT / "current/intelligence")
                and os.readlink("/var/www/port-private/private") ==
                str(ROOT / "current/intelligence/dist-admin"), "Missing shared release pointer")
        switch(ROOT, args.activate, restart, ready)
    else:
        ready(current)
    print("PORT private release health verified.")


if __name__ == "__main__":
    main()
