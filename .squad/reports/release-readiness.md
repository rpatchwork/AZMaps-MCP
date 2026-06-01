# Release Readiness Report

- Date: 2026-05-31
- Requested by: rpatchwork
- Report owner: Tank (Tester)
- Scope: RS-001 Release Provenance Gate + RS-002 Deterministic Pre-Client Gates + RS-005 Exposed Capability Completeness Review Gate

## RS-001 Release Provenance Gate

- Backlog item: `.squad/planning/sprint-001-v1-launch.md` (RS-001)
- Owners: Morpheus (lead), Scribe (evidence)
- Gate status: PASS
- Rationale: The candidate release now has a traceable branch, immutable candidate commit, artifact reference, test command, and PR provenance links recorded in one place.
- Residual blocker line: None for RS-001.

### RS-001 Evidence Snapshot

- Branch: `fix/static-pin-label-stability-gates`
- Candidate commit SHA: `619c4ec1122601784f750ca24a33dfaf5ec84c50`
- Candidate PR links:
   - `https://github.com/rpatchwork/AZMaps-MCP/pull/5`
   - `https://github.com/rpatchwork/AZMaps-MCP/pull/4`
   - `https://github.com/rpatchwork/AZMaps-MCP/pull/3`
- Immutable artifact reference: `.squad/reports/deployment-verification.md` (`azmapsmcp.azurecr.io/azmaps-mcp@sha256:023a7a67bb5a165fe4a6266875b12bda9246e63140e4eca2a21cc4b2b5b8d710`)
- Test command used: `npx vitest run --reporter=verbose --no-color; $code=$LASTEXITCODE; Write-Host "FULL_SUITE_EXIT=$code"; if($code -ne 0){ exit 1 }`

### RS-001 PASS/FAIL Criteria (Explicit)

The RS-001 gate is PASS only if all criteria below are true:

1. Branch, candidate commit SHA, PR link evidence, and test command are recorded and non-empty.
2. At least one immutable artifact reference is recorded for the candidate release.
3. The artifact reference is consistent with the candidate release snapshot.
4. Lead sign-off is marked `YES`.

The RS-001 gate is FAIL if any provenance field is missing, if no immutable artifact reference is recorded, or if lead sign-off is absent.

### RS-001 Sign-Off

- Evidence sign-off (Scribe): YES
- Lead sign-off (Morpheus): YES
- Approved for client retest: YES
- Blocking rule: Re-open only if release provenance changes and the candidate snapshot is no longer consistent.

## RS-002 Deterministic Pre-Client Gates

- Backlog item: `.squad/planning/sprint-001-v1-launch.md` (RS-002)
- Owner: Tank (Testing)
- Gate status: PASS
- Rationale: Latest release evidence now includes live labeled-pin retest GO, the final oversized-route blocker reconciliation, and a latest full-suite run with `FULL_SUITE_EXIT=0` in session context.
- G3 closure status: All planned G3 backlog items are reconciled and the final static-map oversized-route blocker is closed by the contract-aligned test fix note in `.squad/decisions/inbox/trinity-final-suite-blocker-fix-2026-05-31.md`.
- Residual blocker line: None for RS-002.

### Release Provenance Snapshot

- Branch: `fix/static-pin-label-stability-gates`
- Candidate commit SHA: `619c4ec1122601784f750ca24a33dfaf5ec84c50`
- Immutable deploy evidence: `.squad/reports/deployment-verification.md` (`azmapsmcp.azurecr.io/azmaps-mcp@sha256:023a7a67bb5a165fe4a6266875b12bda9246e63140e4eca2a21cc4b2b5b8d710`)
- Full-suite evidence command: `npx vitest run --reporter=verbose --no-color; $code=$LASTEXITCODE; Write-Host "FULL_SUITE_EXIT=$code"; if($code -ne 0){ exit 1 }`
- PR link evidence: `https://github.com/rpatchwork/AZMaps-MCP/pull/5`, `https://github.com/rpatchwork/AZMaps-MCP/pull/4`, `https://github.com/rpatchwork/AZMaps-MCP/pull/3`

### PASS/FAIL Criteria (Explicit)

The RS-002 gate is PASS only if all criteria below are true:

1. `npx vitest run tests/integration/static-map.test.ts -t "Labeled Pins: URL Encoding Edge Cases" --reporter=verbose --no-color` exits `0`.
2. `npx vitest run tests/unit/azure-maps-client.test.ts --reporter=verbose --no-color` exits `0`.
3. `npx vitest run` exits `0`.
4. Each gate run has timestamped evidence in this report with command, exit code, and artifact link/path.
5. Lead sign-off is marked `YES`.

