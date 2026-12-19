# Nationwide PORT website

Vite builds the public site, which GitHub Actions deploys to OVH. The optional
landowner and builder inquiry service is separate: it accepts same-origin form submissions
and delivers them to a single configured inbox. It keeps no local lead database
and never sends mail to the person who submitted the form automatically.

## Enable the inquiry form (Ubuntu VPS)

Do the server setup and verify the form on the branch before deploying the
public form. The web deploy account does not need root privileges or mail secrets.

1. On the VPS, install the distro package (`sudo apt-get install gunicorn`).
   From a checkout containing this branch, install the service files:
   ```sh
   sudo install -d -m 0755 /opt/port-inquiry
   sudo install -m 0644 server/land_inquiry.py /opt/port-inquiry/land_inquiry.py
   sudo install -m 0644 deploy/port-inquiry.service /etc/systemd/system/port-inquiry.service
   sudo install -m 0644 deploy/port-inquiry-nginx-zones.conf /etc/nginx/conf.d/port-inquiry-zones.conf
   sudo install -m 0644 deploy/port-inquiry-nginx-location.conf /etc/nginx/snippets/port-inquiry-location.conf
   ```
2. Create `/etc/port-inquiry.env` from the example (owner root, permissions 0600).
   Configure an authorized sending account and the private recipient. Use a provider
   that supports verified TLS on SMTP port 587 (STARTTLS) or 465 (implicit TLS),
   and use a dedicated sending credential rather than a primary password.
   Do not paste credentials in the repository or chat. Confirm the VPS can reach
   the provider's submission port. Reload and verify local config:
   ```sh
   sudo systemctl daemon-reload
   sudo systemctl enable --now port-inquiry
   curl --fail http://127.0.0.1:8712/health
   ```
   The health response verifies configuration presence, not inbox delivery.
3. In the existing HTTPS server block for `nationwideport.com`, add
   `include /etc/nginx/snippets/port-inquiry-location.conf;` as its own line.
   Keep the existing TLS, redirects and homepage configuration. Run
   `sudo nginx -t && sudo systemctl reload nginx`.
4. Check delivery before deploying the public form. With the inbox owner's
   consent, submit a clearly labeled synthetic test:
   ```sh
   curl --fail-with-body https://nationwideport.com/api/land-inquiry \
     -H 'Origin: https://nationwideport.com' -H 'Accept: application/json' \
     --data-urlencode 'role=landowner' --data-urlencode 'name=PORT setup test' \
     --data-urlencode 'email=test@example.com' \
     --data-urlencode 'property=Test only, no real parcel'
   ```
   Repeat with `role=builder`. Check the inbox for both subjects and Reply-To.
   A successful SMTP response by itself does not prove inbox receipt.
5. Merge to main when SMTP delivery is confirmed. Check the public homepage,
   the mobile layout, and the live submission flow once more.

To roll back, revert the site change first, then remove the Nginx include,
test/reload Nginx, and stop/disable the inquiry service if no longer needed.

## Local tests

`python3 -m unittest discover -s tests -v` tests validation, non-JavaScript and
AJAX responses, and message delivery to a mocked TLS mail transport.
`npm install && npm run build` builds the site.
