# Sprint 002 Kickoff Artifact

- Date: 2026-06-02
- Requested by: rpatchwork
- Lead: Morpheus
- Scope: Post-release hardening and client trust signals for AZMaps-MCP

## Sprint Intent

Stabilize post-release delivery confidence, improve static map pin/label readability controls, complete client-visible version provenance, and raise Copilot/MCP client guidance quality.

## Owner Mapping (Expertise Aligned)

- Neo (Cloud/Release Engineering): release provenance to GitHub, branch/tag discipline, immutable release evidence, deployment traceability
- Niobe (Geospatial Product): static map readability option design, Azure Maps contract viability, default vs high-contrast behavior guidance
- Trinity (MCP/API): version metadata contract surfaced to clients, MCP response schema/docs updates, guidance quality updates for MCP clients
- Tank (Testing/Quality): deterministic gate execution, regression/compatibility coverage, Copilot client-facing validation evidence

## Acceptance Gates

| Gate ID | Priority Link | Gate Description | Owner | Exit Criteria |
|---|---|---|---|---|
| S2-G1 | Priority 1 | Release Provenance to GitHub | Neo | Candidate branch and commit pushed to origin; PR links recorded; release tag and immutable artifact digest recorded in release-readiness evidence |
| S2-G2 | Priority 1 | Release Publish Completeness | Tank | Required deterministic gate commands pass with timestamped evidence; no unverified local-only candidate promoted |
| S2-G3 | Priority 2 | Static Map Readability Contract | Niobe + Trinity | `maps_render_static_map` documents supported pin/label readability options (including fallback behavior), with examples and limitations published |
| S2-G4 | Priority 2 | Readability Regression Protection | Tank | Integration + unit tests cover labeled pins with readability options and edge URL encoding cases; gates exit 0 |
| S2-G5 | Priority 3 | Client-Visible Version Provenance | Trinity + Neo | MCP client-visible metadata includes stable service version and non-`unknown` build identifier source (commit or image digest) |
| S2-G6 | Priority 4 | Copilot Enablement Audit | Neo + Trinity + Tank | Audit completed for exposed services/tools and MCP client guidance quality; gaps logged with owner, severity, remediation path |

## Blockers / Risks At Kickoff

- B1: Build identifier currently resolves to `unknown` in live metadata/health, reducing client-side issue triage quality.
- B2: Readability controls are partially shipped but still require expanded benchmark evidence for varied map backgrounds.
- B3: Release confidence can regress without strict GitHub provenance discipline per candidate.
- B4: Copilot enablement documentation quality may drift as tools evolve unless audit is repeated each sprint.

## Definition of Done (Sprint 002)

1. S2-G1 through S2-G6 all marked PASS with evidence links.
2. Each gate has a named owner and explicit timestamped sign-off.
3. Remaining work is only non-blocking backlog, with owner and due window captured.