The RS-002 gate is FAIL if any criterion is missing or false.

### Deterministic Gate Checklist (Evidence + Audit)

| Gate | Command | Expected Outcome | Evidence Link | Timestamp (UTC) | Result |
|---|---|---|---|---|---|
| G1: Static map integration target | `npx vitest run tests/integration/static-map.test.ts -t "Labeled Pins: URL Encoding Edge Cases" --reporter=verbose --no-color` | Exit `0`; target suite passes | `.squad/decisions/inbox/tank-rs002-refresh-2026-06-01.md` | 2026-06-01T16:37:54Z to 2026-06-01T16:38:02Z | PASS (`RS002_G1_EXIT_CODE=0`; 6 passed, 12 skipped) |
| G2: Unit target for map URL generation | `npx vitest run tests/unit/azure-maps-client.test.ts --reporter=verbose --no-color` | Exit `0`; URL generation tests pass | `.squad/decisions/inbox/tank-rs002-refresh-2026-06-01.md` | 2026-06-01T16:38:10Z to 2026-06-01T16:38:18Z | PASS (`RS002_G2_EXIT_CODE=0`; 30 passed) |
| G3: Full suite | `npx vitest run --reporter=verbose --no-color` | Exit `0`; full suite passes | `.squad/decisions/inbox/tank-rs002-refresh-2026-06-01.md` | 2026-06-01T16:38:26Z to 2026-06-01T16:38:40Z | PASS (`RS002_G3_EXIT_CODE=0`; 12 files, 194 tests passed) |

### G3 Backlog Closure Snapshot

- `G3-API-CONTRACT-FORMAT` (static map JPEG format mismatch): `DONE (SUBSET GO)`
- `G3-ERROR-MAPPING` (reverse geocode invalid-coordinate): `DONE (SUBSET GO)`
- `G3-ERROR-MAPPING` (route impossible-path): `DONE (SUBSET GO)`
- `G3-INTEGRATION-EXPECTATIONS`: `DONE (SUBSET GO)`
- `G3-EDGE-EXPECTATIONS`: `DONE (SUBSET GO)`
- `G3-NO-RESULTS-CONTRACT`: `DONE (SUBSET GO)`
- `G3-PERFORMANCE-FIXTURE-STABILITY`: `DONE`
- `G3-TIMEZONE-FORMAT`: `DONE (SUBSET GO)`
- `G3-STATIC-MAP-OVERSIZED-ROUTE`: `DONE` (reconciled by contract-aligned preflight rejection note in `.squad/decisions/inbox/trinity-final-suite-blocker-fix-2026-05-31.md`)
- Residual release blocker: none for RS-002; latest full-suite run exited `0`.

### RS-002 Sign-Off

- Tester sign-off (Tank): YES
- Lead sign-off (Morpheus): YES
- Approved for client retest: YES
- Blocking rule: Re-open only if a required gate returns `FAIL` or a new client-visible capability gap changes release scope.

## Local Execution Recipe (Deterministic Checks Before Client Retest)

This is the local pre-client deterministic recipe to run in order.

### Tool List

- Node.js + npm (`npm`, `npx`)
- Vitest test runner (`npx vitest`)
- PowerShell terminal
- Optional env check for integration gate: `AZURE_MAPS_API_KEY`

### Commands and Expected Outcomes

1. Optional precheck (integration key present):

   ```powershell
   if (-not $env:AZURE_MAPS_API_KEY) { throw "AZURE_MAPS_API_KEY is required for static-map integration gate." }
   ```

   Expected outcome: no throw.

2. Gate G1:

   ```powershell
   npx vitest run tests/integration/static-map.test.ts -t "Labeled Pins: URL Encoding Edge Cases" --reporter=verbose --no-color
   ```

   Expected outcome: exit `0`; labeled-pin encoding edge cases all pass.

3. Gate G2:

   ```powershell
   npx vitest run tests/unit/azure-maps-client.test.ts --reporter=verbose --no-color
   ```

   Expected outcome: exit `0`; map URL generation/unit checks pass.

4. Gate G3:

   ```powershell
   npx vitest run
   ```

   Expected outcome: exit `0`; no failing tests.

5. Record evidence in this report for each run (UTC timestamp, exit code, and artifact path/log location).

## Related Gate References

- Deployment verification gate reference (RS-003): `.squad/reports/deployment-verification.md`.
- Latest capability-gap gate reference (RS-004 context):
  - `.squad/decisions/inbox/niobe-static-pin-readability-capability-gap-2026-05-31.md`
  - `.squad/planning/sprint-001-v1-launch.md` (RS-004 currently In Progress).

