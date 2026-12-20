# Private HTTP service (staging)

Binds to loopback port 8788. All operational endpoints require a valid administrator session. Login and logout require the canonical HTTPS Origin. Cookies are Secure, HttpOnly and SameSite=Strict. Do not configure a public nginx proxy until enrollment, browser login, rate limiting, database migrations, dependency installation and integration tests are complete. Global login throttling is a temporary single-admin safeguard, not a substitute for nginx per-IP limits. No public registration or data mutation routes are exposed.
