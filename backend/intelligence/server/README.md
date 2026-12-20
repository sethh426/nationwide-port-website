# Private read model

This module is deliberately not exposed over HTTP until passkey sessions and authorization are implemented. Database errors propagate; no fake success or seed fallback. Pagination, evidence validation and explicit UI mapping are required before enabling the operational views. The original UI remains a fixture-driven reference and must not be deployed.
