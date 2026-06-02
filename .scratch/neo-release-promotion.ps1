param(
    [string]$SourceRef = 'HEAD',
    [string]$Branch,
    [switch]$ForceFreshBuild,
    [string]$TagSuffix
)

$ErrorActionPreference = 'Stop'

Set-Location 'c:\temp\AZMaps-MCP'
az account set --subscription 'ME-MngEnvMCAP156778-rypatch-1'

function Get-GitStatusLines {
    $statusLines = @(git status --porcelain)
    if ($statusLines.Count -eq 1 -and [string]::IsNullOrWhiteSpace($statusLines[0])) {
        return @()
    }

    return @($statusLines | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
}

function Convert-RemoteUrlToCommitUrl {
    param(
        [Parameter(Mandatory = $true)]
        [string]$RemoteUrl,
        [Parameter(Mandatory = $true)]
        [string]$Commit
    )

    if ([string]::IsNullOrWhiteSpace($RemoteUrl)) {
        return $null
    }

    $normalized = $RemoteUrl.Trim()
    if ($normalized -match '^git@github\.com:(.+)$') {
        $normalized = "https://github.com/$($Matches[1])"
    }

    if ($normalized.EndsWith('.git')) {
        $normalized = $normalized.Substring(0, $normalized.Length - 4)
    }

    if ($normalized -notmatch 'github\.com') {
        return $null
    }

    return "$normalized/commit/$Commit"
}

function Assert-ReleasePullRequestGate {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Branch,
        [Parameter(Mandatory = $true)]
        [string]$Commit
    )

    $ghCli = Get-Command gh -ErrorAction SilentlyContinue
    if (-not $ghCli) {
        throw 'Preflight failed: GitHub CLI (gh) is required for release PR validation. Install gh and retry.'
    }

    gh auth status --hostname github.com | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw 'Preflight failed: gh is not authenticated for github.com. Run gh auth login and retry.'
    }

    $prJson = gh pr list --head $Branch --state open --json number,title,headRefName,headRefOid,baseRefName,url
    if ($LASTEXITCODE -ne 0) {
        throw "Preflight failed: unable to query open PRs for branch '$Branch'."
    }

    $prs = @($prJson | ConvertFrom-Json)
    if ($prs.Count -eq 0) {
        throw "Preflight failed: no open release PR exists for current branch '$Branch'. Open a release PR before promotion."
    }

    $releasePrs = @($prs | Where-Object { $_.headRefName -eq $Branch -and ($_.title -match '(?i)release' -or $Branch -match '^(?i)release/') })
    if ($releasePrs.Count -eq 0) {
        throw "Preflight failed: open PR found for branch '$Branch' but none qualifies as a release PR. Use a release/* branch or include 'release' in the PR title."
    }

    $headMatches = @($releasePrs | Where-Object { $_.headRefOid -eq $Commit })
    if ($headMatches.Count -eq 0) {
        $sampleHead = $releasePrs[0].headRefOid
        throw "Preflight failed: release PR head SHA does not match local HEAD. Local=$Commit, PR=$sampleHead. Push current commit before promotion."
    }

    return [ordered]@{
        exists = $true
        branch = $Branch
        matchedCommit = $Commit
        prNumber = $headMatches[0].number
        prUrl = $headMatches[0].url
        prTitle = $headMatches[0].title
        prBase = $headMatches[0].baseRefName
    }
}

function Get-SectionBody {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Content,
        [Parameter(Mandatory = $true)]
        [string]$SectionHeader
    )

    $pattern = "(?ms)^##\s+$([Regex]::Escape($SectionHeader))\s*(?<body>.*?)(?=^##\s+|\z)"
    $match = [Regex]::Match($Content, $pattern)
    if (-not $match.Success) {
        return $null
    }

    return $match.Groups['body'].Value
}

