# Deterministic Pre-Release Gate Checklist

- Owner: Tank (Tester)
- Requested by: rpatchwork
- Effective date: 2026-06-02
- Scope: Every release cycle before GO recommendation

## Purpose

Provide one repeatable gate flow with explicit commands and expected outcomes for:

1. PR provenance verification
2. Required test command exits
3. tools/list schema parity checks
4. Post-deploy parity verification

## Required Inputs (set once per run)

```powershell
$ErrorActionPreference = 'Stop'
$RepoRoot = 'c:\temp\AZMaps-MCP'
$BaseUrl = 'https://ca-azmaps-mcp-dev.graysand-f7f65db5.eastus.azurecontainerapps.io'
$MessageUrl = "$BaseUrl/message"
$PrNumber = '<set-pr-number>'
$ExpectedToolCount = 8
$ExpectedToolName = 'maps_render_static_map'
$ExpectedGuidanceSnippet = 'Use pinLabelPreset="highContrast" for deterministic readability fallback.'
Set-Location $RepoRoot
```

Expected outcome: variables set; working directory is repository root.

## Gate 1: PR Provenance Verification

### 1.1 Candidate branch/head snapshot

```powershell
$Branch = (git branch --show-current).Trim()
$Head = (git rev-parse HEAD).Trim()
$ShortHead = (git rev-parse --short=12 HEAD).Trim()
[ordered]@{
  branch = $Branch
  head = $Head
  shortHead = $ShortHead
} | ConvertTo-Json
```

Expected outcome: branch and commit values are non-empty.

### 1.2 PR head parity with local candidate

```powershell
$Pr = gh pr view $PrNumber --json number,title,state,headRefName,headRefOid,baseRefName,url | ConvertFrom-Json
$HeadMatches = ($Pr.headRefOid -eq $Head)
$BranchMatches = ($Pr.headRefName -eq $Branch)
[ordered]@{
  prNumber = $Pr.number
  prState = $Pr.state
  prUrl = $Pr.url
  prHead = $Pr.headRefOid
  localHead = $Head
  headMatches = $HeadMatches
  prBranch = $Pr.headRefName
  localBranch = $Branch
  branchMatches = $BranchMatches
} | ConvertTo-Json
if (-not $HeadMatches -or -not $BranchMatches) { throw 'PR provenance mismatch: local candidate is not the PR head.' }
```

Expected outcome: `headMatches=true` and `branchMatches=true`.

## Gate 2: Required Test Command Exits

### 2.1 Targeted static-map regression

```powershell
npx vitest run tests/integration/static-map.test.ts -t "Labeled Pins: URL Encoding Edge Cases" --reporter=verbose --no-color
if ($LASTEXITCODE -ne 0) { throw "Gate failed: static-map targeted regression exit=$LASTEXITCODE" }
```

Expected outcome: exit code 0.

### 2.2 Targeted static-map unit contract

```powershell
npx vitest run tests/unit/azure-maps-client.test.ts --reporter=verbose --no-color
if ($LASTEXITCODE -ne 0) { throw "Gate failed: azure-maps-client unit exit=$LASTEXITCODE" }
```

Expected outcome: exit code 0.

### 2.3 Required release suite

```powershell
npm run test:required --silent
if ($LASTEXITCODE -ne 0) { throw "Gate failed: test:required exit=$LASTEXITCODE" }
```

Expected outcome: exit code 0.

## Gate 3: tools/list Schema Parity (Pre-Deploy Candidate Contract)

### 3.1 MCP helpers

```powershell
function Invoke-Mcp([string]$method, [hashtable]$params, [int]$id) {
  $body = @{ jsonrpc = '2.0'; id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 40 -Compress
  Invoke-RestMethod -Uri $MessageUrl -Method POST -ContentType 'application/json' -Body $body
}
```

Expected outcome: helper defined with no errors.

### 3.2 tools/list contract check

