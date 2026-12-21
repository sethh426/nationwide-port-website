import hashlib
import importlib.util
import io
from pathlib import Path
import tarfile
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("release", Path(__file__).resolve().parents[1] / "deploy/validate-private-release.py")
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)

class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.archive = self.root / "release.tar.gz"
        self.dest = self.root / "staged"
        self.commit = "a" * 40

    def make_archive(self, extra=None, identity=None):
        with tarfile.open(self.archive, "w:gz") as tar:
            for name in release.REQUIRED:
                data = ((identity or self.commit) if name == "COMMIT" else "test").encode()
                info = tarfile.TarInfo(name)
                info.size = len(data)
                tar.addfile(info, io.BytesIO(data))
            if extra:
                tar.addfile(extra, io.BytesIO(b""))
        return hashlib.sha256(self.archive.read_bytes()).hexdigest()

    def test_valid(self):
        release.stage(self.archive, self.dest, self.commit, self.make_archive())
        self.assertEqual((self.dest / "COMMIT").read_text(), self.commit)

    def test_wrong_digest(self):
        self.make_archive()
        with self.assertRaises(ValueError):
            release.stage(self.archive, self.dest, self.commit, "b" * 64)
        self.assertFalse(self.dest.exists())

    def test_wrong_commit(self):
        digest = self.make_archive(identity="b" * 40)
        with self.assertRaises(ValueError):
            release.stage(self.archive, self.dest, self.commit, digest)

    def test_traversal(self):
        digest = self.make_archive(tarfile.TarInfo("intelligence/../../escape"))
        with self.assertRaises(ValueError):
            release.stage(self.archive, self.dest, self.commit, digest)

    def test_symlink(self):
        info = tarfile.TarInfo("intelligence/link")
        info.type = tarfile.SYMTYPE
        info.linkname = "/etc/passwd"
        digest = self.make_archive(info)
        with self.assertRaises(ValueError):
            release.stage(self.archive, self.dest, self.commit, digest)

    def test_duplicate(self):
        digest = self.make_archive(tarfile.TarInfo("COMMIT"))
        with self.assertRaises(ValueError):
            release.stage(self.archive, self.dest, self.commit, digest)
