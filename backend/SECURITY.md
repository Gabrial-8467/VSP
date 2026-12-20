# Security Controls

- **Password & PIN Hashing**: Argon2id (`memoryCost: 65536, timeCost: 3`).
- **Tokens**: Short-lived JWT access tokens + rotating opaque refresh tokens with reuse detection & family revocation.
- **RBAC**: Server-side role enforcement (`USER`, `ADMIN`, `CONTENT_MANAGER`, `SUPER_ADMIN`).
- **HTTP Hardening**: `helmet`, strict `cors` allowlist, `1mb` body limit, `x-powered-by` disabled.
- **Webhooks**: Timing-safe HMAC-SHA256 signature verification + `(provider, eventId)` idempotency.
- **Media**: Presigned S3 URLs; never exposes permanent storage credentials.
