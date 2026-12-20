# PORT OVH migration

Staging only. Do not deploy this application publicly yet. PostgreSQL requires DATABASE_URL supplied by a protected service environment. Regenerate the pnpm lockfile and run build and tests before deployment. Existing Netlify handler and migrations are retained as reference until replacement routes are implemented. Never seed demo records into production. Passkey authentication, authorization, encryption, inquiry integration and production data mapping remain required.
