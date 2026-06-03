# Release Gate Run Evidence Template

- Date (UTC): <yyyy-mm-dd>
- Requested by: <name>
- Gate owner: Tank (Tester)
- Checklist source: `.squad/reports/pre-release-deterministic-gate-checklist.md`
- Candidate branch: <branch>
- Candidate commit: <full-sha>
- Candidate short commit: <short-sha>
- PR number: <number>
- PR URL: <url>
- Endpoint under test: <base-url>

## Gate 1: PR Provenance Verification

| Check | Command | Expected | Actual | Result |
|---|---|---|---|---|
| Branch/head snapshot | `git branch --show-current; git rev-parse HEAD; git rev-parse --short=12 HEAD` | Non-empty branch and SHAs | <fill> | PASS/FAIL |
| PR head parity | `gh pr view <pr> --json number,state,headRefName,headRefOid,baseRefName,url` | PR head SHA and branch match local candidate | <fill> | PASS/FAIL |

### Gate 1 Notes

- headMatches: <true/false>
- branchMatches: <true/false>
- firstFailureIfAny: <fill>

## Gate 2: Required Test Command Exits

| Check | Command | Expected Exit | Actual Exit | Result |
|---|---|---:|---:|---|
| Targeted static-map regression | `npx vitest run tests/integration/static-map.test.ts -t "Labeled Pins: URL Encoding Edge Cases" --reporter=verbose --no-color` | 0 | <fill> | PASS/FAIL |
| Targeted static-map unit contract | `npx vitest run tests/unit/azure-maps-client.test.ts --reporter=verbose --no-color` | 0 | <fill> | PASS/FAIL |
| Required release suite | `npm run test:required --silent` | 0 | <fill> | PASS/FAIL |

### Gate 2 Notes

- firstFailureIfAny: <fill>
- logPathOrSnippet: <fill>

## Gate 3: tools/list Schema Parity

| Check | Probe | Expected | Actual | Result |
|---|---|---|---|---|
| tools/list responds | `POST /message` `tools/list` | JSON-RPC success and tool array | <fill> | PASS/FAIL |
| Tool count parity | `tools.count` | 9 | <fill> | PASS/FAIL |
| RS-005 capability completeness | expected tool set diff (`missingTools`, `unexpectedTools`) | no missing published tools | <fill> | PASS/FAIL |
| Viewport tool discoverability | `maps_fit_viewport` | Present | <fill> | PASS/FAIL |
| Viewport routeGeometry contract | `maps_fit_viewport.inputSchema.properties.routeGeometry` | Present | <fill> | PASS/FAIL |
| Static map tool present | `maps_render_static_map` | Present | <fill> | PASS/FAIL |
| pinStyle schema parity | `inputSchema.properties.pinStyle` | Present | <fill> | PASS/FAIL |
| Readability guidance parity | Static map description snippet | Contains `Use pinLabelPreset="highContrast" for deterministic readability fallback.` | <fill> | PASS/FAIL |

### Gate 3 Notes

- toolsCount: <fill>
- missingTools: <fill>
- unexpectedTools: <fill>
- rs005CapabilityCompletenessPass: <true/false>
- hasViewportTool: <true/false>
- viewportHasRouteGeometry: <true/false>
- hasPinStyle: <true/false>
- firstFailureIfAny: <fill>

## Gate 4: Post-Deploy Parity (Live)

| Check | Probe | Expected | Actual | Result |
|---|---|---|---|---|
| Health parity | `GET /healthz` | `status=healthy` | <fill> | PASS/FAIL |
| Viewport guidance smoke parity | `tools/call maps_fit_viewport` with routeGeometry | `success=true`, center+zoom present, `recommendedPinLabelPreset=highContrast` | <fill> | PASS/FAIL |
| Static-map smoke parity from viewport output | `tools/call maps_render_static_map` using viewport center+zoom + labeled pins + routeGeometry | `success=true`, `contentType=image/png`, `sizeBytes>0` | <fill> | PASS/FAIL |
| Runtime metadata parity | `result._meta.version`, `result._meta.build.identifier` | Non-empty | <fill> | PASS/FAIL |

### Gate 4 Notes

- endpoint: <fill>
- revisionIfKnown: <fill>
- digestIfKnown: <fill>
- firstFailureIfAny: <fill>

## Run Timeline

| Step | Start UTC | End UTC | Duration | Result |
|---|---|---|---|---|
| Gate 1 | <fill> | <fill> | <fill> | PASS/FAIL |
| Gate 2 | <fill> | <fill> | <fill> | PASS/FAIL |
| Gate 3 | <fill> | <fill> | <fill> | PASS/FAIL |
| Gate 4 | <fill> | <fill> | <fill> | PASS/FAIL |

## Final Verdict

- GO/NO-GO: <GO|NO-GO>
- First failing check (if NO-GO): <fill>
- Blocking reason: <fill>
- Supersedes prior run: <yes/no + path>

## Sign-Off

- Tester sign-off (Tank): <YES/NO>
- Lead sign-off (Morpheus): <YES/NO>
- Approved for promotion/client retest: <YES/NO>
