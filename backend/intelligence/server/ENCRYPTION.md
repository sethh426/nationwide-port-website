# Sensitive data encryption

AES-256-GCM helper for new sensitive payloads. Generate a separate random 32-byte key on OVH, store outside Git with restricted permissions, and maintain a secure offline backup. Context must uniquely identify the record and purpose. This helper does not encrypt existing database tables, backups or disks by itself. Key rotation, integration into inquiry storage and recovery testing are required before production. Never use the test key in production.
