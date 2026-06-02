# Neo Decision: Release Commit Discipline Enforcement

Date: 2026-06-02
Owner: Neo (Cloud Engineer)
Requested by: rpatchwork

## Decision
Production promotion must only proceed from a traceable commit that is already pushed to GitHub origin. Release promotion now enforces git provenance preflight checks and writes explicit release evidence artifacts.

## What Changed

1. Promotion script preflight now validates:
- branch context exists (no detached HEAD promotion),
- clean worktree by default,
- explicit dirty override policy only via `NEO_RELEASE_ALLOW_DIRTY=1`,
- commit reachability on `origin/<branch>` after fetch.

2. Promotion output now records and links release evidence:
- timestamped result JSON in `.squad/tmp/neo-release-promotion-result-<timestamp>.json`,
- timestamped evidence markdown in `.squad/tmp/neo-release-evidence-<timestamp>.md`,
- latest-pointer JSON in `.squad/tmp/neo-release-promotion-result.json`.

3. Required release sequence is documented in root and infra docs.

## Why
This prevents production promotion from unpublished local-only commits and improves auditability by linking commit provenance to deployed digest and runtime health evidence.

## Operational Policy
- Preferred mode: clean repo state before promotion.
- Exception mode: dirty worktree allowed only with explicit operator intent (`NEO_RELEASE_ALLOW_DIRTY=1`).
- Promotion must fail if commit is not reachable on origin.

## Validation Notes
These checks execute before any image promotion/deployment operation in `.scratch/neo-release-promotion.ps1`.
