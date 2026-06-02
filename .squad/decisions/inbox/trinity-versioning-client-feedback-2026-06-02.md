# Trinity Decision Note: Versioning + MCP Client Feedback (2026-06-02)

- Date: 2026-06-02
- Author: Trinity (Backend Dev)
- Requested by: rpatchwork
- Scope: Improve reliability of client-visible production build identifiers for MCP clients, document extraction guidance, preserve backward compatibility.

## Decision Summary

Implemented a robust runtime metadata resolution path so MCP clients can capture version/build identifiers from standard `tools/call` responses without relying on `/healthz`.

The JSON-RPC contract remains additive and backward-compatible:
- Successful responses still return `result.content` exactly as before.
- Metadata remains at `result._meta` with the same object shape and existing source enum values.

## What Changed

1. Metadata resolution hardened
- Added `createServiceResponseMetadataFromEnv(...)` in `src/lib/mcp-http.ts`.
- Resolution priority:
  1. Image digest from explicit digest env vars (`IMAGE_DIGEST`, `BUILD_DIGEST`, etc.)
  2. Image digest parsed from image-reference env vars (`CONTAINER_IMAGE`, `AZURE_CONTAINER_APP_IMAGE`, etc.)
  3. Commit SHA (`BUILD_COMMIT`, `GIT_COMMIT`, `COMMIT_SHA`, etc.)
  4. Runtime revision fallback (`runtime:<revision-or-hostname>`) while keeping `identifierSource: unknown`
  5. Final fallback `unknown`

2. Server wiring
- `src/server.ts` now consumes the centralized metadata resolver and caches metadata for response use.
- Added startup log line showing resolved build identifier and source.

3. Documentation for MCP clients
- Updated `README.md` and `API-REFERENCE.md` with explicit examples showing how agent/coplay clients should read `result._meta` from `tools/call` responses.
- Documented fallback semantics when `identifierSource` is `unknown`.
- Updated `LIMITATIONS.md` with expanded env var coverage and runtime fallback behavior.

## Compatibility and Risk

- JSON-RPC compatibility: preserved (additive metadata only; no breaking response shape changes).
- Existing clients parsing `result.content` remain unaffected.
- `identifierSource` values remain unchanged (`imageDigest`, `commit`, `unknown`).

## Verification

- Unit tests added/updated in `tests/unit/mcp-http.test.ts`:
  - Digest extraction from image-reference env value
  - Commit fallback resolution
  - Runtime revision fallback resolution

## Deployment

- No production deployment performed in this task.
