# Neo Decision Note: Production Release, Version Metadata, and Pin Story Validation (2026-06-01)

- Date: 2026-06-01
- Author: Neo (Cloud Engineer)
- Requested by: rpatchwork
- Team root: `c:\temp\AZMaps-MCP`

## Mission

Release current tested `HEAD` to production and verify post-deploy essentials, including client-visible version metadata exposure during normal MCP runtime calls.

## Execution Summary

1. Verified release source and traceability
- Current release branch: `release/candidate-20260601`
- Current `HEAD`: `b159bd3c9e46129565e94f73e9f6941f26ce77c9`
- Branch traceability action: pushed `release/candidate-20260601` to `origin` so release commit is remote-visible.

2. Built/pushed artifact for current `HEAD`
- Commit tag: `azmapsmcp.azurecr.io/azmaps-mcp:commit-b159bd3c9e46`
- Build execution: required (`buildRequired=true` on initial promotion run)
- Resolved immutable digest: `sha256:9e06c8c36faa2b47d2022d307b159c9a3234075a6c67127c1669de230894df99`

3. Promoted Container App to immutable digest
- Target app: `ca-azmaps-mcp-dev`
- Target RG: `rg-azmaps-mcp-dev`
- Target image ref: `azmapsmcp.azurecr.io/azmaps-mcp@sha256:9e06c8c36faa2b47d2022d307b159c9a3234075a6c67127c1669de230894df99`
- Initial run mutation status: `deployExecuted=true`
- Previous live image: `azmapsmcp.azurecr.io/azmaps-mcp@sha256:97517d493e336d6414135be0c5f00d69e75597e5dcf6ab581f64210fc93c9f08`

4. Proved no-op convergence after promotion
- Immediate rerun status: `deployExecuted=false`, `buildRequired=false`
- `previousImage` equals target digest image on rerun

## Post-Deploy Verification

Runtime endpoint:
- `https://ca-azmaps-mcp-dev.graysand-f7f65db5.eastus.azurecontainerapps.io`

Control-plane/runtime state:
- Live image: `azmapsmcp.azurecr.io/azmaps-mcp@sha256:9e06c8c36faa2b47d2022d307b159c9a3234075a6c67127c1669de230894df99`
- Active revision: `ca-azmaps-mcp-dev--0000010`
- Latest ready revision: `ca-azmaps-mcp-dev--0000010`
- Revision health/provisioning: `Healthy` / `Provisioned`
- App state: `Succeeded` / `Running`

Essentials:
- `GET /healthz`: PASS
	- includes `version=1.0.0`
	- includes build object with `identifier=unknown`, `identifierSource=unknown`
- `POST /message` `tools/list`: PASS
	- `result._meta.version=1.0.0`
	- `result._meta.build.identifier=unknown`
	- `result._meta.build.identifierSource=unknown`
- `POST /message` `tools/call` (`maps_get_timezone`): PASS
	- `result._meta.version=1.0.0`
	- `result._meta.build.identifier=unknown`
	- `result._meta.build.identifierSource=unknown`

## Decision

- Deployment decision: GO
- Release status for current tested `HEAD`: COMPLETE
- Digest parity status: PASS
- Runtime parity status: PASS
- Client-visible version metadata exposure (`result._meta` on normal MCP calls): PRESENT

## Blockers

- Deployment blocker: NONE
- Parity blocker: NONE
- Product-level gap observed: build identifier is currently exposed but value is `unknown` (not commit/digest-specific) in `/healthz` and `result._meta.build`.

## Minimum Unblock (Only if strict concrete build identifier is required)

1. Inject build identity at runtime (for example via env vars such as `BUILD_COMMIT` and/or `IMAGE_DIGEST`).
2. Ensure server startup maps these values into health payload and JSON-RPC `result._meta.build` fields.
3. Rebuild/release and verify `result._meta.build.identifierSource` is `commit` or `imageDigest` instead of `unknown`.
