# AZMaps-MCP

[![Status](https://img.shields.io/badge/status-v1.0%20operational-brightgreen)](https://github.com/rpatchwork/AZMaps-MCP)
[![Tools](https://img.shields.io/badge/tools-9%20primitives-blue)](#features)
[![Deployment](https://img.shields.io/badge/deployment-Azure%20Container%20Apps-0078D4)](#deployment)

Model Context Protocol (MCP) server exposing Azure Maps geospatial APIs to AI agents. Provides 9 production-ready primitives for geocoding, routing, viewport fitting, POI search, timezone lookup, and map visualization.

**Production Endpoint:** `https://ca-azmaps-mcp-dev.graysand-f7f65db5.eastus.azurecontainerapps.io`

## Features

AZMaps-MCP exposes 9 geospatial tools via JSON-RPC 2.0:

1. **`maps_search_address`** — Convert address strings to geographic coordinates
2. **`maps_batch_geocode`** — Batch geocoding for multi-stop itineraries
3. **`maps_reverse_geocode`** — Convert coordinates to formatted addresses
4. **`maps_search_nearby`** — Find points of interest by category and radius
5. **`maps_calculate_route`** — Calculate driving routes with waypoints
6. **`maps_get_timezone`** — Get timezone information for coordinates
7. **`maps_fit_viewport`** — Compute viewport center/zoom from route geometry and/or coordinate sets
8. **`maps_render_static_map`** — Generate static map images with overlays
9. **`maps_generate_locked_html`** — Generate locked HTML maps for large route overlays

### Static Map Mitigation Defaults

- Use `maps_fit_viewport` first so the server computes stable center/zoom and default 48px padding.
- For labeled pins, default to `pinLabelPreset: "highContrast"` and keep `pinStyle.labelSize` around 11-12 for dense stop maps.
- Route overlay style controls on `maps_render_static_map`:
  - `routeColor`: 6-digit hex (`#RRGGBB` or `RRGGBB`), default when omitted = `FF0000`
  - `routeWidth`: line width in pixels (1-20), default when omitted = `3`
  - `routeOpacity`: line opacity (0-1), default when omitted = `1`
  - Omitting all three preserves current rendering behavior for backward compatibility.
- Reduce clipping risk by increasing viewport padding to 64+ when labels are near the map edge.
- If label collisions remain heavy after fit and style tuning, split into multiple maps or use `maps_generate_locked_html`.

All tools return structured JSON responses with standardized error handling.

### Copilot/Agent Best Practices (Low-Complexity Defaults)

Use these defaults to keep client logic simple and predictable:

- `maps_search_address`: keep `maxResults: 1` unless disambiguation is required.
- `maps_batch_geocode`: geocode all stops first; repair only failed entries.
- `maps_reverse_geocode`: convert raw coordinates into human-confirmable location text.
- `maps_search_nearby`: use `category` (not freeform query fields), start with small radius, then expand radius before broadening category.
- `maps_calculate_route`: start with `outputLevel: "summary"`; request `"full"` only when geometry/instructions are required.
- `maps_get_timezone`: query destination and each overnight stop for time-safe itineraries.
- `maps_fit_viewport`: run before static rendering so center/zoom/padding are server-computed.
- `maps_render_static_map`: prefer for compact shareable output; apply `pinLabelPreset: "highContrast"` for dense labeled stops.
- `maps_generate_locked_html`: use when route or marker density makes static overlays fragile.

## Travel Planning Playbooks (Tool-First)

These playbooks are designed for Copilot-style travel assistants serving human users. They use only currently exposed MCP tools and avoid prompt-heavy reasoning patterns.

### 1) Build a multi-stop itinerary

1. `maps_batch_geocode` for all traveler-provided stops.
2. `maps_calculate_route` with geocoded coordinates (`outputLevel: "summary"` first).
3. `maps_get_timezone` for destination (and major intermediate stops if crossing regions).
4. `maps_render_static_map` for shareable itinerary image.
5. If static overlay is too large, switch to `maps_generate_locked_html`.

### 2) Find nearby services around a stop

1. `maps_search_address` (or itinerary stop coordinates).
2. `maps_search_nearby` with a specific category and small radius.
3. If no results, increase radius before changing category.
4. Optional `maps_render_static_map` with pins for top results.

### 3) Explain "where am I" from coordinates

1. `maps_reverse_geocode` to produce user-facing location text.
2. `maps_search_nearby` for context (food, transit, parking, etc.).
3. `maps_get_timezone` for local-time-safe scheduling.

### 4) Prepare a visual artifact for handoff

1. Start with `maps_render_static_map` for compact visual output.
2. Use labeled pins for key stops only (not every candidate).
3. Use `maps_generate_locked_html` when route/pin complexity grows.

For full per-tool guidance, see [API-REFERENCE.md](API-REFERENCE.md#copilot-travel-assistant-operating-playbook).

## MCP Client Usage Model

This server uses MCP JSON-RPC over HTTP.

- Discover tools with `tools/list`.
- Invoke tools with `tools/call`.
- Parse tool output from `result.content[0].text`.

Most tools return JSON text in the following shape:

```json
{
  "success": true,
  "data": {}
}
```

On tool-level failures, the text payload uses:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "...",
    "retryable": false
  }
}
```

Special case:

- `maps_generate_locked_html` returns raw HTML text (not JSON) in `result.content[0].text`.

## Quick Start

**List Available Tools:**
```bash
curl -X POST https://ca-azmaps-mcp-dev.graysand-f7f65db5.eastus.azurecontainerapps.io/message \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/list"
  }'
```

**Call a Tool (Geocode Example):**
```bash
curl -X POST https://ca-azmaps-mcp-dev.graysand-f7f65db5.eastus.azurecontainerapps.io/message \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/call",
    "params": {
      "name": "maps_search_address",
      "arguments": {
        "address": "1 Microsoft Way, Redmond, WA"
      }
    }
  }'
```

## Architecture

**Transport:** HTTP-only request-response (JSON-RPC 2.0)
- **Endpoint:** `POST /message` — MCP JSON-RPC over HTTP
- **Health Check:** `GET /healthz` — Container health probe
- **Port:** 3000 (configurable via `PORT` environment variable)

**Why HTTP-only?** SSE streaming transport is deferred to v1.1. All 9 V1 tools are synchronous operations with manageable response sizes (<200KB), making HTTP request-response sufficient for production use.

## Client Version Metadata

Every successful JSON-RPC `result` now includes additive metadata at `result._meta` so clients can identify the exact production build during normal tool usage.

- `result._meta.version`: semantic service version (example: `1.0.0`)
- `result._meta.build.identifier`: immutable build identifier (preferred image digest, otherwise commit, otherwise runtime revision fallback)
- `result._meta.build.identifierSource`: `imageDigest`, `commit`, or `unknown`

This metadata is included on `initialize`, `tools/list`, and `tools/call` responses without changing existing `content` payload contracts.

Fallback behavior for `identifierSource: unknown`:
- If digest and commit env values are unavailable, the server sets `build.identifier` to `runtime:<revision-or-hostname>` when runtime revision context exists.
- If no runtime context exists, `build.identifier` is `unknown`.

### MCP Client Example: Read `result._meta` on `tools/call`

TypeScript (agent or coplay client):

```ts
type ToolCallResponse = {
  result?: {
    content?: Array<{ type: string; text: string }>;
    _meta?: {
      version?: string;
      build?: {
        identifier?: string;
        identifierSource?: 'imageDigest' | 'commit' | 'unknown';
        commit?: string;
        imageDigest?: string;
      };
    };
  };
};

function extractBuildMetadata(response: ToolCallResponse) {
  const meta = response.result?._meta;
  return {
    version: meta?.version ?? 'unknown',
    identifier: meta?.build?.identifier ?? 'unknown',
    identifierSource: meta?.build?.identifierSource ?? 'unknown',
    commit: meta?.build?.commit,
    imageDigest: meta?.build?.imageDigest,
  };
}
```

PowerShell (sample triage script):

```powershell
$response = Invoke-RestMethod -Method Post -Uri "$BaseUrl/message" -ContentType 'application/json' -Body $body
$meta = $response.result._meta
[pscustomobject]@{
  Version          = $meta.version
  BuildIdentifier  = $meta.build.identifier
  IdentifierSource = $meta.build.identifierSource
  Commit           = $meta.build.commit
  ImageDigest      = $meta.build.imageDigest
}
```

## Deployment

**Azure Resources:**
- **Container App:** `ca-azmaps-mcp-dev` (East US)
- **Container Registry:** `azmapsmcp.azurecr.io`
- **Azure Maps Account:** Gen2 (public endpoint)
- **Resource Group:** `rg-azmaps-mcp-dev`

**Deployment Stack:**
- Azure Container Apps (minReplicas: 1, maxReplicas: 3)
- Managed Identity (AcrPull for image registry)
- Log Analytics (30-day retention)

See [`infra/`](infra/) for Bicep templates and deployment documentation.

### Production Promotion Discipline (Required)

Before promoting a production image, the release flow must prove git provenance and produce release evidence.

1. Ensure release changes are committed.
2. Push the release branch/commit to `origin`.
3. Run promotion script: `pwsh -NoProfile -NonInteractive -File .scratch/neo-release-promotion.ps1`.
4. Preflight gate must pass:
  - repo is clean, or explicit override policy is set (`NEO_RELEASE_ALLOW_DIRTY=1`),
  - commit SHA is captured,
  - commit is reachable from `origin/<current-branch>`.
5. Promote by commit-linked image tag (`commit-<sha12>`) to immutable digest.
6. Verify health endpoint and active revision.
7. Record release evidence artifacts from `.squad/tmp/` in the release notes/decision record.

Artifacts emitted by promotion script:
- `.squad/tmp/neo-release-promotion-result-<timestamp>.json`
- `.squad/tmp/neo-release-evidence-<timestamp>.md`
- `.squad/tmp/neo-release-promotion-result.json` (latest pointer)

## Testing

**Test Coverage:**
- ✅ **87/87 unit tests** passing (100%)
- ✅ **55/73 integration tests** passing (75%)

**Known Test Gaps:**
- 18 integration test failures are documented edge cases (unicode addresses, polar coordinates, ocean routes)
- See [LIMITATIONS.md](LIMITATIONS.md) for details

## Getting Started (Local Development)

**Prerequisites:**
- Node.js 20+
- Azure Maps API key (see [Azure Portal](https://portal.azure.com))
- Docker (optional, for containerized testing)

**Setup:**
```bash
# Clone repository
git clone https://github.com/rpatchwork/AZMaps-MCP.git
cd AZMaps-MCP

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env and add your AZURE_MAPS_API_KEY

# Run in development mode
npm run dev

# Run tests
npm test
```

## Project Structure

```
AZMaps-MCP/
├── src/
│   ├── server.ts              # MCP server entry point
│   ├── lib/
│   │   ├── azure-maps-client.ts  # Azure Maps REST API client
│   │   ├── types.ts           # TypeScript type definitions
│   │   └── errors.ts          # Standardized error handling
│   └── tools/                 # 9 MCP tool implementations
├── tests/
│   ├── unit/                  # 87 unit tests
│   ├── integration/           # 73 integration tests
│   └── performance/           # Performance benchmarks
├── infra/                     # Bicep infrastructure templates
└── Dockerfile                 # Production container image

```

## Documentation

- **[LIMITATIONS.md](LIMITATIONS.md)** — Known issues and deferred features
- **[ROADMAP.md](ROADMAP.md)** — V1.1 scope and future plans
- **[TRAVEL-PLANNING-BACKLOG.md](TRAVEL-PLANNING-BACKLOG.md)** — Prioritized next Azure Maps capabilities to expose for travel assistants
- **[infra/README.md](infra/README.md)** — Deployment guide
- **[.squad/](/.squad/)** — Team decisions and sprint planning

## Contributing

This project follows the **Core Operating Principles** documented in `.squad/`:
- Build primitives first, add complexity iteratively
- Test everything before deployment
- Check assumptions, ask for clarification
- Git history is your safety net

## License

MIT
