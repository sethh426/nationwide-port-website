"""Same-origin landowner inquiry endpoint. Supports encrypted database intake and email notifications."""
import html
import json
import logging
import os
import re
import smtplib
import ssl
from email.message import EmailMessage
from urllib.parse import parse_qs
from urllib.request import Request, urlopen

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
    config = {key: os.environ[key] for key in (
        "PORT_SMTP_HOST", "PORT_SMTP_PORT", "PORT_SMTP_USERNAME",
        "PORT_SMTP_PASSWORD", "PORT_INQUIRY_FROM", "PORT_INQUIRY_TO",
    )}
    port = int(config["PORT_SMTP_PORT"])
    if port not in {465, 587} or any(not value.strip() for value in config.values()):
        raise ValueError("Invalid mail configuration")
    for key in ("PORT_INQUIRY_FROM", "PORT_INQUIRY_TO"):
        if not EMAIL.fullmatch(config[key]) or len(config[key]) > 254:
            raise ValueError("Invalid mail address")
    return config, port


def storage_ready():
    token = os.environ.get("PORT_INQUIRY_TOKEN")
    if not token:
        mail_config()
        return
    request = Request("http://127.0.0.1:8788/internal/inquiries/health", headers={"Authorization": token})
    with urlopen(request, timeout=3) as response:
        if response.status != 200:
            raise OSError("Storage unavailable")


def store_inquiry(fields):
    token = os.environ["PORT_INQUIRY_TOKEN"]
    body = json.dumps({k: fields[k] for k in ("role", "name", "email", "property", "details")}).encode("utf-8")
    request = Request("http://127.0.0.1:8788/internal/inquiries", data=body, headers={"Content-Type": "application/json", "Authorization": token}, method="POST")
    with urlopen(request, timeout=5) as response:
        if response.status != 201:
            raise OSError("Storage failed")


def send_inquiry(fields):
    config, port = mail_config()
    msg = EmailMessage()
    sender, recipient = config["PORT_INQUIRY_FROM"], config["PORT_INQUIRY_TO"]
    msg["From"] = sender
    msg["To"] = recipient
    msg["Reply-To"] = fields["email"]
    msg["Subject"] = SUBJECTS[fields["role"]]
    msg.set_content(
        f"Name: {fields['name']}\nEmail: {fields['email']}\n"
        f"Property or target markets: {fields['property']}\n\n"
        f"Additional details:\n{fields['details'] or '(none)'}\n"
    )
    context = ssl.create_default_context()
    host = config["PORT_SMTP_HOST"]
    smtp = (smtplib.SMTP_SSL(host, port, timeout=6, context=context)
            if port == 465 else smtplib.SMTP(host, port, timeout=6))
    try:
        if port == 587:
            smtp.starttls(context=context)
        smtp.login(config["PORT_SMTP_USERNAME"], config["PORT_SMTP_PASSWORD"])
        rejected = smtp.send_message(msg, from_addr=sender, to_addrs=[recipient])
        if rejected:
            raise smtplib.SMTPException("Delivery declined")
    finally:
        smtp.close()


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
        except (KeyError, ValueError, OSError):
            return reply("503 Service Unavailable", "Mail is not configured")
        return reply("200 OK", "OK", True)
    if path != API_PATH:
        return reply("404 Not Found", "Page not found.")
    if method == "GET":
        try:
            storage_ready()
        except (KeyError, ValueError, OSError):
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
    if os.environ.get("PORT_INQUIRY_TOKEN"):
        try:
            store_inquiry(fields)
        except (OSError, KeyError, ValueError) as error:
            LOG.warning("Inquiry storage failed: %s", type(error).__name__)
            return reply("503 Service Unavailable", UNAVAILABLE)
        try:
            send_inquiry(fields)
        except (smtplib.SMTPException, OSError, KeyError, ValueError) as error:
            LOG.warning("Stored inquiry; email notification failed: %s", type(error).__name__)
        return reply("200 OK", SUCCESS, True)
    try:
        send_inquiry(fields)
    except (smtplib.SMTPException, OSError, KeyError, ValueError) as error:
        LOG.warning("Inquiry delivery failed: %s", type(error).__name__)
        return reply("503 Service Unavailable", UNAVAILABLE)
    return reply("200 OK", SUCCESS, True)
