"""Keep production website deploys restricted to the latest main commit."""
import unittest
from pathlib import Path

WORKFLOW = (Path(__file__).resolve().parents[1] / ".github/workflows/deploy.yml").read_text()


class ProductionBranchGuard(unittest.TestCase):
    def test_deploy_is_main_only_and_requires_verification(self):
        deploy = WORKFLOW.split("\n  deploy:\n", 1)[1]
        self.assertIn("    needs: verify\n", deploy)
        self.assertIn(
            "    if: github.ref == 'refs/heads/main' && "
            "(github.event_name == 'push' || github.event_name == 'workflow_dispatch')\n",
            deploy,
        )

    def test_stale_main_runs_stop_before_deploy(self):
        deploy = WORKFLOW.split("\n  deploy:\n", 1)[1]
        guard = deploy.index("- name: Confirm deployment is the current main commit")
        publish = deploy.index("- name: Deploy to OVH")
        self.assertLess(guard, publish)
        self.assertIn("git ls-remote --exit-code origin refs/heads/main", deploy[guard:publish])
        self.assertIn('"$GITHUB_SHA" != "$CURRENT_MAIN_SHA"', deploy[guard:publish])
        self.assertIn("exit 1", deploy[guard:publish])

    def test_other_refs_do_not_share_production_concurrency(self):
        group = next(line for line in WORKFLOW.splitlines() if line.startswith("  group:"))
        self.assertIn("github.ref == 'refs/heads/main' && 'port-website-production'", group)
        self.assertIn("format('port-website-verify-{0}', github.ref)", group)
