# AZMaps-MCP Client Test Script
# 
# This PowerShell script demonstrates how to call the AZMaps-MCP service
# using JSON-RPC 2.0 over HTTP. Use this as a reference for integrating
# with Clawpilot or other MCP clients.

$ServiceUrl = "https://ca-azmaps-mcp-dev.graysand-f7f65db5.eastus.azurecontainerapps.io/message"
$ExpectedTools = @(
    "maps_search_address",
    "maps_batch_geocode",
    "maps_reverse_geocode",
    "maps_search_nearby",
    "maps_calculate_route",
    "maps_get_timezone",
    "maps_fit_viewport",
    "maps_render_static_map",
    "maps_generate_locked_html"
)

function Invoke-MCPRequest {
    param(
        [string]$Method,
        [hashtable]$Params = @{}
    )
    
    $request = @{
        jsonrpc = "2.0"
        method = $Method
        params = $Params
        id = (Get-Date).Ticks
    } | ConvertTo-Json -Depth 10 -Compress
    
    Write-Host "`n📤 Request: $Method" -ForegroundColor Cyan
    Write-Host $request -ForegroundColor Gray
    
    try {
        $response = Invoke-RestMethod -Uri $ServiceUrl `
            -Method POST `
            -ContentType "application/json" `
            -Body $request
        
        Write-Host "📥 Response: SUCCESS" -ForegroundColor Green
        return $response
    }
    catch {
        Write-Host "❌ Error: $($_.Exception.Message)" -ForegroundColor Red
        throw
    }
}

function Test-ListTools {
    Write-Host "`n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Yellow
    Write-Host "TEST 1: List All Tools" -ForegroundColor Yellow
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Yellow
    
    $result = Invoke-MCPRequest -Method "tools/list"
    $tools = $result.result.tools
    $toolNames = @($tools | ForEach-Object { $_.name })
    $missing = @($ExpectedTools | Where-Object { $_ -notin $toolNames })
    $unexpected = @($toolNames | Where-Object { $_ -notin $ExpectedTools })
    $countMatches = ($tools.Count -eq $ExpectedTools.Count)
    $rs005Pass = $countMatches -and ($missing.Count -eq 0)
    
    Write-Host "`n✅ Found $($tools.Count) tools:" -ForegroundColor Green
    foreach ($tool in $tools) {
        $desc = $tool.description.Substring(0, [Math]::Min(60, $tool.description.Length))
        Write-Host "  • $($tool.name): $desc..." -ForegroundColor White
    }

    Write-Host "`nRS-005 Tool Completeness:" -ForegroundColor Yellow
    Write-Host "  Expected count: $($ExpectedTools.Count)" -ForegroundColor White
    Write-Host "  Actual count:   $($tools.Count)" -ForegroundColor White
    Write-Host "  Missing tools:  $($missing -join ', ')" -ForegroundColor White
    Write-Host "  Unexpected:     $($unexpected -join ', ')" -ForegroundColor White
    Write-Host "  Result:         $(if($rs005Pass){'PASS'} else {'FAIL'})" -ForegroundColor $(if($rs005Pass){'Green'} else {'Red'})

    if (-not $rs005Pass) {
        throw "RS-005 failed: tools/list capability completeness mismatch."
    }
}

function Test-Geocode {
    Write-Host "`n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Yellow
    Write-Host "TEST 2: Geocode Address" -ForegroundColor Yellow
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Yellow
    
    $result = Invoke-MCPRequest -Method "tools/call" -Params @{
        name = "maps_search_address"
        arguments = @{
            address = "1 Microsoft Way, Redmond, WA"
        }
    }
    
    $content = $result.result.content[0].text | ConvertFrom-Json
    $location = $content.data
    
    Write-Host "`n✅ Geocoded: $($location.formattedAddress)" -ForegroundColor Green
    Write-Host "   Coordinates: $($location.coordinates.latitude), $($location.coordinates.longitude)" -ForegroundColor White
    Write-Host "   Confidence: $($location.confidence)" -ForegroundColor White
}

function Test-Route {
    Write-Host "`n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Yellow
    Write-Host "TEST 3: Calculate Route" -ForegroundColor Yellow
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Yellow
    
    $result = Invoke-MCPRequest -Method "tools/call" -Params @{
        name = "maps_calculate_route"
        arguments = @{
            waypoints = @(
                @{ latitude = 47.6205; longitude = -122.3493 }  # Space Needle
                @{ latitude = 47.6062; longitude = -122.3321 }  # Pike Place Market
            )
        }
    }
    
    $content = $result.result.content[0].text | ConvertFrom-Json
    $route = $content.data
    
    Write-Host "`n✅ Route calculated:" -ForegroundColor Green
    Write-Host "   Distance: $([Math]::Round($route.distanceMeters / 1000, 2)) km" -ForegroundColor White
    Write-Host "   Duration: $([Math]::Round($route.durationSeconds / 60)) minutes" -ForegroundColor White
}

function Test-Timezone {
    Write-Host "`n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Yellow
    Write-Host "TEST 4: Get Timezone" -ForegroundColor Yellow
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Yellow
    
    $result = Invoke-MCPRequest -Method "tools/call" -Params @{
        name = "maps_get_timezone"
        arguments = @{
            latitude = 47.6205
            longitude = -122.3493
        }
    }
    
    $content = $result.result.content[0].text | ConvertFrom-Json
    $tz = $content.data
    
    Write-Host "`n✅ Timezone: $($tz.timezoneId)" -ForegroundColor Green
    Write-Host "   UTC Offset: $($tz.utcOffset)" -ForegroundColor White
    Write-Host "   DST Active: $($tz.dstActive)" -ForegroundColor White
}

function Test-ViewportToStaticMapFlow {
    Write-Host "`n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Yellow
    Write-Host "TEST 5: Route -> Viewport -> Static Map Guidance Flow" -ForegroundColor Yellow
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Yellow

    $routeGeometry = '{"type":"LineString","coordinates":[[-103.70781,41.82859],[-104.55762,42.20348],[-106.32521,42.85724],[-108.21079,43.6506]]}'

    $viewportResult = Invoke-MCPRequest -Method "tools/call" -Params @{
        name = "maps_fit_viewport"
        arguments = @{
            routeGeometry = $routeGeometry
            width = 640
            height = 400
            padding = 48
        }
    }

    $viewportPayload = $viewportResult.result.content[0].text | ConvertFrom-Json
    if (-not $viewportPayload.success) {
        throw "maps_fit_viewport failed in guidance flow."
    }

    $center = $viewportPayload.data.center
    $zoom = $viewportPayload.data.zoom
    $recommendedPreset = $viewportPayload.data.staticMapGuidance.recommendedPinLabelPreset

    Write-Host "`n✅ Viewport fit computed:" -ForegroundColor Green
    Write-Host "   Center: $($center.latitude), $($center.longitude)" -ForegroundColor White
    Write-Host "   Zoom: $zoom" -ForegroundColor White
    Write-Host "   Recommended preset: $recommendedPreset" -ForegroundColor White

    $staticResult = Invoke-MCPRequest -Method "tools/call" -Params @{
        name = "maps_render_static_map"
        arguments = @{
            center = @{
                latitude = $center.latitude
                longitude = $center.longitude
            }
            zoom = $zoom
            width = 640
            height = 400
            format = "png"
            routeGeometry = $routeGeometry
            pinLabelPreset = $recommendedPreset
            pins = @(
                @{ latitude = 41.8285904; longitude = -103.707807; label = "1" },
                @{ latitude = 42.85724; longitude = -106.32521; label = "ScottsBluff" },
                @{ latitude = 43.6505995; longitude = -108.210787; label = "Hotel & Spa #2" }
            )
        }
    }

    $staticPayload = $staticResult.result.content[0].text | ConvertFrom-Json
    if (-not $staticPayload.success -or $staticPayload.data.contentType -ne 'image/png' -or $staticPayload.data.sizeBytes -le 0) {
        throw "maps_render_static_map failed in guidance flow."
    }

    Write-Host "✅ Static map rendered from viewport guidance" -ForegroundColor Green
    Write-Host "   Content Type: $($staticPayload.data.contentType)" -ForegroundColor White
    Write-Host "   Size (bytes): $($staticPayload.data.sizeBytes)" -ForegroundColor White
}

# Main execution
Write-Host "`n🚀 AZMaps-MCP Client Test Suite" -ForegroundColor Cyan
Write-Host "Service: $ServiceUrl" -ForegroundColor Gray

try {
    Test-ListTools
    Test-Geocode
    Test-Route
    Test-Timezone
    Test-ViewportToStaticMapFlow
    
    Write-Host "`n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Green
    Write-Host "✅ All tests passed!" -ForegroundColor Green
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`n" -ForegroundColor Green
}
catch {
    Write-Host "`n❌ Test failed: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
