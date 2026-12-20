# Migration validation

Strict TypeScript checking remains enabled. Unused-local and unused-parameter diagnostics are temporarily nonblocking because the imported, inactive legacy views contain numerous unused declarations. Remove these during legacy dashboard integration and restore both checks. No runtime type errors are intentionally suppressed. The database adapter uses the object-form Drizzle client configuration. Production deployment requires a green validation run and database integration tests.