function Assert-ReleaseEvidenceGate {
    param(
        [string]$RepoRoot = 'c:\temp\AZMaps-MCP'
    )

    $requiredFiles = @(
        '.squad/reports/release-readiness.md',
        '.squad/reports/deployment-verification.md'
    )

    $missingFiles = @()
    foreach ($relativePath in $requiredFiles) {
        $fullPath = Join-Path $RepoRoot $relativePath
        if (-not (Test-Path -LiteralPath $fullPath)) {
            $missingFiles += $relativePath
        }
    }

    if ($missingFiles.Count -gt 0) {
        throw "Preflight failed: required release gate evidence file(s) missing: $($missingFiles -join ', ')."
    }

    $readinessPath = Join-Path $RepoRoot '.squad/reports/release-readiness.md'
    $readinessContent = Get-Content -Raw -LiteralPath $readinessPath

    $requiredSections = @('RS-001 Release Provenance Gate', 'RS-002 Deterministic Pre-Client Gates', 'RS-005 Exposed Capability Completeness Review Gate')
    $failedSections = @()
    foreach ($section in $requiredSections) {
        $body = Get-SectionBody -Content $readinessContent -SectionHeader $section
        if ([string]::IsNullOrWhiteSpace($body) -or $body -notmatch '(?im)^-\s+Gate status:\s+PASS\b') {
            $failedSections += $section
        }
    }

    if ($failedSections.Count -gt 0) {
        throw "Preflight failed: release readiness markers are missing or not PASS for section(s): $($failedSections -join '; ')."
    }

    return [ordered]@{
        requiredFiles = $requiredFiles
        missingFiles = @()
        requiredPassSections = $requiredSections
        passSectionsValidated = $true
        readinessReport = '.squad/reports/release-readiness.md'
    }
}

function Assert-ReleasePreflight {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Branch,
        [Parameter(Mandatory = $true)]
        [string]$Commit,
        [string]$RemoteName = 'origin'
    )

    if ([string]::IsNullOrWhiteSpace($Branch)) {
        throw 'Preflight failed: detached HEAD is not allowed for production promotion. Checkout a branch and push it first.'
    }

    $statusLines = Get-GitStatusLines
    $allowDirty = ($env:NEO_RELEASE_ALLOW_DIRTY -eq '1')

    if ($statusLines.Count -gt 0 -and -not $allowDirty) {
        throw "Preflight failed: repository has uncommitted or untracked changes. Commit/push release changes first, or set NEO_RELEASE_ALLOW_DIRTY=1 for an explicit one-off override."
    }

    git fetch $RemoteName $Branch --quiet

    $remoteBranchRef = "$RemoteName/$Branch"
    $remoteBranchExists = (git branch -r --list $remoteBranchRef).Trim()
    if ([string]::IsNullOrWhiteSpace($remoteBranchExists)) {
        throw "Preflight failed: remote branch '$remoteBranchRef' does not exist. Push the branch before promotion."
    }

    git merge-base --is-ancestor $Commit $remoteBranchRef
    if ($LASTEXITCODE -ne 0) {
        throw "Preflight failed: commit $Commit is not reachable on '$remoteBranchRef'. Push commits to origin before promotion."
    }

    $remoteUrl = (git remote get-url $RemoteName).Trim()
    $commitUrl = Convert-RemoteUrlToCommitUrl -RemoteUrl $remoteUrl -Commit $Commit

    $prGate = Assert-ReleasePullRequestGate -Branch $Branch -Commit $Commit
    $evidenceGate = Assert-ReleaseEvidenceGate

    return [ordered]@{
        remoteName = $RemoteName
        remoteBranch = $remoteBranchRef
        remoteUrl = $remoteUrl
        commitReachableOnOrigin = $true
        commitUrl = $commitUrl
        releasePr = $prGate
        releaseEvidence = $evidenceGate
        gitWorktreeClean = ($statusLines.Count -eq 0)
        allowDirtyPolicyUsed = ($statusLines.Count -gt 0 -and $allowDirty)
        dirtyEntries = $statusLines
    }
}

