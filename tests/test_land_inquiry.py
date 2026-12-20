import io
import json
import os
import base64
from email import policy
from email.parser import BytesParser
import unittest
from unittest.mock import patch
from urllib.parse import urlencode

from server import land_inquiry as api

FAKE_SETTINGS = {
    "PORT_SMTP_HOST": "smtp.example.com", "PORT_SMTP_PORT": "587",
    "PORT_SMTP_USERNAME": "public-form@example.com", "PORT_SMTP_PASSWORD": "synthetic",
    "PORT_INQUIRY_FROM": "public-form@example.com", "PORT_INQUIRY_TO": "intake@example.com",
}
FIELDS = {
    "role": "landowner", "name": "PORT setup test", "email": "test@example.com",
    "property": "Test parcel", "details": "Not a real inquiry", "website": "",
}


class EndpointTests(unittest.TestCase):
    def setUp(self):
        storage = patch.object(api, "store_inquiry")
        self.store = storage.start()
        self.addCleanup(storage.stop)

    def request(self, raw=None, **environ):
        raw = urlencode(FIELDS).encode() if raw is None else raw
        env = {
            "PATH_INFO": api.API_PATH, "REQUEST_METHOD": "POST",
            "HTTP_ORIGIN": "https://nationwideport.com",
            "HTTP_ACCEPT": "application/json",
            "CONTENT_TYPE": "application/x-www-form-urlencoded",
            "CONTENT_LENGTH": str(len(raw)), "wsgi.input": io.BytesIO(raw),
        }
        env.update(environ)
        receipt = []
        body = b"".join(api.application(env, lambda status, headers: receipt.extend((status, headers))))
        return receipt[0], dict(receipt[1]), body

    @patch.object(api, "send_inquiry")
    def test_owner_and_builder(self, send):
        for role in api.SUBJECTS:
            with self.subTest(role=role):
                status, headers, body = self.request(urlencode(dict(FIELDS, role=role)).encode())
                self.assertTrue(status.startswith("200"))
                self.assertEqual(headers["Cache-Control"], "no-store")
                self.assertTrue(json.loads(body)["ok"])
                self.assertEqual(send.call_args.args[0]["role"], role)
        self.assertEqual(send.call_count, 2)

    @patch.object(api, "send_inquiry")
    def test_bad_fields_and_spam_never_deliver(self, send):
        for overrides in [
            {"role": "other"}, {"email": "invalid"}, {"name": ""}, {"property": ""},
            {"email": "test@example.com\r\nCc: fake@example.com"}, {"details": "x" * 1501},
        ]:
            with self.subTest(fields=overrides):
                status, _, body = self.request(urlencode(FIELDS | overrides).encode())
                self.assertTrue(status.startswith("400"))
                self.assertFalse(json.loads(body)["ok"])
        for raw in [b"role=builder&role=landowner", b"x=%FF", b"broken"]:
            self.assertTrue(self.request(raw)[0].startswith("400"))
        self.assertTrue(self.request(urlencode(FIELDS | {"website": "bot"}).encode())[0].startswith("200"))
        send.assert_not_called()
        self.store.assert_not_called()

    @patch.object(api, "send_inquiry")
    def test_origin_method_and_size(self, send):
        self.assertTrue(self.request(HTTP_ORIGIN="https://example.com")[0].startswith("403"))
        self.assertTrue(self.request(REQUEST_METHOD="PUT")[0].startswith("405"))
        self.assertTrue(self.request(CONTENT_TYPE="text/plain")[0].startswith("415"))
        self.assertTrue(self.request(b"x" * (api.MAX_BODY + 1))[0].startswith("413"))
        send.assert_not_called()
        self.store.assert_not_called()

    @patch.object(api, "send_inquiry", side_effect=OSError)
    def test_failure_does_not_claim_success(self, send):
        self.store.side_effect = OSError
        with self.assertLogs(api.LOG, level="WARNING"):
            status, _, body = self.request()
        self.assertTrue(status.startswith("503"))
        self.assertFalse(json.loads(body)["ok"])
        self.assertNotIn(b"test@example.com", body)

    @patch.object(api, "send_inquiry")
    def test_html_fallback(self, send):
        status, headers, body = self.request(HTTP_ACCEPT="text/html")
        self.assertTrue(status.startswith("200"))
        self.assertTrue(headers["Content-Type"].startswith("text/html"))
        self.assertIn(b'href="/#contact"', body)

    def test_public_readiness(self):
        with patch.object(api, "storage_ready", side_effect=OSError):
            self.assertTrue(self.request(REQUEST_METHOD="GET")[0].startswith("503"))
        with patch.object(api, "storage_ready"):
            self.assertTrue(json.loads(self.request(REQUEST_METHOD="GET")[2])["ok"])

    def test_health(self):
        with patch.object(api, "storage_ready", side_effect=OSError):
            self.assertTrue(self.request(PATH_INFO="/health", REQUEST_METHOD="GET")[0].startswith("503"))
        with patch.object(api, "storage_ready"):
            self.assertTrue(self.request(PATH_INFO="/health", REQUEST_METHOD="GET")[0].startswith("200"))

    @patch.object(api, "send_inquiry", side_effect=OSError)
    def test_gmail_failure_preserves_lead(self, send):
        with self.assertLogs(api.LOG, level="WARNING"):
            status, _, body = self.request()
        self.assertTrue(status.startswith("200"))
        self.assertTrue(json.loads(body)["ok"])
        self.store.assert_called_once()
        send.assert_called_once()

    @patch.object(api, "send_inquiry")
    def test_storage_before_notification(self, send):
        order = []
        self.store.side_effect = lambda fields: order.append("store")
        send.side_effect = lambda fields: order.append("send")
        self.assertTrue(self.request()[0].startswith("200"))
        self.assertEqual(order, ["store", "send"])

    @patch.object(api, "mail_config")
    @patch.object(api.urllib.request, "urlopen")
    def test_gmail_delivery(self, urlopen, config):
        config.return_value = {
            "client_id": "synthetic",
            "client_secret": "synthetic",
            "refresh_token": "synthetic"
        }
        response = urlopen.return_value.__enter__.return_value
        response.read.side_effect = [
            b'{"access_token":"synthetic"}',
            b'{"id":"test-message"}'
        ]
        api.send_inquiry(FIELDS)
        request = urlopen.call_args.args[0]
        payload = json.loads(request.data)
        message = BytesParser(policy=policy.default).parsebytes(
            base64.urlsafe_b64decode(payload["raw"])
        )
        self.assertEqual(message["To"], "nationwideport@gmail.com")
        self.assertEqual(message["Reply-To"], FIELDS["email"])
        self.assertEqual(message["Subject"], api.SUBJECTS["landowner"])
        self.assertIn("Test parcel", message.get_content())


if __name__ == "__main__":
    unittest.main()
