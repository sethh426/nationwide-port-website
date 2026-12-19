import io
import json
import os
import smtplib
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

    @patch.object(api, "send_inquiry")
    def test_origin_method_and_size(self, send):
        self.assertTrue(self.request(HTTP_ORIGIN="https://example.com")[0].startswith("403"))
        self.assertTrue(self.request(REQUEST_METHOD="PUT")[0].startswith("405"))
        self.assertTrue(self.request(CONTENT_TYPE="text/plain")[0].startswith("415"))
        self.assertTrue(self.request(b"x" * (api.MAX_BODY + 1))[0].startswith("413"))
        send.assert_not_called()

    @patch.object(api, "send_inquiry", side_effect=smtplib.SMTPException)
    def test_failure_does_not_claim_success(self, send):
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
        with patch.dict(os.environ, {}, clear=True):
            self.assertTrue(self.request(REQUEST_METHOD="GET")[0].startswith("503"))
        with patch.dict(os.environ, FAKE_SETTINGS, clear=True):
            self.assertTrue(json.loads(self.request(REQUEST_METHOD="GET")[2])["ok"])

    def test_health(self):
        with patch.dict(os.environ, {}, clear=True):
            self.assertTrue(self.request(PATH_INFO="/health", REQUEST_METHOD="GET")[0].startswith("503"))
        with patch.dict(os.environ, FAKE_SETTINGS, clear=True):
            self.assertTrue(self.request(PATH_INFO="/health", REQUEST_METHOD="GET")[0].startswith("200"))

    @patch.dict(os.environ, FAKE_SETTINGS, clear=True)
    @patch.object(api.smtplib, "SMTP")
    def test_delivery_envelope_and_reply_to(self, smtp):
        transport = smtp.return_value
        transport.send_message.return_value = {}
        for role, subject in api.SUBJECTS.items():
            api.send_inquiry(FIELDS | {"role": role})
            message = transport.send_message.call_args.args[0]
            self.assertEqual(transport.send_message.call_args.kwargs["to_addrs"], ["intake@example.com"])
            self.assertEqual(message["Reply-To"], "test@example.com")
            self.assertEqual(message["Subject"], subject)
            self.assertIn("Test parcel", message.get_content())
        self.assertEqual([call[0] for call in transport.method_calls],
                         ["starttls", "login", "send_message", "close"] * 2)


if __name__ == "__main__":
    unittest.main()
