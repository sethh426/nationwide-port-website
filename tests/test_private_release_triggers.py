"""Keep the read-only release inspection aligned with private packaging."""
from pathlib import Path
import re
import unittest

WORKFLOWS = Path(__file__).resolve().parents[1] / ".github/workflows"


def push_paths(workflow):
    push = re.split(r"\n  [a-z_]+:", workflow.split("  push:\n", 1)[1], maxsplit=1)[0]
    paths = re.findall(r"^      - '([^']+)'$", push, flags=re.MULTILINE)
    return paths


class PrivateReleaseTriggers(unittest.TestCase):
    def test_inspection_covers_each_private_package_trigger(self):
        package = (WORKFLOWS / "private-release.yml").read_text()
        inspect = (WORKFLOWS / "activate-port-release.yml").read_text()
        package_paths = push_paths(package)
        self.assertTrue(package_paths)
        self.assertEqual(len(package_paths), len(set(package_paths)))
        self.assertEqual(set(package_paths), set(push_paths(inspect)))
        self.assertIn("branches: [main]", package.split("  pull_request:", 1)[0])
        self.assertIn("branches: [main]", inspect.split("permissions:", 1)[0])
        self.assertIn("if: github.ref == 'refs/heads/main' && github.event_name == 'push'", inspect)
