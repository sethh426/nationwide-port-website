# Parcel candidate migration acceptance
Do not activate until the exact release passes package, validation and build checks.
The migration is additive; existing property, inquiry and authentication tables are unchanged.
1. Confirm current release and deployment timer status. Stop the timer and ensure no deployment is running before schema work.
2. Create an encrypted database backup using the installed, previously tested backup procedure. Verify backup success before proceeding.
3. Review server/parcel-candidates.sql from the exact approved commit. Apply as database administrator in a single transaction with ON_ERROR_STOP, and grant only SELECT and INSERT on public.port_parcel_candidates to the existing application role. Do not grant schema creation or administrator rights.
4. Verify table columns, unique constraint, privileges and existing lead counts. Review the installed schema-baseline guard and update its approved baseline only after verifying the intended additive change. Never bypass the guard.
5. Resume deployment and verify active release SHA, service health, authenticated discovery and Properties.
6. Save one real assessment candidate, repeat save, verify a single persistent record with official evidence and unknown market value, ownership and buildability. Reload the browser and verify persistence.
7. If activation fails, retain the additive table and roll back application release using the existing release controller. Do not drop a table containing operational records. Restore from backup only after explicit review of potential data loss.
No production credentials, owner data or test records belong in Git.
