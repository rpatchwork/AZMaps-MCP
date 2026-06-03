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
$ExpectedToolCount = 9
$ExpectedTools = @(
  'maps_search_address',
  'maps_batch_geocode',
  'maps_reverse_geocode',
  'maps_search_nearby',
  'maps_calculate_route',
  'maps_get_timezone',
  'maps_fit_viewport',
  'maps_render_static_map',
  'maps_generate_locked_html'
)
$ExpectedToolName = 'maps_render_static_map'
$ExpectedViewportTool = 'maps_fit_viewport'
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
$ToolNames = @($Tools | ForEach-Object { $_.name })
$MissingTools = @($ExpectedTools | Where-Object { $_ -notin $ToolNames })
$UnexpectedTools = @($ToolNames | Where-Object { $_ -notin $ExpectedTools })
$StaticTool = $Tools | Where-Object { $_.name -eq $ExpectedToolName } | Select-Object -First 1
$ViewportTool = $Tools | Where-Object { $_.name -eq $ExpectedViewportTool } | Select-Object -First 1
$HasStaticTool = ($null -ne $StaticTool)
$HasViewportTool = ($null -ne $ViewportTool)
$HasPinStyle = ($HasStaticTool -and $null -ne $StaticTool.inputSchema.properties.pinStyle)
$HasViewportRouteGeometry = ($HasViewportTool -and $null -ne $ViewportTool.inputSchema.properties.routeGeometry)
$HasGuidance = ($HasStaticTool -and ($StaticTool.description -like "*$ExpectedGuidanceSnippet*"))
$ToolCountMatches = ($Tools.Count -eq $ExpectedToolCount)
$Rs005Pass = ($ToolCountMatches -and $MissingTools.Count -eq 0)

[ordered]@{
  toolsCount = $Tools.Count
  expectedToolsCount = $ExpectedToolCount
  toolCountMatches = $ToolCountMatches
  expectedTools = $ExpectedTools
  missingTools = $MissingTools
  unexpectedTools = $UnexpectedTools
  rs005CapabilityCompletenessPass = $Rs005Pass
  staticToolFound = $HasStaticTool
  viewportToolFound = $HasViewportTool
  viewportHasRouteGeometryProperty = $HasViewportRouteGeometry
  hasPinStyleProperty = $HasPinStyle
  hasReadabilityGuidance = $HasGuidance
} | ConvertTo-Json

if (-not $ToolCountMatches) { throw "Gate failed: tools/list count mismatch (actual=$($Tools.Count), expected=$ExpectedToolCount)." }
if (-not $Rs005Pass) { throw "Gate failed: RS-005 capability completeness mismatch. Missing=[$($MissingTools -join ', ')]." }
if (-not $HasStaticTool) { throw 'Gate failed: maps_render_static_map missing from tools/list.' }
if (-not $HasViewportTool) { throw 'Gate failed: maps_fit_viewport missing from tools/list.' }
if (-not $HasViewportRouteGeometry) { throw 'Gate failed: routeGeometry missing in maps_fit_viewport.inputSchema.properties.' }
if (-not $HasPinStyle) { throw 'Gate failed: pinStyle missing in maps_render_static_map.inputSchema.properties.' }
if (-not $HasGuidance) { throw 'Gate failed: readability guidance snippet missing in maps_render_static_map.description.' }
```

Expected outcome: tools/list exactly matches 9 published tools (RS-005 completeness), viewport tool is discoverable with `routeGeometry`, static map tool is discoverable with `pinStyle`, and readability guidance text is present.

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

### 4.2 Route -> viewport guidance smoke

```powershell
$RouteGeometry = '{"type":"LineString","coordinates":[[-103.70781,41.82859],[-104.55762,42.20348],[-106.32521,42.85724],[-108.21079,43.6506]]}'
$ViewportCall = Invoke-Mcp 'tools/call' @{
  name = 'maps_fit_viewport'
  arguments = @{
    routeGeometry = $RouteGeometry
    width = 640
    height = 400
    padding = 48
  }
} 2102

$ViewportPayload = $ViewportCall.result.content[0].text | ConvertFrom-Json
$ViewportPass = (
  $ViewportPayload.success -eq $true -and
  $null -ne $ViewportPayload.data.center -and
  $null -ne $ViewportPayload.data.zoom -and
  $ViewportPayload.data.staticMapGuidance.recommendedPinLabelPreset -eq 'highContrast'
)
[ordered]@{
  success = $ViewportPayload.success
  center = $ViewportPayload.data.center
  zoom = $ViewportPayload.data.zoom
  recommendedPinLabelPreset = $ViewportPayload.data.staticMapGuidance.recommendedPinLabelPreset
} | ConvertTo-Json
if (-not $ViewportPass) { throw 'Gate failed: maps_fit_viewport route guidance smoke failed.' }
```

Expected outcome: `maps_fit_viewport` succeeds with route geometry and returns center/zoom plus deterministic static-map guidance (`recommendedPinLabelPreset=highContrast`).

### 4.3 Static-map smoke using viewport guidance output

```powershell
$StaticCall = Invoke-Mcp 'tools/call' @{
  name = 'maps_render_static_map'
  arguments = @{
    center = @{
      latitude = $ViewportPayload.data.center.latitude
      longitude = $ViewportPayload.data.center.longitude
    }
    zoom = $ViewportPayload.data.zoom
    width = 640
    height = 400
    format = 'png'
    routeGeometry = $RouteGeometry
    pinLabelPreset = $ViewportPayload.data.staticMapGuidance.recommendedPinLabelPreset
    pins = @(
      @{ latitude = 41.8285904; longitude = -103.707807; label = '1' },
      @{ latitude = 42.85724; longitude = -106.32521; label = 'ScottsBluff' },
      @{ latitude = 43.6505995; longitude = -108.210787; label = 'Hotel & Spa #2' }
    )
  }
} 2103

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

### 4.4 Runtime metadata parity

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
