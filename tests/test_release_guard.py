"""Offline release failure drills. No network, systemd or live directories."""
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch, Mock

spec = importlib.util.spec_from_file_location(
    "guard", Path(__file__).resolve().parents[1] / "deploy/guard-private-release.py"
)
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)


class GuardTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.old = self.root / ("a" * 40)
        self.new = self.root / ("b" * 40)
        for path in (self.old, self.new):
            (path / "intelligence/server").mkdir(parents=True)
            (path / "intelligence/server/http.ts").touch()
            folder = path / "intelligence/dist-admin"
            (folder / "assets").mkdir(parents=True)
            (folder / "admin.html").write_bytes(
                b'<link href="/private/assets/app.css"><script src="/private/assets/app.js">'
            )
            for ext in ("js", "css"):
                (folder / ("assets/app." + ext)).write_text(path.name)
            (path / "COMMIT").write_text(path.name)
        self.current = self.root / "current"
        self.current.symlink_to(self.old.name)
        self.restarts = []
        self.checks = []

    def restart(self):
        self.restarts.append(self.current.resolve())

    def check(self, release):
        self.checks.append(release)
        self.assertEqual(release, self.current.resolve())

    def test_success_and_repeat(self):
        for _ in range(2):
            guard.switch(self.root, self.new.name, self.restart, self.check)
        self.assertEqual(self.restarts, [self.new])
        self.assertEqual(self.checks, [self.old, self.new, self.new])

    def test_wrong_commit_cannot_promote(self):
        (self.new / "COMMIT").write_text(self.old.name)
        with self.assertRaisesRegex(RuntimeError, "identity"):
            guard.switch(self.root, self.new.name, self.restart, self.check)
        self.assertEqual(self.current.resolve(), self.old)
        self.assertFalse(self.restarts)

    def test_reject_unhealthy_baseline(self):
        with self.assertRaisesRegex(RuntimeError, "baseline"):
            guard.switch(self.root, self.new.name, self.restart, Mock(side_effect=RuntimeError("baseline")))
        self.assertFalse(self.restarts)
        self.assertEqual(self.current.resolve(), self.old)

    def test_failed_new_health_restores_and_rechecks(self):
        def check(release):
            self.check(release)
            if release == self.new:
                raise RuntimeError("bad release")

        with self.assertRaisesRegex(RuntimeError, "restored and checked"):
            guard.switch(self.root, self.new.name, self.restart, check)
        self.assertEqual(self.checks, [self.old, self.new, self.old])
        self.assertEqual(self.restarts, [self.new, self.old])
        self.assertEqual(self.current.resolve(), self.old)

    def test_restart_failure_restores(self):
        restart = Mock(side_effect=[RuntimeError("restart"), None])
        with self.assertRaisesRegex(RuntimeError, "restored and checked"):
            guard.switch(self.root, self.new.name, restart, self.check)
        self.assertEqual(self.checks, [self.old, self.old])
        self.assertEqual(restart.call_count, 2)

    def test_reports_failed_rollback(self):
        with self.assertRaisesRegex(RuntimeError, "Manual recovery"):
            guard.switch(self.root, self.new.name, Mock(side_effect=TimeoutError), self.check)
        self.assertEqual(self.current.resolve(), self.old)

    @patch.dict(os.environ, {"PORT_INQUIRY_TOKEN": "x" * 43})
    @patch.object(guard.http.client, "HTTPConnection")
    @patch.object(guard, "edge")
    def test_probe_rejects_stale_process_and_stale_assets(self, edge, http):
        reply = http.return_value.getresponse.return_value
        reply.status = 200
        reply.read.return_value = json.dumps({"ok": True, "commit": self.old.name}).encode()
        with self.assertRaisesRegex(RuntimeError, "identity"):
            guard.probe(self.new)
        edge.assert_not_called()
        reply.read.return_value = json.dumps({"ok": True, "commit": self.new.name}).encode()
        shell = (self.new / "intelligence/dist-admin/admin.html").read_bytes()
        edge.side_effect = [b"", b"", shell, b"old"]
        with self.assertRaisesRegex(RuntimeError, "Stale admin assets"):
            guard.probe(self.new)
        edge.side_effect = [b"", b"", shell, self.new.name.encode(), self.new.name.encode()]
        guard.probe(self.new)
        self.assertEqual(edge.call_args_list[-5].args, ("/api/admin/status", 401))
        self.assertEqual(edge.call_args_list[-4].args, ("/internal/release/ready", 404))

    @patch.object(guard.subprocess, "run")
    def test_private_edge_requires_both_headers(self, run):
        run.return_value.stdout = b"HTTP/1.1 401 Unauthorized\r\nCache-Control: no-store\r\n\r\n"
        with self.assertRaisesRegex(RuntimeError, "headers"):
            guard.edge("/api/admin/status", 401)