## Current Recommendation

- RS-001 recommendation: Complete for this candidate family; provenance remains recorded and auditable.
- RS-002 recommendation: Complete for the 2026-06-01 candidate snapshot; refreshed G1/G2/G3 evidence is recorded in `.squad/decisions/inbox/tank-rs002-refresh-2026-06-01.md` with exit `0` across all required gates.
- RS-003 recommendation: Complete for the 2026-06-01 candidate snapshot; same-day parity recheck evidence is recorded in `.squad/decisions/inbox/neo-rs003-parity-2026-06-01.md` with required data-plane smoke checks passing.
- RS-005 recommendation: Complete; exposed-tool checklist remains aligned with the published API surface including `maps_generate_locked_html`.
- Final release recommendation for current candidate snapshot (2026-06-01): **GO**; RS-001, RS-002, RS-003, and RS-005 are consistent for one reconciled candidate snapshot.

## Final Reconciliation Verdict (Morpheus)

- Date: 2026-06-01
- Verdict owner: Morpheus (Lead)
- Candidate snapshot verdict: **GO**
- Decision basis:
   - RS-001: PASS (provenance captured)
   - RS-002: PASS (G1/G2/G3 refreshed with exit `0` in `.squad/decisions/inbox/tank-rs002-refresh-2026-06-01.md`)
   - RS-003: PASS (same-day parity checks passed in `.squad/decisions/inbox/neo-rs003-parity-2026-06-01.md`; control-plane visibility limitation documented)
   - RS-005: PASS (no exposed capability drift recorded)
- Residual blockers:
   - None for release gates RS-001/RS-002/RS-003/RS-005 on the 2026-06-01 candidate snapshot.

## RS-005 Exposed Capability Completeness Review Gate

- Backlog item: [`.squad/planning/sprint-001-v1-launch.md`](../planning/sprint-001-v1-launch.md) (RS-005)
- Owners: Morpheus (lead), Scribe (evidence), Trinity (MCP validation)
- Source of truth for exposed tools: [`src/server.ts`](../../src/server.ts)
- Gate status: PASS
- Rationale: The MCP server exposes 8 tools in [`src/server.ts`](../../src/server.ts), and [`API-REFERENCE.md`](../../API-REFERENCE.md) now publishes all 8, including a full `maps_generate_locked_html` section. That closes the prior release-surface drift.
- External blocker line: None for RS-005.
- Backlog capture: RS-004 remains the tracked non-blocking follow-up for static-pin readability benchmarking; it no longer blocks exposed-capability completeness.

### Exposed Capability Completeness Checklist

| Tool | Client-visible capability reviewed | Proof artifact | Completeness status | Notes |
|---|---|---|---|---|
| `maps_search_address` | Address geocoding, country filter, multi-result handling | [`API-REFERENCE.md`](../../API-REFERENCE.md), [`tests/integration/geocode.test.ts`](../../tests/integration/geocode.test.ts), [`tests/unit/types.test.ts`](../../tests/unit/types.test.ts) | COMPLETE | Contract and validation evidence are published. |
| `maps_batch_geocode` | Batch address geocoding up to documented limits | [`API-REFERENCE.md`](../../API-REFERENCE.md), [`tests/integration/geocode.test.ts`](../../tests/integration/geocode.test.ts), [`tests/performance/benchmarks.test.ts`](../../tests/performance/benchmarks.test.ts) | COMPLETE | Published contract plus integration and performance evidence are present. |
| `maps_reverse_geocode` | Coordinate-to-address lookup, polar/date-line/ocean behavior, validation mapping | [`API-REFERENCE.md`](../../API-REFERENCE.md), [`tests/integration/reverse-geocode.test.ts`](../../tests/integration/reverse-geocode.test.ts), [`tests/unit/reverse-geocode.test.ts`](../../tests/unit/reverse-geocode.test.ts) | COMPLETE | Provider-variant edge expectations were reconciled and covered. |
| `maps_search_nearby` | Nearby POI search, sparse-area no-results contract, radius/maxResults bounds | [`API-REFERENCE.md`](../../API-REFERENCE.md), [`tests/integration/poi-search.test.ts`](../../tests/integration/poi-search.test.ts), [`tests/unit/types.test.ts`](../../tests/unit/types.test.ts) | COMPLETE | Published contract and test evidence are present. |
| `maps_calculate_route` | Summary/detailed/full outputs, impossible-route handling, international routes | [`API-REFERENCE.md`](../../API-REFERENCE.md), [`tests/integration/route.test.ts`](../../tests/integration/route.test.ts), [`tests/unit/azure-maps-client.test.ts`](../../tests/unit/azure-maps-client.test.ts) | COMPLETE | Published contract and impossible-route validation evidence are present. |
| `maps_get_timezone` | Timezone lookup, UTC offset formatting, DST/timestamp behavior | [`API-REFERENCE.md`](../../API-REFERENCE.md), [`tests/integration/timezone.test.ts`](../../tests/integration/timezone.test.ts), [`tests/unit/azure-maps-client.test.ts`](../../tests/unit/azure-maps-client.test.ts) | COMPLETE | Published contract and offset-format coverage are present. |
| `maps_render_static_map` | PNG-only static maps, labeled pins, route overlays, `pinLabelPreset` fallback contract | [`API-REFERENCE.md`](../../API-REFERENCE.md), [`LIMITATIONS.md`](../../LIMITATIONS.md), [`tests/integration/static-map.test.ts`](../../tests/integration/static-map.test.ts), [`tester-feedback/static-pin-label-retest.md`](../../tester-feedback/static-pin-label-retest.md) | COMPLETE WITH LIMITATION | The exposed fallback contract is published; remaining contrast expansion work is already tracked under RS-004. |
| `maps_generate_locked_html` | Large-route/labeled-marker fallback when static-map URL limits are exceeded | [`API-REFERENCE.md`](../../API-REFERENCE.md), [`src/tools/generate-locked-map.ts`](../../src/tools/generate-locked-map.ts), [`src/server.ts`](../../src/server.ts), [`LIMITATIONS.md`](../../LIMITATIONS.md) | COMPLETE | Client-facing contract coverage is now published alongside implementation and limitation context. |

