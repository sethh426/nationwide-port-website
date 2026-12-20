"""Same-origin landowner inquiry endpoint. Encrypted database intake and Gmail notifications."""
import html
import json
import logging
import os
import re
import base64
import urllib.request
import urllib.parse
from pathlib import Path
from email.message import EmailMessage
from urllib.parse import parse_qs

LOG = logging.getLogger(__name__)
API_PATH = "/api/land-inquiry"
MAX_BODY = 16384
ORIGINS = {"https://nationwideport.com", "https://www.nationwideport.com"}
EMAIL = re.compile(r"[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+")
SUBJECTS = {"landowner": "New PORT landowner inquiry", "builder": "New PORT builder inquiry"}
LIMITS = {"role": 10, "name": 100, "email": 254, "property": 240, "details": 1500, "website": 254}
SUCCESS = "Thanks. PORT received your property inquiry."
UNAVAILABLE = "PORT couldn’t confirm receipt. Please try again shortly."


def mail_config():
    path = Path(os.environ["CREDENTIALS_DIRECTORY"]) / "gmail-oauth.json"
    config = json.loads(path.read_text())
    for key in ("client_id", "client_secret", "refresh_token"):
        if not config[key].strip():
            raise ValueError("Invalid OAuth configuration")
    return config



def inquiry_token():
    path = Path(os.environ["CREDENTIALS_DIRECTORY"]) / "inquiry-token"
    token = path.read_text().strip()
    if len(token) < 43:
        raise ValueError("Invalid storage credential")
    return token


def storage_ready():
    req = urllib.request.Request(
        "http://127.0.0.1:8788/internal/inquiries/health",
        headers={"Authorization": inquiry_token()}
    )
    with urllib.request.urlopen(req, timeout=3) as response:
        if response.status != 200:
            raise OSError("Storage unavailable")


def store_inquiry(fields):
    payload = json.dumps({
        k: fields[k] for k in
        ("role", "name", "email", "property", "details")
    }).encode()
    req = urllib.request.Request(
        "http://127.0.0.1:8788/internal/inquiries",
        data=payload,
        headers={
            "Authorization": inquiry_token(),
            "Content-Type": "application/json"
        },
        method="POST"
    )
    with urllib.request.urlopen(req, timeout=5) as response:
        if response.status != 201:
            raise OSError("Storage failed")


def send_inquiry(fields):
    config = mail_config()

    data = urllib.parse.urlencode({
        "client_id": config["client_id"],
        "client_secret": config["client_secret"],
        "refresh_token": config["refresh_token"],
        "grant_type": "refresh_token"
    }).encode()

    with urllib.request.urlopen(
        "https://oauth2.googleapis.com/token",
        data=data, timeout=10
    ) as response:
        token = json.load(response)["access_token"]

    msg = EmailMessage()
    msg["From"] = "port.nationwide@gmail.com"
    msg["To"] = "nationwideport@gmail.com"
    msg["Reply-To"] = fields["email"]
    msg["Subject"] = SUBJECTS[fields["role"]]

    msg.set_content(
        "Name: " + fields["name"] + "\n"
        "Email: " + fields["email"] + "\n"
        "Property or target markets: " + fields["property"] + "\n\n"
        "Additional details:\n" + (fields["details"] or "(none)")
    )

    payload = json.dumps({
        "raw": base64.urlsafe_b64encode(msg.as_bytes()).decode()
    }).encode()

    req = urllib.request.Request(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
        data=payload,
        headers={
            "Authorization": "Bearer " + token,
            "Content-Type": "application/json"
        },
        method="POST"
    )

    with urllib.request.urlopen(req, timeout=10) as response:
        result = json.load(response)
        if not result.get("id"):
            raise ValueError("Gmail did not confirm delivery acceptance")