```powershell
$ListResponse = Invoke-Mcp 'tools/list' @{} 2101
$Tools = @($ListResponse.result.tools)
$StaticTool = $Tools | Where-Object { $_.name -eq $ExpectedToolName } | Select-Object -First 1
$HasStaticTool = ($null -ne $StaticTool)
$HasPinStyle = ($HasStaticTool -and $null -ne $StaticTool.inputSchema.properties.pinStyle)
$HasGuidance = ($HasStaticTool -and ($StaticTool.description -like "*$ExpectedGuidanceSnippet*"))
$ToolCountMatches = ($Tools.Count -eq $ExpectedToolCount)

[ordered]@{
  toolsCount = $Tools.Count
  expectedToolsCount = $ExpectedToolCount
  toolCountMatches = $ToolCountMatches
  staticToolFound = $HasStaticTool
  hasPinStyleProperty = $HasPinStyle
  hasReadabilityGuidance = $HasGuidance
} | ConvertTo-Json

if (-not $ToolCountMatches) { throw "Gate failed: tools/list count mismatch (actual=$($Tools.Count), expected=$ExpectedToolCount)." }
if (-not $HasStaticTool) { throw 'Gate failed: maps_render_static_map missing from tools/list.' }
if (-not $HasPinStyle) { throw 'Gate failed: pinStyle missing in maps_render_static_map.inputSchema.properties.' }
if (-not $HasGuidance) { throw 'Gate failed: readability guidance snippet missing in maps_render_static_map.description.' }
```

Expected outcome: tool count matches expected; static map tool found; `pinStyle` schema present; readability guidance text present.

## Gate 4: Post-Deploy Parity (Live Runtime)

### 4.1 Health check

```powershell
$Health = Invoke-RestMethod -Uri "$BaseUrl/healthz" -Method GET -TimeoutSec 60
[ordered]@{
  status = $Health.status
  service = $Health.service
  version = $Health.version
} | ConvertTo-Json
if ($Health.status -ne 'healthy') { throw "Gate failed: /healthz status=$($Health.status)" }
```

Expected outcome: `status=healthy`.

### 4.2 Static-map labeled pins + routeGeometry smoke

```powershell
$RouteGeometry = '{"type":"LineString","coordinates":[[-103.70781,41.82859],[-104.55762,42.20348],[-106.32521,42.85724],[-108.21079,43.6506]]}'
$StaticCall = Invoke-Mcp 'tools/call' @{
  name = 'maps_render_static_map'
  arguments = @{
    center = @{ latitude = 42.739355; longitude = -105.965204 }
    zoom = 7
    width = 640
    height = 400
    format = 'png'
    routeGeometry = $RouteGeometry
    pins = @(
      @{ latitude = 41.8285904; longitude = -103.707807; label = '1' },
      @{ latitude = 42.85724; longitude = -106.32521; label = 'ScottsBluff' },
      @{ latitude = 43.6505995; longitude = -108.210787; label = 'Hotel & Spa #2' }
    )
  }
} 2102

$StaticPayload = $StaticCall.result.content[0].text | ConvertFrom-Json
$StaticPass = (
  $StaticPayload.success -eq $true -and
  $StaticPayload.data.contentType -eq 'image/png' -and
  [int]$StaticPayload.data.sizeBytes -gt 0
)
[ordered]@{
  success = $StaticPayload.success
  contentType = $StaticPayload.data.contentType
  sizeBytes = $StaticPayload.data.sizeBytes
} | ConvertTo-Json
if (-not $StaticPass) { throw 'Gate failed: maps_render_static_map post-deploy smoke failed.' }
```

Expected outcome: `success=true`, `contentType=image/png`, `sizeBytes>0`.

### 4.3 Runtime metadata parity

```powershell
$MetaVersion = $StaticPayload._meta.version
$MetaBuildId = $StaticPayload._meta.build.identifier
[ordered]@{
  metaVersion = $MetaVersion
  metaBuildIdentifier = $MetaBuildId
} | ConvertTo-Json
if ([string]::IsNullOrWhiteSpace($MetaVersion)) { throw 'Gate failed: result._meta.version missing.' }
if ([string]::IsNullOrWhiteSpace($MetaBuildId)) { throw 'Gate failed: result._meta.build.identifier missing.' }
```

Expected outcome: non-empty runtime metadata fields.

## Release Gate Verdict Rule

- GO only when Gates 1, 2, 3, and 4 all pass.
- NO-GO when any step fails.
- On failure: record first failing step, exact command, exit/error, and timestamp.

## Evidence Recording Rule

Use `.squad/templates/release-gate-run-evidence-template.md` as the single source for each cycle run and save the completed report under `.squad/reports/`.