function New-ReleaseBuildContext {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Commit,
        [Parameter(Mandatory = $true)]
        [string]$RunId
    )

    $worktreePath = Join-Path $env:TEMP "azmaps-mcp-release-$RunId"
    if (Test-Path $worktreePath) {
        Remove-Item -Path $worktreePath -Recurse -Force
    }

    git worktree add --detach $worktreePath $Commit | Out-Null

    return $worktreePath
}

function Remove-ReleaseBuildContext {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Path
    )

    if (-not (Test-Path $Path)) {
        return
    }

    git worktree remove --force $Path | Out-Null
}

function Initialize-ReleaseBuildContext {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Path
    )

    Push-Location $Path
    try {
        npm ci
        npm run build
    }
    finally {
        Pop-Location
    }
}

function Write-ReleaseEvidence {
    param(
        [Parameter(Mandatory = $true)]
        [hashtable]$Result,
        [Parameter(Mandatory = $true)]
        [string]$Path
    )

    $lines = @(
        '# Neo Release Promotion Evidence',
        '',
        "- Timestamp (UTC): $($Result.timestampUtc)",
        "- Branch: $($Result.branch)",
        "- Commit: $($Result.commit)",
        "- Commit Reachable On Origin: $($Result.preflight.commitReachableOnOrigin)",
        "- Commit URL: $($Result.preflight.commitUrl)",
        "- Release PR: #$($Result.preflight.releasePr.prNumber) ($($Result.preflight.releasePr.prUrl))",
        "- Release PR Head Matches Commit: $($Result.preflight.releasePr.matchedCommit -eq $Result.commit)",
        "- Release Evidence Gates Validated: $($Result.preflight.releaseEvidence.passSectionsValidated)",
        "- Promotion Result JSON: $($Result.resultPath)",
        "- Deployment Manifest: infra/stable/DEPLOYMENT_MANIFEST.md",
        "- Promotion Script: .scratch/neo-release-promotion.ps1",
        '',
        '## Runtime Outcome',
        "- Tag: $($Result.tag)",
        "- Tagged Image: $($Result.taggedImage)",
        "- Deployed Digest Image: $($Result.digestImage)",
        "- Previous Image: $($Result.previousImage)",
        "- Deploy Executed: $($Result.deployExecuted)",
        "- App FQDN: $($Result.appFqdn)",
        "- Revision: $($Result.latestRevisionName)",
        "- Health URL: $($Result.healthUrl)",
        "- Health Status: $($Result.healthStatus)",
        "- Health Service: $($Result.healthService)",
        "- Health Version: $($Result.healthVersion)"
    )

    Set-Content -Path $Path -Encoding utf8 -Value ($lines -join [Environment]::NewLine)
}

$repo = 'azmaps-mcp'
$registry = 'azmapsmcp'
$resourceGroup = 'rg-azmaps-mcp-dev'
$appName = 'ca-azmaps-mcp-dev'
$sourceCommitFull = (git rev-parse $SourceRef).Trim()
$sourceCommitShort = (git rev-parse --short=12 $SourceRef).Trim()

if ([string]::IsNullOrWhiteSpace($Branch)) {
    $Branch = (git branch --show-current).Trim()
}

