"""Classify each service file against the acquisition audit when the backend changes."""
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "backend/intelligence"


class StrategyInventory(unittest.TestCase):
    def test_every_component_is_mapped_once(self):
        groups = json.loads((BASE / "docs/strategy-components.json").read_text())
        seen = set()
        processes = set()
        for name, group in groups.items():
            self.assertTrue((BASE / group["check"]).is_file(), name)
            self.assertTrue(group["processes"] and group["files"], name)
            processes.update(group["processes"])
            for filename in group["files"]:
                path = (BASE / filename).resolve()
                self.assertNotIn(path, seen, filename)
                seen.add(path)
        self.assertEqual(processes, set(range(1, 12)))
        expected = {
            path.resolve()
            for folder in (ROOT / "server", ROOT / "deploy", BASE / "server",
                           BASE / "db", BASE / "netlify", BASE / "src/lib")
            for path in folder.rglob("*")
            if path.suffix in {".ts", ".tsx", ".js", ".mjs", ".cjs", ".sql",
                               ".py", ".sh", ".conf", ".service"}
            and ".test." not in path.name and "node_modules" not in path.parts
        }
        self.assertEqual(seen, expected, "Assign new files to a process and name its regression test")

    def test_every_process_has_six_review_dimensions(self):
        text = (BASE / "docs/strategic-alignment.md").read_text()
        rows = [line.split("|")[1:-1] for line in text.splitlines()
                if line.startswith("| ") and line[2].isdigit()]
        self.assertEqual(len(rows), 11)
        for i, row in enumerate(rows, 1):
            self.assertTrue(row[0].strip().startswith(str(i) + ". "))
            self.assertEqual(len(row), 7)
            self.assertTrue(all(value.strip() for value in row))
