# Sprint 002 — Release Hardening and Client Trust

**Sprint Duration:** 2026-06-02 to 2026-06-14
**Sprint Goal:** Ship client-trust hardening for release provenance, readability, version transparency, and Copilot guidance quality.
**Lead:** Morpheus
**Created:** 2026-06-02

---

## Why Sprint 002

Sprint 001 completed release execution and parity validation. Sprint 002 focuses on quality and transparency gaps that affect service consumers and MCP client operators.

---

## User Priorities In Scope

1. Ensure releases are committed to GitHub repo.
2. Improve static map pin/label readability; expose additional formatting options when available.
3. Expose versioning to calling clients for feedback/error reports.
4. Complete Copilot enablement audit for exposed services and MCP guidance quality.

---

## Owner Assignment by Expertise

- Neo: GitHub release provenance + deployment/revision traceability.
- Niobe: static map readability option semantics and geospatial suitability.
- Trinity: MCP contract/version metadata + documentation integration.
- Tank: deterministic gates + client-facing regression evidence.

---

## Workstreams and Gates

| Workstream | Owner(s) | Dependencies | Required Gate |
|---|---|---|---|
| WS-1 Release provenance hardening | Neo, Tank | Existing release-readiness process | S2-G1, S2-G2 |
| WS-2 Static map readability expansion | Niobe, Trinity, Tank | Current `pinLabelPreset` contract baseline | S2-G3, S2-G4 |
| WS-3 Client-visible version provenance | Trinity, Neo, Tank | Existing `_meta` contract in MCP responses | S2-G5 |
| WS-4 Copilot enablement and guidance audit | Neo, Trinity, Tank, Niobe (consult) | Exposed tool inventory and docs | S2-G6 |

---

## Detailed Acceptance Gates

### S2-G1 Release Provenance to GitHub (Owner: Neo)
- Candidate branch exists remotely on `origin`.
- Candidate commit SHA, PR link(s), and release tag are recorded.
- Immutable artifact digest is captured and linked in readiness evidence.

### S2-G2 Deterministic Publish Completeness (Owner: Tank)
- Required test commands execute and pass with timestamped evidence.
- Any failed gate blocks promotion.
- No release promotion occurs from an unproven local-only state.

### S2-G3 Static Map Readability Contract (Owners: Niobe + Trinity)
- API docs and MCP guidance explicitly define readability options and fallback behavior.
- If backend styling is constrained, supported and unsupported formatting options are documented clearly.

### S2-G4 Readability Regression Protection (Owner: Tank)
- Integration and unit tests cover labeled-pin readability options and URL encoding edge cases.
- Regression suite exits `0` for required static map targets.

### S2-G5 Client-Visible Version Provenance (Owners: Trinity + Neo)
- MCP client-visible metadata returns a stable version field.
- Build identifier source is not `unknown` in production (must resolve to commit or image digest source).
- `/healthz` and JSON-RPC metadata are contract-aligned.

### S2-G6 Copilot Enablement Audit (Owners: Neo + Trinity + Tank)
- Exposed services/tools have updated MCP client usage guidance.
- Audit records clarity, discoverability, known limitations, and troubleshooting quality.
- Any quality gap has severity, owner, and remediation target.

---

## Initial Blockers and Mitigation

- Blocker: Build identifier in metadata may still resolve as `unknown`.
  - Mitigation: Neo + Trinity implement env wiring and metadata source fallback priority.
- Blocker: Readability options not yet benchmarked across broad map backgrounds.
  - Mitigation: Tank runs benchmark matrix with Niobe acceptance thresholds.
- Blocker: Copilot guidance can drift from live contract.
  - Mitigation: S2-G6 audit includes parity check against exposed tool surface.

---

## Sprint Exit Criteria

1. All S2 gates are PASS with evidence.
2. Release-readiness report links to sprint evidence artifacts.
3. Any deferred work has owner, reason, and target sprint.
