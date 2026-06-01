# Release Gap Report

- Date: 2026-06-01
- Requested by: rpatchwork
- Owner: Morpheus (Lead)
- Baseline deployed commit: `619c4ec1122601784f750ca24a33dfaf5ec84c50`
- Current local HEAD: `84b2bffe4be68c9e09576d1b00b6c7bde8c73b2d`

## Executive summary

Current state is **NO-GO** for release.

Release is blocked by three primary gaps:
1. Commit lineage is divergent from production (HEAD is not a descendant of deployed SHA).
2. Worktree is dirty (17 modified + 6 untracked paths), so no immutable candidate exists.
3. RS gate/provenance evidence is tied to deployed SHA `619c4ec...`, not the current candidate.

## Commit gap

- `git merge-base --is-ancestor 619c4ec... HEAD` => `false`
- Symmetric delta (`619c4ec... ... HEAD`) => `3 left / 1 right`
  - Deployed-side-only commits: 3
  - HEAD-only commits: 1 (`84b2bff test: harden static pin-label regression gates (#5)`)

Impact:
- Local release candidate is not a fast-forward progression from production.
- Releasing current HEAD without reconciliation risks dropping production-side fixes captured on the deployed line.

## Worktree gap

Current worktree is not release-ready:
- Modified tracked files: 17
- Untracked paths/files: 6

High-impact unstaged areas:
- Runtime/tooling code changes in `src/lib/azure-maps-client.ts`, `src/lib/types.ts`, `src/tools/reverse-geocode.ts`, `src/tools/static-map.ts`
- Test changes across integration/unit/performance suites
- Client-facing docs changed: `API-REFERENCE.md`, `LIMITATIONS.md`
- Untracked release artifacts and scratch outputs present (`.scratch/`, `.squad/reports/release-readiness.md`, others)

Impact:
- Candidate commit cannot be reproduced from current state.
- Gate results and docs may not correspond to what would actually be released.

## Gate/documentation gap

### RS-001 (Release provenance)
- Existing readiness evidence references branch `fix/static-pin-label-stability-gates` and commit `619c4ec...`.
- For a new release candidate, provenance fields must be reissued for the new SHA/PR/image digest.

### RS-002 (Deterministic pre-client gates)
- Prior PASS evidence is for the previous candidate snapshot.
- Current candidate has local deltas and requires fresh G1/G2/G3 execution evidence bound to the release SHA.

### RS-005 (Exposed capability completeness)
- API/tool docs and source are currently modified; completeness checklist must be revalidated against the exact committed server tool surface.

### Deployment provenance updates required post-release
After deployment of the new candidate, update `infra/stable/DEPLOYMENT_MANIFEST.md`:
- `Active Runtime Image Provenance` block (source commit, commit tag, immutable digest, active revision)
- `Published Images` table (new commit-linked tag/build date)
- Change log entry for the release event

## Release checklist (ordered, owner per step)

1. Reconcile commit lineage vs deployed branch (merge/cherry-pick decision, no dropped production commits).
   - Owner: Morpheus
2. Clean worktree to a single intentional candidate (stage/commit or discard non-release artifacts).
   - Owner: Morpheus
3. Lock candidate SHA and open/update release PR lineage.
   - Owner: Scribe
4. Run RS-002 gates on candidate SHA and capture timestamped evidence:
   - G1: static-map labeled-pin edge-case test
   - G2: azure-maps-client unit suite
   - G3: full `npx vitest run`
   - Owner: Tank
5. Refresh RS-001/RS-002/RS-005 entries in `.squad/reports/release-readiness.md` for the candidate SHA and sign-offs.
   - Owner: Scribe + Morpheus + Trinity
6. Build/push immutable image for candidate SHA and deploy.
   - Owner: Neo
7. Validate deployed endpoint (`/healthz`, `tools/list`, smoke tool call) and capture evidence.
   - Owner: Trinity + Tank
8. Update `infra/stable/DEPLOYMENT_MANIFEST.md` provenance and publish final GO/NO-GO decision.
   - Owner: Neo + Scribe + Morpheus

## Go/No-Go recommendation

**Recommendation: NO-GO** until all three blockers are closed:
1. Commit lineage reconciled with deployed SHA.
2. Worktree clean and candidate SHA fixed.
3. RS-001/RS-002/RS-005 evidence regenerated for the new candidate and post-deploy provenance updated.
