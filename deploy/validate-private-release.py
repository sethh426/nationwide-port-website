#!/usr/bin/env python3
"""Validate and extract a release into a new, unprivileged staging directory."""
import argparse
import hashlib
import pathlib
import re
import tarfile

MAX_BYTES = 256 * 1024 * 1024
MAX_FILES = 20000
ROOTS = {"intelligence", "inquiry", "COMMIT"}
REQUIRED = {"COMMIT", "intelligence/package.json", "intelligence/pnpm-lock.yaml",
            "intelligence/server/http.ts", "intelligence/dist-admin/admin.html",
            "inquiry/land_inquiry.py"}

def stage(archive, destination, commit, digest):
    if not re.fullmatch(r"[0-9a-f]{40}", commit) or not re.fullmatch(r"[0-9a-f]{64}", digest):
        raise ValueError("Invalid release identity")
    if archive.stat().st_size > MAX_BYTES:
        raise ValueError("Compressed release too large")
    with archive.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
            raise ValueError("Checksum mismatch")
        stream.seek(0)
        with tarfile.open(fileobj=stream, mode="r:gz") as tar:
            seen, total, members = set(), 0, []
            for member in tar:
                path = pathlib.PurePosixPath(member.name)
                if member.name in (".", "./") and member.isdir():
                    continue
                if path.is_absolute() or ".." in path.parts or not path.parts or path.parts[0] not in ROOTS:
                    raise ValueError("Unexpected archive path")
                name = str(path)
                if name in seen or not (member.isfile() or member.isdir()):
                    raise ValueError("Duplicate or unsupported archive member")
                seen.add(name)
                total += member.size
                if len(seen) > MAX_FILES or total > MAX_BYTES:
                    raise ValueError("Release exceeds limits")
                members.append(member)
            if not REQUIRED.issubset(seen):
                raise ValueError("Incomplete release")
            identity = tar.extractfile(next(m for m in members if str(pathlib.PurePosixPath(m.name)) == "COMMIT"))
            if identity.read(42).decode("ascii").strip() != commit:
                raise ValueError("Commit mismatch")
            destination.mkdir(mode=0o700, parents=False, exist_ok=False)
            tar.extractall(destination, members=members, filter="data")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=pathlib.Path)
    parser.add_argument("destination", type=pathlib.Path)
    parser.add_argument("commit")
    parser.add_argument("digest")
    args = parser.parse_args()
    stage(args.archive, args.destination, args.commit, args.digest)
    print("Release staged; production unchanged.")
