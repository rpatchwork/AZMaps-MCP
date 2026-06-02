# Neo Decision: Release PR Gate Hardening

- Date: 2026-06-02
- Requested by: rpatchwork
- Owner: Neo (Cloud Engineer)
- Scope: Hard preflight enforcement for release promotion script

## Decision

Harden release promotion preflight so production promotion cannot proceed unless release governance and provenance conditions are satisfied before any image build/deploy step.

## Implemented Changes

1. Added hard release PR gate in `.scratch/neo-release-promotion.ps1`:
   - Requires GitHub CLI availability.
   - Requires authenticated `gh` session.
   - Requires an open PR for the current branch.
   - Requires the open PR to qualify as a release PR (`release/*` branch or title contains `release`).
   - Requires PR head SHA to match local HEAD exactly.

2. Added hard release evidence gate in `.scratch/neo-release-promotion.ps1`:
   - Requires `.squad/reports/release-readiness.md`.
   - Requires `.squad/reports/deployment-verification.md`.
   - Requires PASS markers in release-readiness sections:
     - RS-001 Release Provenance Gate
     - RS-002 Deterministic Pre-Client Gates
     - RS-005 Exposed Capability Completeness Review Gate

3. Added explicit fail-fast messages for each missing or invalid precondition.

4. Updated npm scripts in `package.json`:
   - Added `release:promote:help` alias documenting required hard preflight conditions.

## Why

Recent release process drift requires deterministic, auditable guardrails so promotion cannot bypass PR provenance and gate evidence expectations.

## Operational Note

This change does not perform deployment by itself; it only hardens preflight checks used by release promotion flows.
