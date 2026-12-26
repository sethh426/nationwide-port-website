import importlib.util
import unittest
from pathlib import Path

SPEC = importlib.util.spec_from_file_location(
    "port_nginx_seo", Path(__file__).resolve().parents[1] / "deploy/fix_public_seo_nginx.py"
)
SEO = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SEO)

SITE = """server {
    listen 443 ssl;
    server_name nationwideport.com www.nationwideport.com;
    root /var/www/nationwide-port-website;
    location / {
        try_files $uri $uri/ /index.html;
    }
    location = /api/land-inquiry {
        proxy_pass http://127.0.0.1:8712;
    }
}
"""


class PublicSeoNginx(unittest.TestCase):
    def test_scoped_patch_and_idempotency(self):
        patched, message = SEO.propose(SITE)
        self.assertIn("Changed public fallback", message)
        self.assertIn("Added canonical www redirect", message)
        self.assertIn("try_files $uri $uri/ =404;", patched)
        self.assertIn("return 301 https://nationwideport.com$request_uri;", patched)
        self.assertIn("location = /api/land-inquiry", patched)
        self.assertEqual(SEO.propose(patched)[0], patched)

    def test_unknown_site_is_untouched(self):
        other = SITE.replace("/var/www/nationwide-port-website", "/var/www/other")
        self.assertEqual(SEO.propose(other)[0], other)

    def test_does_not_change_private_fallback(self):
        source = SITE.replace("location / {", "location /private/ {")
        patched, _ = SEO.propose(source)
        self.assertIn("try_files $uri $uri/ /index.html;", patched)

    def test_does_not_guess_www_ownership(self):
        source = SITE.replace("nationwideport.com www.nationwideport.com;", "nationwideport.com;")
        patched, message = SEO.propose(source)
        self.assertIn("Skipped www redirect", message)
        self.assertNotIn("return 301", patched)

    def test_comments_and_quoted_braces(self):
        source = SITE.replace("listen 443 ssl;", 'listen 443 ssl;\n    # ignored }\n    add_header X-Test "{value}";')
        patched, _ = SEO.propose(source)
        self.assertIn("try_files $uri $uri/ =404;", patched)
        self.assertIn('add_header X-Test "{value}";', patched)