### RS-005 PASS/FAIL Criteria (Explicit)

The RS-005 gate is PASS only if all criteria below are true:

1. Every exposed MCP tool is listed with at least one concrete proof artifact.
2. Every exposed MCP tool has published client-facing contract coverage or an explicit release-surface removal decision.
3. Any uncovered client-visible behavior is recorded as a known limitation or backlog item before release sign-off.
4. The release report includes an explicit gate result and owner sign-off.

The RS-005 gate is FAIL if any exposed tool is missing from the checklist, if a published client-facing contract is missing for an exposed tool, if a client-visible gap is undocumented, or if owner sign-off is absent.

### RS-005 Sign-Off

- Lead sign-off (Morpheus): YES
- Evidence sign-off (Scribe): YES
- MCP validation sign-off (Trinity): YES
- Release scope complete from exposed-capability perspective: YES
- Blocking rule: Re-open only if the exposed tool surface changes without matching client-facing contract coverage.

## External Blockers

- Azure Maps static image rendering does not currently provide true native labeled-pin contrast styling controls through the MCP-consumed static image path. Current mitigation is the documented `pinLabelPreset="highContrast"` fallback plus limitation disclosure in [`LIMITATIONS.md`](../../LIMITATIONS.md).

## Final Gate Reconciliation Handoff

- Date: 2026-06-01
- Published by: Ralph (Work Monitor)
- Trigger: Morpheus release-gate reconciliation handoff
- Board status: CLEAR

### Done Release Gates

- `RS-001`: DONE. Release provenance is fully recorded with branch, candidate commit, PR evidence links, immutable artifact reference, and lead sign-off.
- `RS-002`: DONE. Deterministic pre-client gates are refreshed for the 2026-06-01 checkpoint (G1/G2/G3 PASS) in `.squad/decisions/inbox/tank-rs002-refresh-2026-06-01.md`.
- `RS-003`: DONE. Deployment parity is refreshed for the 2026-06-01 checkpoint in `.squad/decisions/inbox/neo-rs003-parity-2026-06-01.md`; required data-plane checks passed and control-plane limitation is explicitly recorded.
- `RS-005`: DONE. The prior documentation-drift blocker is reconciled because `API-REFERENCE.md` now publishes `maps_generate_locked_html`, including the tool listing and full client-facing section.

### Blocked Release Gates

- None.

### Non-Blocking Follow-Up

- `RS-004`: Not a current board blocker. Static pin readability fallback shipped; native contrast-styling expansion remains a tracked follow-up only.

### Reconciliation Notes

- No active queue items remain for Ralph, so the board stays `CLEAR`.
- This handoff reflects the current gate state after RS-002 and RS-003 same-day refresh artifacts were posted and reconciled with RS-001 and RS-005.