def respond(environ, start_response, status, message, ok=False, allow=None):
    if environ.get("PATH_INFO") == "/health":
        content_type = "text/plain; charset=utf-8"
        body = message.encode("utf-8")
    elif "application/json" in environ.get("HTTP_ACCEPT", ""):
        content_type = "application/json; charset=utf-8"
        body = json.dumps({"ok": ok, "message": message}).encode("utf-8")
    else:
        content_type = "text/html; charset=utf-8"
        body = (
            '<!doctype html><html lang="en"><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="robots" content="noindex"><title>Property inquiry | PORT</title>'
            '<main><h1>Property inquiry</h1><p>' + html.escape(message)
            + '</p><p><a href="/#contact">Back to PORT</a></p></main></html>'
        ).encode("utf-8")
    headers = [
        ("Content-Type", content_type), ("Content-Length", str(len(body))),
        ("Cache-Control", "no-store"), ("X-Content-Type-Options", "nosniff"),
        ("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"),
    ]
    if allow:
        headers.append(("Allow", allow))
    start_response(status, headers)
    return [body]


def application(environ, start_response):
    def reply(status, message, ok=False, allow=None):
        return respond(environ, start_response, status, message, ok, allow)

    path, method = environ.get("PATH_INFO"), environ.get("REQUEST_METHOD")
    if path == "/health" and method == "GET":
        try:
            storage_ready()
        except (OSError, KeyError, ValueError):
            return reply("503 Service Unavailable", "Mail is not configured")
        return reply("200 OK", "OK", True)
    if path != API_PATH:
        return reply("404 Not Found", "Page not found.")
    if method == "GET":
        try:
            storage_ready()
        except (OSError, KeyError, ValueError):
            return reply("503 Service Unavailable", "Inquiry service unavailable.")
        return reply("200 OK", "Inquiry service configured.", True)
    if method != "POST":
        return reply("405 Method Not Allowed", "Use the property inquiry form.", allow="GET, POST")
    if environ.get("HTTP_ORIGIN") not in ORIGINS:
        return reply("403 Forbidden", "Send your inquiry from the PORT website.")
    if environ.get("CONTENT_TYPE", "").split(";", 1)[0].strip() != "application/x-www-form-urlencoded":
        return reply("415 Unsupported Media Type", "Use the property inquiry form.")
    try:
        size = int(environ.get("CONTENT_LENGTH") or 0)
        if size > MAX_BODY:
            return reply("413 Content Too Large", "Your inquiry is too long.")
        if size <= 0:
            raise ValueError
        raw = environ["wsgi.input"].read(size)
        if len(raw) != size:
            raise ValueError
        parsed = parse_qs(raw.decode("utf-8"), keep_blank_values=True, strict_parsing=True,
                          errors="strict", max_num_fields=len(LIMITS))
        if any(key not in LIMITS or len(vals) != 1 for key, vals in parsed.items()):
            raise ValueError
        fields = {key: parsed.get(key, [""])[0].strip() for key in LIMITS}
        if any(len(value) > LIMITS[key] for key, value in fields.items()):
            raise ValueError
        for key, value in fields.items():
            if any((ord(char) < 32 or ord(char) == 127)
                   and not (key == "details" and char in "\r\n\t") for char in value):
                raise ValueError
    except (ValueError, UnicodeError):
        return reply("400 Bad Request", "Check your details and try again.")
    if fields["website"]:
        return reply("200 OK", SUCCESS, True)
    if not (fields["role"] in SUBJECTS and fields["name"]
            and fields["property"] and EMAIL.fullmatch(fields["email"])):
        return reply("400 Bad Request", "Choose landowner or builder, then enter your name, email and location.")
    try:
        store_inquiry(fields)
    except (OSError, KeyError, ValueError) as error:
        LOG.warning("Inquiry storage failed: %s", type(error).__name__)
        return reply("503 Service Unavailable", UNAVAILABLE)
    try:
        send_inquiry(fields)
    except (OSError, KeyError, ValueError) as error:
        LOG.warning("Stored inquiry; notification failed: %s", type(error).__name__)
    return reply("200 OK", SUCCESS, True)
