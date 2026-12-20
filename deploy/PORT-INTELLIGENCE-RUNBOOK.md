# OVH deployment preparation

Do not execute until current CI is green. This is a fresh-install procedure, not a migration of existing production data.

1. Confirm Ubuntu PostgreSQL and Node 24+ system binaries are installed. Verify PostgreSQL listens locally only. Back up nginx configuration and existing website.
2. Review and run prepare-intelligence-db.sh as root. It refuses existing database, role or environment file. If interrupted, inspect partial state manually; never drop an existing database to retry.
3. Apply the reviewed core migration and server/auth.sql and server/inquiries.sql as postgres using psql -v ON_ERROR_STOP=1. Do not run the legacy seed script. Confirm application role can read/write but cannot create tables.
4. Install reviewed application into /opt/port-intelligence with root-owned files and dependencies. Install systemd unit. Start and verify loopback only. Confirm no unauthenticated data access.
5. Private browser hosting, nginx per-IP throttling, recovery and encrypted backups still require completion before exposing admin routes. Do not add the nginx snippet yet.
6. Keep encryption key and enrollment token outside Git and logs. Back up encryption key separately. Remove enrollment token after successful first registration.
7. Enable inquiry integration only after database health and synthetic end-to-end tests pass. Existing email-only mode remains until then.

No production deployment is performed by this runbook or by CI.