$timestampUtc = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
$runId = (Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmmss')
$tag = "commit-$sourceCommitShort"
if ($ForceFreshBuild) {
    $suffix = $TagSuffix
    if ([string]::IsNullOrWhiteSpace($suffix)) {
        $suffix = $runId
    }

    $tag = "$tag-$suffix"
}

$preflight = Assert-ReleasePreflight -Branch $Branch -Commit $sourceCommitFull
$loginServer = (az acr show -n $registry --query loginServer -o tsv).Trim()

if ([string]::IsNullOrWhiteSpace($loginServer)) {
    throw 'Failed to resolve ACR login server.'
}

$targetTagRef = "${loginServer}/${repo}:$tag"
$targetDigest = az acr manifest list-metadata --registry $registry --name $repo --query "[?tags[?@=='$tag']].digest | [0]" -o tsv
$buildRequired = $ForceFreshBuild -or [string]::IsNullOrWhiteSpace($targetDigest)

$buildContextPath = $null

if ($buildRequired) {
    $buildContextPath = New-ReleaseBuildContext -Commit $sourceCommitFull -RunId $runId
    try {
        Initialize-ReleaseBuildContext -Path $buildContextPath
        az acr build -r $registry -t $targetTagRef -f .scratch/Dockerfile.local-fallback $buildContextPath
    }
    finally {
        Remove-ReleaseBuildContext -Path $buildContextPath
    }

    $targetDigest = az acr manifest list-metadata --registry $registry --name $repo --query "[?tags[?@=='$tag']].digest | [0]" -o tsv
}

if ([string]::IsNullOrWhiteSpace($targetDigest)) {
    throw "Failed to resolve digest for tag $tag after build."
}

$targetDigest = $targetDigest.Trim()
$targetDigestRef = "${loginServer}/${repo}@${targetDigest}"
$currentImage = (az containerapp show -g $resourceGroup -n $appName --query properties.template.containers[0].image -o tsv).Trim()
$deployExecuted = $false

if ($currentImage -ne $targetDigestRef) {
    az containerapp update -g $resourceGroup -n $appName --image $targetDigestRef -o none
    $deployExecuted = $true
}

$appInfo = az containerapp show -g $resourceGroup -n $appName --query '{name:name,latestRevisionName:properties.latestRevisionName,latestReadyRevisionName:properties.latestReadyRevisionName,fqdn:properties.configuration.ingress.fqdn,latestRevisionFqdn:properties.latestRevisionFqdn,provisioningState:properties.provisioningState,runningStatus:properties.runningStatus,image:properties.template.containers[0].image}' -o json | ConvertFrom-Json
$revisionInfo = az containerapp revision show -g $resourceGroup -n $appName --revision $appInfo.latestRevisionName --query '{name:name,active:properties.active,healthState:properties.healthState,provisioningState:properties.provisioningState,createdTime:properties.createdTime,image:properties.template.containers[0].image}' -o json | ConvertFrom-Json
$healthUrl = "https://$($appInfo.fqdn)/healthz"
$health = Invoke-RestMethod -Uri $healthUrl -Method GET -TimeoutSec 60

$result = [ordered]@{
    timestampUtc = $timestampUtc
    subscription = (az account show --query id -o tsv).Trim()
    branch = $Branch
    sourceRef = $SourceRef
    commit = $sourceCommitFull
    tag = $tag
    preflight = $preflight
    taggedImage = $targetTagRef
    digest = $targetDigest
    digestImage = $targetDigestRef
    previousImage = $currentImage
    buildRequired = $buildRequired
    freshBuildForced = [bool]$ForceFreshBuild
    deployExecuted = $deployExecuted
    latestRevisionName = $appInfo.latestRevisionName
    latestReadyRevisionName = $appInfo.latestReadyRevisionName
    appFqdn = $appInfo.fqdn
    latestRevisionFqdn = $appInfo.latestRevisionFqdn
    appProvisioningState = $appInfo.provisioningState
    appRunningStatus = $appInfo.runningStatus
    revisionHealthState = $revisionInfo.healthState
    revisionProvisioningState = $revisionInfo.provisioningState
    revisionCreatedTime = $revisionInfo.createdTime
    healthUrl = $healthUrl
    healthStatus = $health.status
    healthService = $health.service
    healthVersion = $health.version
}

$artifactDir = 'c:\temp\AZMaps-MCP\.squad\tmp'
New-Item -ItemType Directory -Path $artifactDir -Force | Out-Null

$resultPath = "$artifactDir\neo-release-promotion-result-$runId.json"
$legacyResultPath = "$artifactDir\neo-release-promotion-result.json"

$result['resultPath'] = $resultPath
$result['evidencePath'] = "$artifactDir\neo-release-evidence-$runId.md"

$result | ConvertTo-Json -Depth 6 | Set-Content -Path $resultPath -Encoding utf8
$result | ConvertTo-Json -Depth 6 | Set-Content -Path $legacyResultPath -Encoding utf8

Write-ReleaseEvidence -Result $result -Path $result.evidencePath

$result | ConvertTo-Json -Depth 6
