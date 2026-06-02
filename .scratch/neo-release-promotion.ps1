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

    return [ordered]@{
        remoteName = $RemoteName
        remoteBranch = $remoteBranchRef
        remoteUrl = $remoteUrl
        commitReachableOnOrigin = $true
        commitUrl = $commitUrl
        gitWorktreeClean = ($statusLines.Count -eq 0)
        allowDirtyPolicyUsed = ($statusLines.Count -gt 0 -and $allowDirty)
        dirtyEntries = $statusLines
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
$commitShort = (git rev-parse --short=12 HEAD).Trim()
$commitFull = (git rev-parse HEAD).Trim()
$branch = (git branch --show-current).Trim()
$timestampUtc = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
$tag = "commit-$commitShort"
$preflight = Assert-ReleasePreflight -Branch $branch -Commit $commitFull
$loginServer = (az acr show -n $registry --query loginServer -o tsv).Trim()

if ([string]::IsNullOrWhiteSpace($loginServer)) {
    throw 'Failed to resolve ACR login server.'
}

$targetTagRef = "${loginServer}/${repo}:$tag"
$targetDigest = az acr manifest list-metadata --registry $registry --name $repo --query "[?tags[?@=='$tag']].digest | [0]" -o tsv
$buildRequired = [string]::IsNullOrWhiteSpace($targetDigest)

if ($buildRequired) {
    az acr build -r $registry -t $targetTagRef -f .scratch/Dockerfile.local-fallback .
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
    branch = $branch
    commit = $commitFull
    tag = $tag
    preflight = $preflight
    taggedImage = $targetTagRef
    digest = $targetDigest
    digestImage = $targetDigestRef
    previousImage = $currentImage
    buildRequired = $buildRequired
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

$runId = (Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmmss')
$resultPath = "$artifactDir\neo-release-promotion-result-$runId.json"
$legacyResultPath = "$artifactDir\neo-release-promotion-result.json"

$result['resultPath'] = $resultPath
$result['evidencePath'] = "$artifactDir\neo-release-evidence-$runId.md"

$result | ConvertTo-Json -Depth 6 | Set-Content -Path $resultPath -Encoding utf8
$result | ConvertTo-Json -Depth 6 | Set-Content -Path $legacyResultPath -Encoding utf8

Write-ReleaseEvidence -Result $result -Path $result.evidencePath

$result | ConvertTo-Json -Depth 6
