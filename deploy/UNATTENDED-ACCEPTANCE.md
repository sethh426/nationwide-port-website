# Unattended release acceptance

This documentation-only change exercises the scheduled deployment path. Verify the active commit and deployment journal after the successful main workflow. No schema or runtime changes are included.

A one-time recovery after the unactivated qualification release starts the existing
root-owned deployment service only after all three main-branch checks succeed.
The start is restricted to the recorded previous main commit. Subsequent pushes
continue to perform read-only verification.

The noninteractive retry uses the existing systemd authorization policy without sudo.
