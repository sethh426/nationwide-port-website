"""Apply narrowly scoped public SEO fixes to a recognized PORT nginx site."""
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SITE = Path("/etc/nginx/sites-enabled/nationwide-port-website")
ROOT = "/var/www/nationwide-port-website"
TOKENS = re.compile(r'''\#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[{}]''')


def block_end(source, opening):
    depth = 0
    for token in TOKENS.finditer(source, opening):
        if token.group() == "{":
            depth += 1
        elif token.group() == "}":
            depth -= 1
            if depth == 0:
                return token.end()
    raise ValueError("Unbalanced nginx block")


def depth_at(source, position):
    depth = 0
    for token in TOKENS.finditer(source, 0, position):
        if token.group() == "{":
            depth += 1
        elif token.group() == "}":
            depth -= 1
    return depth


def propose(source):
    """Return a patch only for the expected site and simple public location."""
    candidates = []
    for match in re.finditer(r"(?m)^[ \t]*server[ \t]*\{", source):
        opening = source.index("{", match.start(), match.end())
        end = block_end(source, opening)
        block = source[opening:end]
        root = re.search(r"(?m)^[ \t]*root[ \t]+" + re.escape(ROOT) + r";[ \t]*$", block)
        if root and depth_at(block, root.start()) == 1:
            candidates.append((opening, end, block))
    if len(candidates) != 1:
        return source, "Skipped: expected one public PORT server with the known root."
    opening, end, block = candidates[0]
    names = list(re.finditer(r"(?m)^[ \t]*server_name[ \t]+([^;]+);[ \t]*$", block))
    names = [m for m in names if depth_at(block, m.start()) == 1]
    if len(names) != 1 or "nationwideport.com" not in names[0].group(1).split():
        return source, "Skipped: public server name could not be identified."
    locations = list(re.finditer(r"(?m)^[ \t]*location[ \t]+/[ \t]*\{", block))
    locations = [m for m in locations if depth_at(block, m.start()) == 1]
    edits = []
    notes = []
    if len(locations) == 1:
        loc = locations[0]
        loc_open = block.index("{", loc.start(), loc.end())
        loc_end = block_end(block, loc_open)
        location = block[loc_open:loc_end]
        fallback = list(re.finditer(r"(?m)^([ \t]*try_files[ \t]+)\$uri[ \t]+\$uri/[ \t]+/index\.html;[ \t]*$", location))
        if len(fallback) == 1 and depth_at(location, fallback[0].start()) == 1:
            m = fallback[0]
            start = opening + loc_open + m.start()
            stop = opening + loc_open + m.end()
            edits.append((start, stop, m.group(1) + "$uri $uri/ =404;"))
            notes.append("Changed public fallback to 404.")
        elif re.search(r"try_files[ \t]+\$uri[ \t]+\$uri/[ \t]+=404;", location):
            notes.append("Public 404 handling already configured.")
        else:
            notes.append("Skipped 404 change: unrecognized public fallback.")
    else:
        notes.append("Skipped 404 change: unrecognized public location.")
    hosts = names[0].group(1).split()
    redirect = "if ($host = www.nationwideport.com) { return 301 https://nationwideport.com$request_uri; }"
    if "www.nationwideport.com" in hosts and redirect not in block:
        pos = opening + names[0].end()
        edits.append((pos, pos, "\n    " + redirect))
        notes.append("Added canonical www redirect.")
    elif "www.nationwideport.com" not in hosts:
        notes.append("Skipped www redirect: hostname is not in this server block.")
    else:
        notes.append("Canonical www redirect already configured.")
    for start, stop, replacement in sorted(edits, reverse=True):
        source = source[:start] + replacement + source[stop:]
    return source, " ".join(notes)


def run(*args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL)


def probe(host, path, expected, location=None):
    result = subprocess.run(
        ["curl", "--noproxy", "*", "--silent", "--show-error", "--max-time", "12",
         "--header", "Accept: application/json" if path.startswith("/api/") else "Accept: text/html",
         "--resolve", host + ":443:127.0.0.1", "--output", "/dev/null",
         "--write-out", "%{http_code} %{redirect_url}", "https://" + host + path],
        check=True, capture_output=True, text=True,
    ).stdout.strip()
    status, _, redirect = result.partition(" ")
    if status != str(expected) or (location is not None and redirect != location):
        raise RuntimeError("Local HTTPS smoke check failed for " + host + path)


def main():
    if sys.argv[1:] == ["--check"]:
        try:
            _, message = propose(SITE.read_text())
        except (OSError, ValueError):
            print("Read-only check unavailable; inspect the PORT nginx site as root.")
            return
        print("Read-only nginx check: " + message)
        return
    if sys.argv[1:]:
        raise SystemExit("Usage: fix_public_seo_nginx.py [--check]")
    if os.geteuid() != 0:
        raise SystemExit("Root is required.")
    if not SITE.is_file():
        print("Skipped: expected PORT nginx site was not found.")
        return
    path = SITE.resolve()
    old = path.read_text()
    new, message = propose(old)
    print(message, flush=True)
    if new == old:
        return
    run("nginx", "-t")
    probe("nationwideport.com", "/", 200)
    fd, backup = tempfile.mkstemp(prefix="port-seo-nginx-", dir="/root")
    os.close(fd)
    shutil.copy2(path, backup)
    try:
        path.write_text(new)
        run("nginx", "-t")
        run("systemctl", "reload", "nginx")
        probe("nationwideport.com", "/", 200)
        probe("nationwideport.com", "/sell-land/", 200)
        probe("nationwideport.com", "/api/land-inquiry", 200)
        if "Changed public fallback" in message:
            probe("nationwideport.com", "/does-not-exist-port-seo-check/", 404)
        if "Added canonical www redirect" in message:
            probe("www.nationwideport.com", "/insights/?source=seo-check", 301,
                  "https://nationwideport.com/insights/?source=seo-check")
    except Exception:
        shutil.copy2(backup, path)
        run("nginx", "-t")
        run("systemctl", "reload", "nginx")
        raise
    print("PORT public SEO nginx changes verified. Backup: " + backup)


if __name__ == "__main__":
    main()
