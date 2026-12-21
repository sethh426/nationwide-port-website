# Private release activation policy

The packaging workflow does not authorize deployment. Activation is disabled until the following controls are implemented and exercised on a staging release.

- Accept only successful main-branch workflow artifacts for the exact approved commit; verify artifact provenance and SHA-256 before extraction.
- Use a dedicated unprivileged upload account and a fixed root-owned activation program. Never grant sudo to shells, package managers, rsync, or repository-provided scripts.
- Reject archive traversal, unexpected paths, symlinks and special files. Bound artifact size. Install dependencies without root privileges in an isolated build directory, then promote reviewed files to root-owned release directories.
- Serialize activation with flock. Preserve the previous application and admin assets. Never copy repository credentials or overwrite /etc/port.
- Before schema changes, create a private encrypted database backup with authenticated integrity and verify recoverability. Keep key material separate. Track migration checksums in a ledger; refuse modified applied migrations. Initially permit only backward-compatible migrations explicitly reviewed by an operator.
- Activate the release atomically where possible, restart the private service, and check loopback storage readiness, unauthorized admin rejection, public internal-route rejection and admin shell availability. Do not print tokens.
- On failure restore the previous application and assets and restart; never automatically restore a database over live inquiries. Incompatible database changes require a separate maintenance and recovery plan.
- Keep public static deployment independent. Do not enable unattended activation until a failed-release drill succeeds.
- No paid dependencies or new hosting are authorized.

Existing production services and credentials remain unchanged by this document.
