# Azure Maps MCP Server — API Reference

**Version:** 1.0.0  
**Protocol:** JSON-RPC 2.0 over HTTP  
**Base URL:** `https://ca-azmaps-mcp-dev.graysand-f7f65db5.eastus.azurecontainerapps.io`  
**Last Updated:** 2026-06-02

---

## Overview

This document provides a complete reference for all 9 MCP tools in the Azure Maps MCP Server. Each tool follows the Model Context Protocol (MCP) specification and wraps Azure Maps Gen2 REST APIs or Azure Maps Web SDK rendering.

### Tool Discovery

To discover all available tools, send a `tools/list` request:

```json
{
  "jsonrpc": "2.0",
  "method": "tools/list",
  "params": {},
  "id": 1
}
```

**Response:**
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "tools": [
      {"name": "maps_search_address", "description": "...", "inputSchema": {...}},
      {"name": "maps_batch_geocode", "description": "...", "inputSchema": {...}},
      {"name": "maps_reverse_geocode", "description": "...", "inputSchema": {...}},
      {"name": "maps_search_nearby", "description": "...", "inputSchema": {...}},
      {"name": "maps_calculate_route", "description": "...", "inputSchema": {...}},
      {"name": "maps_get_timezone", "description": "...", "inputSchema": {...}},
      {"name": "maps_fit_viewport", "description": "...", "inputSchema": {...}},
      {"name": "maps_render_static_map", "description": "...", "inputSchema": {...}},
      {"name": "maps_generate_locked_html", "description": "...", "inputSchema": {...}}
    ],
    "_meta": {
      "version": "1.0.0",
      "build": {
        "identifier": "sha256:97517d493e336d6414135be0c5f00d69e75597e5dcf6ab581f64210fc93c9f08",
        "identifierSource": "imageDigest",
        "imageDigest": "sha256:97517d493e336d6414135be0c5f00d69e75597e5dcf6ab581f64210fc93c9f08"
      },
      "source": "jsonrpc-result"
    }
  }
}
```

### Client Build Metadata (All Successful JSON-RPC Results)

All successful `result` objects include additive metadata at `result._meta`:

- `result._meta.version`: semantic service version
- `result._meta.build.identifier`: immutable build identifier (image digest preferred, commit fallback, runtime fallback when commit/digest are unavailable)
- `result._meta.build.identifierSource`: `imageDigest`, `commit`, or `unknown`

This metadata is included on `initialize`, `tools/list`, and `tools/call` without changing existing `result.content` payload format.

When `identifierSource` is `unknown`, clients should still capture `build.identifier`. The server uses `runtime:<revision-or-hostname>` when deployment/runtime revision context is available; otherwise it returns `unknown`.

### MCP Client Extraction Example (`tools/call`)

TypeScript:

```ts
const response = await fetch(`${baseUrl}/message`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    jsonrpc: '2.0',
    id: 42,
    method: 'tools/call',
    params: {
      name: 'maps_search_address',
      arguments: { address: '1 Microsoft Way, Redmond, WA' },
    },
  }),
}).then((r) => r.json());

const meta = response.result?._meta;
const buildId = meta?.build?.identifier ?? 'unknown';
const buildSource = meta?.build?.identifierSource ?? 'unknown';
```

PowerShell:

```powershell
$resp = Invoke-RestMethod -Method Post -Uri "$BaseUrl/message" -ContentType 'application/json' -Body $body
$buildIdentifier = $resp.result._meta.build.identifier
$buildSource = $resp.result._meta.build.identifierSource
```

Client parsing note:

- For most tools, `result.content[0].text` is JSON text containing `{ success, data }` or `{ success, error }`.
- `maps_generate_locked_html` is the exception and returns raw HTML text in `result.content[0].text`.

### Copilot Travel Assistant Operating Playbook

This section is optimized for a Copilot travel-planning assistant and intentionally stays tool-first.

#### Workflow A: Traveler request -> route + visual

1. Call `maps_batch_geocode` for all stops in one request.
2. If any stop fails, ask only for that stop to be clarified; do not re-ask all stops.
3. Call `maps_calculate_route` with `outputLevel: "summary"` for first response speed.
4. If you need a map visual, call `maps_fit_viewport` with route geometry and/or stop coordinates.
5. Call `maps_render_static_map` using returned center/zoom.
6. If static output becomes too complex (many pins/long route), call `maps_generate_locked_html`.

#### Workflow B: Stay/food/parking around a planned stop

1. Use stop coordinates from itinerary context (or geocode once with `maps_search_address`).
2. Call `maps_search_nearby` with a concrete category and constrained radius.
3. If empty result, increase radius before widening category terms.

#### Workflow C: Time-safe planning across regions

1. Call `maps_get_timezone` for destination coordinates.
2. For cross-region itineraries, call timezone for each overnight stop.
3. Present local-time interpretation in assistant text, not raw UTC-only times.

#### Per-Tool Operating Tips (Concise)

| Tool | Use in Travel Assistant | Operating Tip |
|------|-------------------------|---------------|
| `maps_search_address` | Resolve single ambiguous stop | Use `countryFilter` when city names are duplicated globally. |
| `maps_batch_geocode` | Normalize complete stop list | Treat partial failures as expected; repair only failed items. |
| `maps_reverse_geocode` | Human-readable location from GPS | Use for confirmation text before searching nearby POIs. |
| `maps_search_nearby` | Hotels, food, transit, parking | Tune `radius` first; keep `maxResults` low (5-10) for relevance. |
| `maps_calculate_route` | Duration/distance and route shape | Start with `summary`; request `full` only if geometry/instructions are needed. |
| `maps_get_timezone` | Arrival/departure local-time correctness | Query per overnight stop to avoid DST/timezone mistakes. |
| `maps_fit_viewport` | Server-computed center/zoom for route visuals | Run before static map rendering to avoid client viewport math and clipping drift. |
| `maps_render_static_map` | Fast, shareable visual artifact | Keep pins focused on committed stops, not all candidates. |
| `maps_generate_locked_html` | Large/complex itinerary visualization | Preferred fallback when static overlay size/complexity is a risk. |

#### Minimal Decision Rules

- Prefer fewer tool calls with richer arguments over repetitive single-item calls.
- Keep assistant prompts simple; push operational logic into predictable tool sequence.
- Avoid using `maps_calculate_route` with `outputLevel: "full"` unless route geometry/instructions are explicitly required.
- For route visuals, prefer the sequence `maps_calculate_route` -> `maps_fit_viewport` -> `maps_render_static_map`.
- When both map tools are viable, start with `maps_render_static_map` and escalate to `maps_generate_locked_html` only for complexity.

---

## 1. maps_search_address

**Purpose:** Convert an address string to geographic coordinates (forward geocoding). Returns latitude, longitude, formatted address, and confidence score.

**Azure Maps API:** Search API v2026-01-01 (`GET /search/address/json`)

### MCP Schema

```json
{
  "name": "maps_search_address",
  "description": "Convert an address string to geographic coordinates (geocoding). Returns latitude, longitude, formatted address, and confidence score.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "address": {
        "type": "string",
        "description": "Address to geocode (e.g., \"1 Microsoft Way, Redmond, WA\" or \"Space Needle, Seattle\")"
      },
      "countryFilter": {
        "type": "string",
        "description": "ISO 3166-1 alpha-2 country code to filter results (e.g., \"US\", \"CA\", \"GB\"). Optional."
      },
      "maxResults": {
        "type": "number",
        "description": "Maximum number of results to return (1-20). Default: 1",
        "minimum": 1,
        "maximum": 20
      }
    },
    "required": ["address"]
  }
}
```

### Request Example

```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "maps_search_address",
    "arguments": {
      "address": "1 Microsoft Way, Redmond, WA",
      "maxResults": 1
    }
  },
  "id": 1
}
```

### Response Example (Success)

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{\n  \"success\": true,\n  \"data\": {\n    \"coordinates\": {\n      \"latitude\": 47.641879,\n      \"longitude\": -122.1264715\n    },\n    \"formattedAddress\": \"1 Microsoft Way, Redmond, WA 98052, United States\",\n    \"confidence\": \"High\"\n  }\n}"
      }
    ],
    "_meta": {
      "version": "1.0.0",
      "build": {
        "identifier": "3732b6a51dbb22a7d9b6417c80cfc45fbcbdad3b",
        "identifierSource": "commit",
        "commit": "3732b6a51dbb22a7d9b6417c80cfc45fbcbdad3b"
      },
      "source": "jsonrpc-result"
    }
  }
}
```

### Response Example (Error)

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{\n  \"success\": false,\n  \"error\": {\n    \"code\": \"GEOCODE_NO_RESULTS\",\n    \"message\": \"Address not found: \\\"Nonexistent Street 99999\\\"\",\n    \"retryable\": false\n  }\n}"
      }
    ]
  }
}
```

### Error Handling

| Error Code | Description | Retryable | HTTP Status |
|------------|-------------|-----------|-------------|
| `GEOCODE_NO_RESULTS` | Address not found in Azure Maps database | No | 200 (success envelope) |
| `INVALID_ADDRESS` | Address string empty or malformed | No | 200 (success envelope) |
| `INVALID_INPUT` | Invalid `maxResults` or `countryFilter` | No | 200 (success envelope) |
| `AUTHENTICATION_FAILED` | API key invalid or expired | No | 401 |
| `RATE_LIMIT_EXCEEDED` | Too many requests | Yes | 429 |
| `SERVICE_UNAVAILABLE` | Azure Maps service temporarily down | Yes | 503 |

### Usage Notes

- **Best Results:** Provide full address including street number, city, state/province, and country
- **Country Filter:** Use `countryFilter` to improve accuracy for ambiguous addresses (e.g., "Paris, TX" vs. "Paris, France")
- **Max Results:** Keep `maxResults=1` unless you need to present multiple options to users
- **Confidence Scores:**
  - `High`: Exact match (street address level)
  - `Medium`: Partial match (neighborhood or postal code level)
  - `Low`: Approximate match (city or region level)
- **Token Efficiency:** Single-result geocoding typically consumes <2KB of response tokens

---

## 2. maps_batch_geocode

**Purpose:** Batch geocode multiple addresses in a single request (up to 100 addresses). More efficient than N sequential `maps_search_address` calls for multi-stop itineraries.

**Azure Maps API:** Search API v2026-01-01 (Sequential calls to `GET /search/address/json`)

**Note:** This tool implements client-side batching. True server-side batch API (`POST /search/address/batch`) is planned for V2.

### MCP Schema

```json
{
  "name": "maps_batch_geocode",
  "description": "Batch geocode multiple addresses in a single request (up to 100 addresses). Returns an array of results with coordinates, formatted addresses, and confidence scores. More efficient than N sequential geocode calls for multi-stop itineraries.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "addresses": {
        "type": "array",
        "description": "Array of address strings to geocode (1-100 addresses)",
        "items": {
          "type": "string"
        },
        "minItems": 1,
        "maxItems": 100
      }
    },
    "required": ["addresses"]
  }
}
```

### Request Example

```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "maps_batch_geocode",
    "arguments": {
      "addresses": [
        "Space Needle, Seattle, WA",
        "Pike Place Market, Seattle, WA",
        "Kerry Park, Seattle, WA"
      ]
    }
  },
  "id": 1
}
```

### Response Example

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{\n  \"success\": true,\n  \"data\": {\n    \"results\": [\n      {\n        \"address\": \"Space Needle, Seattle, WA\",\n        \"coordinates\": {\"latitude\": 47.6205, \"longitude\": -122.3493},\n        \"formattedAddress\": \"400 Broad St, Seattle, WA 98109, United States\",\n        \"confidence\": \"High\"\n      },\n      {\n        \"address\": \"Pike Place Market, Seattle, WA\",\n        \"coordinates\": {\"latitude\": 47.6097, \"longitude\": -122.3425},\n        \"formattedAddress\": \"85 Pike St, Seattle, WA 98101, United States\",\n        \"confidence\": \"High\"\n      },\n      {\n        \"address\": \"Kerry Park, Seattle, WA\",\n        \"coordinates\": {\"latitude\": 47.6295, \"longitude\": -122.3598},\n        \"formattedAddress\": \"211 W Highland Dr, Seattle, WA 98119, United States\",\n        \"confidence\": \"High\"\n      }\n    ],\n    \"totalCount\": 3,\n    \"successCount\": 3,\n    \"failureCount\": 0\n  }\n}"
      }
    ]
  }
}
```

### Response Format (Partial Failures)

If some addresses fail to geocode, they're returned with `null` coordinates and an `error` field:

```json
{
  "success": true,
  "data": {
    "results": [
      {
        "address": "Valid Address",
        "coordinates": {"latitude": 47.6205, "longitude": -122.3493},
        "formattedAddress": "...",
        "confidence": "High"
      },
      {
        "address": "Invalid Address XYZ",
        "coordinates": null,
        "formattedAddress": null,
        "confidence": null,
        "error": "Address not found"
      }
    ],
    "totalCount": 2,
    "successCount": 1,
    "failureCount": 1
  }
}
```

### Error Handling

| Error Code | Description | Retryable |
|------------|-------------|-----------|
| `INVALID_INPUT` | Empty addresses array or >100 addresses | No |
| `RATE_LIMIT_EXCEEDED` | Azure Maps rate limit exceeded during batch | Yes |
| `SERVICE_UNAVAILABLE` | Azure Maps service temporarily unavailable | Yes |

**Per-Item Errors:** Individual address failures are reported in the `error` field of each result item, not as top-level errors.

### Usage Notes

- **Efficiency:** Use for multi-stop itineraries (e.g., 5-stop road trip)
- **Partial Success:** Batch always returns `success: true` even if some addresses fail. Check `failureCount` and individual `error` fields
- **Rate Limiting:** Batch operations count as N individual API calls against your Azure Maps quota
- **Best Practice:** Pre-validate addresses if possible to avoid partial failures

---

## 3. maps_reverse_geocode

**Purpose:** Convert geographic coordinates to a human-readable address (reverse geocoding). Returns full address and structured address components.

**Azure Maps API:** Search API v2026-01-01 (`GET /search/address/reverse/json`)

### MCP Schema

```json
{
  "name": "maps_reverse_geocode",
  "description": "Convert geographic coordinates to a human-readable address (reverse geocoding). Returns full address and address components (street, city, postal code, country).",
  "inputSchema": {
    "type": "object",
    "properties": {
      "latitude": {
        "type": "number",
        "description": "Latitude coordinate (-90 to 90)",
        "minimum": -90,
        "maximum": 90
      },
      "longitude": {
        "type": "number",
        "description": "Longitude coordinate (-180 to 180)",
        "minimum": -180,
        "maximum": 180
      }
    },
    "required": ["latitude", "longitude"]
  }
}
```

### Request Example

```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "maps_reverse_geocode",
    "arguments": {
      "latitude": 47.6205,
      "longitude": -122.3493
    }
  },
  "id": 1
}
```

### Response Example

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{\n  \"success\": true,\n  \"data\": {\n    \"address\": \"400 Broad St, Seattle, WA 98109, United States\",\n    \"components\": {\n      \"streetNumber\": \"400\",\n      \"streetName\": \"Broad St\",\n      \"municipality\": \"Seattle\",\n      \"countrySubdivision\": \"WA\",\n      \"postalCode\": \"98109\",\n      \"country\": \"United States\",\n      \"countryCode\": \"US\"\n    }\n  }\n}"
      }
    ]
  }
}
```

### Error Handling

| Error Code | Description | Retryable |
|------------|-------------|-----------|
| `INVALID_COORDINATES` | Latitude/longitude out of valid range | No |
| `GEOCODE_NO_RESULTS` | No address found at coordinates (e.g., middle of ocean) | No |
| `RATE_LIMIT_EXCEEDED` | Too many requests | Yes |
| `SERVICE_UNAVAILABLE` | Azure Maps temporarily unavailable | Yes |

### Usage Notes

- **Ocean/Remote Areas:** Coordinates in oceans or extremely remote areas may return no results
- **Precision:** Results are most accurate at street-address level (within ~50 meters)
- **Components:** Use `components` object for structured data (e.g., extracting postal code for forms)
- **Address Components:** Not all components are guaranteed (e.g., ocean coordinates won't have `streetName`)

---

## 4. maps_search_nearby

**Purpose:** Search for Points of Interest (POIs) near a location by category. Returns POI name, category, coordinates, distance from search center, and optional address.

**Azure Maps API:** Search API v2026-01-01 (`GET /search/poi/json` or `GET /search/nearby/json`)

### MCP Schema

```json
{
  "name": "maps_search_nearby",
  "description": "Search for Points of Interest (POIs) near a location by category. Returns POI name, category, coordinates, distance from search center, and optional address. Use for finding hotels, restaurants, gas stations, attractions, etc.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "latitude": {
        "type": "number",
        "description": "Search center latitude (-90 to 90)",
        "minimum": -90,
        "maximum": 90
      },
      "longitude": {
        "type": "number",
        "description": "Search center longitude (-180 to 180)",
        "minimum": -180,
        "maximum": 180
      },
      "category": {
        "type": "string",
        "description": "POI category to search (e.g., \"hotel\", \"restaurant\", \"gas station\", \"airport\", \"museum\", \"hospital\"). Use general terms for broader results."
      },
      "radius": {
        "type": "number",
        "description": "Search radius in meters (1-50000). Default: 5000 (5 km)",
        "minimum": 1,
        "maximum": 50000
      },
      "maxResults": {
        "type": "number",
        "description": "Maximum number of POIs to return (1-100). Default: 10. Keep low to prevent token waste.",
        "minimum": 1,
        "maximum": 100
      }
    },
    "required": ["latitude", "longitude", "category"]
  }
}
```

### Request Example

```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "maps_search_nearby",
    "arguments": {
      "latitude": 47.6205,
      "longitude": -122.3493,
      "category": "restaurant",
      "radius": 1000,
      "maxResults": 5
    }
  },
  "id": 1
}
```

### Response Example

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{\n  \"success\": true,\n  \"data\": {\n    \"pois\": [\n      {\n        \"name\": \"SkyCity Restaurant\",\n        \"category\": \"Restaurant\",\n        \"coordinates\": {\"latitude\": 47.6205, \"longitude\": -122.3493},\n        \"distance\": 0,\n        \"address\": \"400 Broad St, Seattle, WA 98109\"\n      },\n      {\n        \"name\": \"Tilikum Place Cafe\",\n        \"category\": \"Restaurant\",\n        \"coordinates\": {\"latitude\": 47.6189, \"longitude\": -122.3517},\n        \"distance\": 245,\n        \"address\": \"407 Cedar St, Seattle, WA 98121\"\n      },\n      {\n        \"name\": \"Peso's Kitchen & Lounge\",\n        \"category\": \"Restaurant\",\n        \"coordinates\": {\"latitude\": 47.6168, \"longitude\": -122.3524},\n        \"distance\": 478,\n        \"address\": \"605 Queen Anne Ave N, Seattle, WA 98109\"\n      }\n    ],\n    \"totalCount\": 3\n  }\n}"
      }
    ]
  }
}
```

### Error Handling

| Error Code | Description | Retryable |
|------------|-------------|-----------|
| `POI_NO_RESULTS` | No POIs found for category in search area | No |
| `INVALID_CATEGORY` | Category string empty or invalid | No |
| `INVALID_COORDINATES` | Latitude/longitude out of range | No |
| `RATE_LIMIT_EXCEEDED` | Too many requests | Yes |
| `SERVICE_UNAVAILABLE` | Azure Maps temporarily unavailable | Yes |

### Usage Notes

- **Category Selection:** Use general terms for broad results (e.g., "restaurant", "hotel", "gas station")
- **Common Categories:** hotel, restaurant, cafe, gas station, parking, hospital, pharmacy, bank, atm, grocery store, museum, park, airport
- **Radius Guidelines:**
  - Urban areas: 1000-2000m (0.6-1.2 miles)
  - Suburban: 5000m (3 miles, default)
  - Rural: 10000-25000m (6-15 miles)
- **Max Results:** Keep `maxResults` low (5-10) to avoid token waste. POIs are returned sorted by distance.
- **Distance Units:** All distances in meters. Divide by 1609.34 for miles, or 1000 for kilometers.
- **Sparse Areas:** Rural/remote areas may produce `POI_NO_RESULTS` when no matches are found. Increase `radius` or try broader categories.

---

## 5. maps_calculate_route

**Purpose:** Calculate driving route with multiple waypoints. Returns distance, duration, arrival time, and optional turn-by-turn directions. Supports traffic-aware routing and vehicle type optimization.

**Azure Maps API:** Route API v2025-01-01 (`POST /route/directions/json`)

### MCP Schema

```json
{
  "name": "maps_calculate_route",
  "description": "Calculate driving route with multiple waypoints. Returns distance, duration, and arrival time. Use outputLevel parameter to control response detail: \"summary\" (distance/duration only), \"detailed\" (+ leg breakdowns), or \"full\" (+ turn-by-turn instructions and geometry).",
  "inputSchema": {
    "type": "object",
    "properties": {
      "waypoints": {
        "type": "array",
        "description": "Array of waypoint coordinates (minimum 2 for start/end). Format: [{latitude, longitude}, ...]",
        "items": {
          "type": "object",
          "properties": {
            "latitude": {"type": "number", "minimum": -90, "maximum": 90},
            "longitude": {"type": "number", "minimum": -180, "maximum": 180}
          },
          "required": ["latitude", "longitude"]
        },
        "minItems": 2
      },
      "vehicleType": {
        "type": "string",
        "description": "Vehicle type for routing calculations. Default: \"car\"",
        "enum": ["car", "truck", "taxi", "bus"]
      },
      "avoidOptions": {
        "type": "array",
        "description": "Route avoidance options (e.g., [\"tolls\", \"highways\"]). Optional.",
        "items": {
          "type": "string",
          "enum": ["tolls", "highways", "ferries"]
        }
      },
      "trafficEnabled": {
        "type": "boolean",
        "description": "Include real-time traffic data in route calculation. Default: true"
      },
      "outputLevel": {
        "type": "string",
        "description": "Response detail level: \"summary\" (distance/duration only), \"detailed\" (+ leg breakdowns), \"full\" (+ turn-by-turn + geometry). Default: \"summary\"",
        "enum": ["summary", "detailed", "full"]
      }
    },
    "required": ["waypoints"]
  }
}
```

### Request Example (Summary)

```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "maps_calculate_route",
    "arguments": {
      "waypoints": [
        {"latitude": 47.6205, "longitude": -122.3493},
        {"latitude": 47.6062, "longitude": -122.3321}
      ],
      "vehicleType": "car",
      "trafficEnabled": true,
      "outputLevel": "summary"
    }
  },
  "id": 1
}
```

### Response Example (Summary)

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{\n  \"success\": true,\n  \"data\": {\n    \"distanceMeters\": 3245,\n    \"durationSeconds\": 720,\n    \"arrivalTime\": \"2026-05-24T18:27:00Z\"\n  }\n}"
      }
    ]
  }
}
```

### Response Example (Detailed)

```json
{
  "success": true,
  "data": {
    "distanceMeters": 3245,
    "durationSeconds": 720,
    "arrivalTime": "2026-05-24T18:27:00Z",
    "legs": [
      {
        "distance": 3245,
        "duration": 720,
        "startPoint": {"latitude": 47.6205, "longitude": -122.3493},
        "endPoint": {"latitude": 47.6062, "longitude": -122.3321}
      }
    ]
  }
}
```

### Response Example (Full)

```json
{
  "success": true,
  "data": {
    "distanceMeters": 3245,
    "durationSeconds": 720,
    "arrivalTime": "2026-05-24T18:27:00Z",
    "legs": [...],
    "turnByTurnInstructions": [
      {
        "instruction": "Head south on Broad St",
        "distance": 245,
        "travelTime": 45,
        "point": {"latitude": 47.6205, "longitude": -122.3493}
      },
      {
        "instruction": "Turn right onto Denny Way",
        "distance": 890,
        "travelTime": 180,
        "point": {"latitude": 47.6182, "longitude": -122.3498}
      }
    ],
    "geometry": "encoded_polyline_string_or_geojson"
  }
}
```

### Error Handling

| Error Code | Description | Retryable |
|------------|-------------|-----------|
| `ROUTE_IMPOSSIBLE` | No route found between waypoints (e.g., islands, blocked roads) | No |
| `INVALID_WAYPOINTS` | <2 waypoints or coordinates out of range | No |
| `INVALID_INPUT` | Invalid vehicleType or avoidOptions | No |
| `RATE_LIMIT_EXCEEDED` | Too many requests | Yes |
| `SERVICE_UNAVAILABLE` | Azure Maps temporarily unavailable | Yes |

### Usage Notes

- **Output Levels:**
  - `summary`: Use for distance/time estimates (most token-efficient)
  - `detailed`: Use when you need leg breakdowns for multi-stop routes
  - `full`: Use when displaying routes on maps or providing navigation
- **Traffic:** `trafficEnabled=true` (default) provides real-time traffic-aware routing. Disable for predictive routing.
- **Vehicle Types:**
  - `car`: Standard passenger vehicle (default)
  - `truck`: Truck routing with height/weight restrictions
  - `taxi`: Optimized for urban taxi operations
  - `bus`: Public transit routing
- **Avoid Options:** Combine multiple options (e.g., `["tolls", "highways"]`)
- **Max Waypoints:** Supports up to 150 waypoints (most use cases need 2-10)
- **Token Consumption:**
  - `summary`: ~0.5KB
  - `detailed`: ~2-5KB
  - `full`: ~10-50KB (depends on route complexity)

---

## 6. maps_get_timezone

**Purpose:** Get timezone information for geographic coordinates. Returns timezone ID (IANA), UTC offset, and DST status. Essential for cross-timezone trip planning.

**Azure Maps API:** Timezone API v1.0 (`GET /timezone/byCoordinates/json`)

### MCP Schema

```json
{
  "name": "maps_get_timezone",
  "description": "Get timezone information for geographic coordinates. Returns timezone ID (e.g., \"America/Los_Angeles\"), UTC offset, and DST status. Essential for cross-timezone trip planning (e.g., Seattle→Denver, LA→Phoenix).",
  "inputSchema": {
    "type": "object",
    "properties": {
      "latitude": {
        "type": "number",
        "description": "Latitude coordinate (-90 to 90)",
        "minimum": -90,
        "maximum": 90
      },
      "longitude": {
        "type": "number",
        "description": "Longitude coordinate (-180 to 180)",
        "minimum": -180,
        "maximum": 180
      },
      "timestamp": {
        "type": "string",
        "description": "Optional timestamp (ISO 8601 or Unix timestamp) for historical timezone lookup. If omitted, uses current time."
      }
    },
    "required": ["latitude", "longitude"]
  }
}
```

### Request Example

```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "maps_get_timezone",
    "arguments": {
      "latitude": 47.6205,
      "longitude": -122.3493
    }
  },
  "id": 1
}
```

### Response Example

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{\n  \"success\": true,\n  \"data\": {\n    \"timezoneId\": \"America/Los_Angeles\",\n    \"utcOffset\": \"-08:00\",\n    \"dstActive\": false,\n    \"dstSavings\": \"+01:00\"\n  }\n}"
      }
    ]
  }
}
```

### Error Handling

| Error Code | Description | Retryable |
|------------|-------------|-----------|
| `INVALID_COORDINATES` | Latitude/longitude out of range | No |
| `INVALID_INPUT` | Invalid timestamp format | No |
| `RATE_LIMIT_EXCEEDED` | Too many requests | Yes |
| `SERVICE_UNAVAILABLE` | Azure Maps temporarily unavailable | Yes |

### Usage Notes

- **Timezone ID:** IANA timezone identifier (e.g., "America/Los_Angeles", "Europe/London", "Asia/Tokyo")
- **UTC Offset:** Current UTC offset in canonical `±HH:MM` format (e.g., "-08:00", "+05:30", "+00:00"). Positive and zero offsets always include `+`.
- **DST Status:**
  - `dstActive: true` - Currently in Daylight Saving Time
  - `dstActive: false` - Currently in Standard Time
  - `dstSavings` - DST offset when active (typically "+01:00")
- **Historical Lookups:** Use `timestamp` parameter to get timezone information for past/future dates (useful for trip planning)
- **Use Cases:**
  - Cross-timezone trip planning (e.g., Seattle→Denver flight times)
  - Local time conversions for international itineraries
  - DST transition awareness (e.g., Arizona doesn't observe DST)

---

## 7. maps_fit_viewport

**Purpose:** Compute viewport center and zoom from route geometry and/or explicit coordinates so agents can render static maps without client-side fit math. Includes server-side operating guidance for padding defaults and static pin label readability mitigation.

**Engine:** Server-side Web Mercator fit calculation (no external Azure call).

### MCP Schema

```json
{
  "name": "maps_fit_viewport",
  "description": "Compute map center and zoom from routeGeometry and/or coordinate sets. Defaults include 48px padding and guidance for static pin readability/collision mitigation.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "coordinates": {
        "type": "array",
        "description": "Optional explicit coordinates to include in fit",
        "items": {
          "type": "object",
          "properties": {
            "latitude": { "type": "number", "minimum": -90, "maximum": 90 },
            "longitude": { "type": "number", "minimum": -180, "maximum": 180 }
          },
          "required": ["latitude", "longitude"]
        },
        "minItems": 1
      },
      "routeGeometry": {
        "description": "Optional GeoJSON LineString object or JSON string (e.g., from maps_calculate_route outputLevel=full)",
        "oneOf": [
          { "type": "string" },
          {
            "type": "object",
            "properties": {
              "type": { "type": "string", "enum": ["LineString"] },
              "coordinates": {
                "type": "array",
                "items": {
                  "type": "array",
                  "items": { "type": "number" },
                  "minItems": 2,
                  "maxItems": 2
                },
                "minItems": 1
              }
            },
            "required": ["type", "coordinates"]
          }
        ]
      },
      "width": { "type": "number", "minimum": 1, "maximum": 2048, "default": 800 },
      "height": { "type": "number", "minimum": 1, "maximum": 2048, "default": 600 },
      "padding": { "type": "number", "minimum": 0, "maximum": 400, "default": 48 },
      "minZoom": { "type": "number", "minimum": 0, "maximum": 20, "default": 0 },
      "maxZoom": { "type": "number", "minimum": 0, "maximum": 20, "default": 20 },
      "singlePointZoom": { "type": "number", "minimum": 0, "maximum": 20, "default": 14 }
    }
  }
}
```

### Request Example

```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "maps_fit_viewport",
    "arguments": {
      "routeGeometry": "{\"type\":\"LineString\",\"coordinates\":[[-122.3493,47.6205],[-122.3321,47.6062]]}",
      "coordinates": [
        {"latitude": 47.6205, "longitude": -122.3493},
        {"latitude": 47.6062, "longitude": -122.3321}
      ],
      "width": 1024,
      "height": 768
    }
  },
  "id": 1
}
```

### Response Example

```json
{
  "success": true,
  "data": {
    "center": { "latitude": 47.61335, "longitude": -122.3407 },
    "zoom": 12,
    "bounds": {
      "south": 47.6062,
      "west": -122.3493,
      "north": 47.6205,
      "east": -122.3321,
      "crossesAntimeridian": false
    },
    "viewport": {
      "width": 1024,
      "height": 768,
      "padding": 48,
      "usableWidth": 928,
      "usableHeight": 672
    },
    "sourceSummary": {
      "pointCount": 4,
      "fromRouteGeometry": true,
      "fromCoordinates": true
    },
    "staticMapGuidance": {
      "recommendedPinLabelPreset": "highContrast",
      "recommendedPinStyle": {
        "labelSize": 12,
        "labelAnchor": "15 50",
        "pinScale": 1.1
      },
      "collisionMitigationTips": [
        "Use returned center/zoom directly in maps_render_static_map.",
        "Increase padding to 64+ when labels approach edges.",
        "For dense stops, keep labelSize around 11-12 and shorten labels.",
        "Split into multiple maps or use maps_generate_locked_html if overlap remains high."
      ]
    }
  }
}
```

### Error Handling

| Error Code | Description | Retryable |
|------------|-------------|-----------|
| `INVALID_INPUT` | Neither coordinates nor routeGeometry provided, invalid routeGeometry JSON, or invalid zoom bounds | No |

### Usage Notes

- **Default behavior:** `padding=48`, `width=800`, `height=600`, `singlePointZoom=14`.
- **Low client complexity:** Pass route output and stop coordinates; server computes fit and mitigation guidance.
- **Static map integration:** Use `data.center` and `data.zoom` directly with `maps_render_static_map`.
- **Readability defaults:** Start with `recommendedPinLabelPreset: "highContrast"` and `recommendedPinStyle.labelSize: 12`.
- **Collision/clipping mitigation:** Increase padding, shorten labels, reduce label count per map, or fall back to locked HTML map output.

---

## 8. maps_render_static_map

**Purpose:** Generate a static map image (PNG) with optional route overlay and POI markers. Optional pin style controls can improve label readability by using supported Azure Maps static pushpin modifiers. Returns base64-encoded image suitable for embedding in documents or displaying to users.

**Azure Maps API:** Render API v2024-04-01 (`GET /map/static/json`)

### MCP Schema

```json
{
  "name": "maps_render_static_map",
  "description": "Generate a static map image (PNG) with optional route overlay and POI markers. Optional pinStyle exposes supported Azure Maps static pin modifiers (label anchor/size/color, pin color/scale/opacity). Returns base64-encoded image suitable for embedding in documents or displaying to users. Useful for visualizing itineraries.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "center": {
        "type": "object",
        "description": "Map center coordinates",
        "properties": {
          "latitude": {"type": "number", "minimum": -90, "maximum": 90},
          "longitude": {"type": "number", "minimum": -180, "maximum": 180}
        },
        "required": ["latitude", "longitude"]
      },
      "zoom": {
        "type": "number",
        "description": "Zoom level (0-20). 0 = world view, 20 = street level. Default: 12",
        "minimum": 0,
        "maximum": 20
      },
      "width": {
        "type": "number",
        "description": "Image width in pixels (1-2048). Default: 800",
        "minimum": 1,
        "maximum": 2048
      },
      "height": {
        "type": "number",
        "description": "Image height in pixels (1-2048). Default: 600",
        "minimum": 1,
        "maximum": 2048
      },
      "routeGeometry": {
        "type": "string",
        "description": "Optional route geometry to overlay (encoded polyline or GeoJSON LineString from maps_calculate_route with outputLevel=\"full\")"
      },
      "routeColor": {
        "type": "string",
        "description": "Optional route stroke color as 6-digit hex (e.g., \"FF0000\" or \"#FF0000\"). Default when omitted: \"FF0000\".",
        "pattern": "^#?[0-9a-fA-F]{6}$"
      },
      "routeWidth": {
        "type": "number",
        "description": "Optional route stroke width in pixels. Default when omitted: 3.",
        "minimum": 1,
        "maximum": 20
      },
      "routeOpacity": {
        "type": "number",
        "description": "Optional route stroke opacity from 0 to 1 (0 = transparent, 1 = fully opaque). Default when omitted: 1.",
        "minimum": 0,
        "maximum": 1
      },
      "pins": {
        "type": "array",
        "description": "Optional array of coordinates for POI markers (e.g., waypoints, hotels) with optional label text",
        "items": {
          "type": "object",
          "properties": {
            "latitude": {"type": "number", "minimum": -90, "maximum": 90},
            "longitude": {"type": "number", "minimum": -180, "maximum": 180},
            "label": {"type": "string", "maxLength": 100}
          },
          "required": ["latitude", "longitude"]
        }
      },
      "pinStyle": {
        "type": "object",
        "description": "Optional map-level style modifiers for static pins and labels",
        "properties": {
          "labelAnchor": {
            "type": "string",
            "description": "Label anchor in \"x y\" format (e.g., \"15 50\")",
            "pattern": "^\\d+\\s+\\d+$"
          },
          "labelSize": {
            "type": "number",
            "description": "Label size (8-36)",
            "minimum": 8,
            "maximum": 36
          },
          "labelColor": {
            "type": "string",
            "description": "Label color as 6-digit hex (e.g., \"FFFFFF\" or \"#FFFFFF\")",
            "pattern": "^#?[0-9a-fA-F]{6}$"
          },
          "pinColor": {
            "type": "string",
            "description": "Pin color as 6-digit hex (e.g., \"003C62\" or \"#003C62\")",
            "pattern": "^#?[0-9a-fA-F]{6}$"
          },
          "pinScale": {
            "type": "number",
            "description": "Pin scale multiplier (0.5-4)",
            "minimum": 0.5,
            "maximum": 4
          },
          "pinOpacity": {
            "type": "number",
            "description": "Pin opacity (0-1)",
            "minimum": 0,
            "maximum": 1
          }
        }
      },
      "pinLabelPreset": {
        "type": "string",
        "description": "Map-level readability preset for pin labels. Default: \"default\". \"highContrast\" applies deterministic fallback when full static label contrast styling is unavailable.",
        "enum": ["default", "highContrast"]
      },
      "format": {
        "type": "string",
        "description": "Image format. Only \"png\" is supported. Requests using \"jpeg\" return INVALID_INPUT. Default: \"png\"",
        "enum": ["png"]
      }
    },
    "required": ["center"]
  }
}
```

### Request Example (Simple Map)

```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "maps_render_static_map",
    "arguments": {
      "center": {"latitude": 47.6205, "longitude": -122.3493},
      "zoom": 14,
      "width": 800,
      "height": 600,
      "format": "png"
    }
  },
  "id": 1
}
```

### Request Example (With Pins)

```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "maps_render_static_map",
    "arguments": {
      "center": {"latitude": 47.6205, "longitude": -122.3493},
      "zoom": 12,
      "width": 1024,
      "height": 768,
      "pins": [
        {"latitude": 47.6205, "longitude": -122.3493},
        {"latitude": 47.6062, "longitude": -122.3321},
        {"latitude": 47.6101, "longitude": -122.3421}
      ],
      "routeColor": "#2272B9",
      "routeWidth": 4,
      "routeOpacity": 0.85,
      "pinStyle": {
        "labelAnchor": "15 50",
        "labelSize": 12,
        "labelColor": "FFFFFF",
        "pinColor": "003C62",
        "pinScale": 1.1,
        "pinOpacity": 0.9
      },
      "format": "png"
    }
  },
  "id": 1
}
```

### Response Example

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{\n  \"success\": true,\n  \"data\": {\n    \"imageBase64\": \"iVBORw0KGgoAAAANSUhEUgAA...(truncated)\",\n    \"contentType\": \"image/png\",\n    \"sizeBytes\": 245678,\n    \"metadata\": {\n      \"requestedPinLabelPreset\": \"highContrast\",\n      \"effectivePinLabelPreset\": \"highContrast\",\n      \"fallbackApplied\": true,\n      \"fallbackStrategy\": \"normalize-whitespace-and-uppercase-label-text\",\n      \"labelNormalizationApplied\": true,\n      \"labelNormalizationCount\": 1,\n      \"labelNormalizationRules\": [\n        \"trim-whitespace\",\n        \"collapse-internal-whitespace\",\n        \"replace-pipe-with-slash\",\n        \"replace-single-quote-with-double-quote\"\n      ],\n      \"requestedPinStyle\": {\n        \"labelAnchor\": \"15 50\",\n        \"labelColor\": \"#ffffff\"\n      },\n      \"effectivePinStyle\": {\n        \"labelAnchor\": \"15 50\",\n        \"labelColor\": \"FFFFFF\"\n      },\n      \"warnings\": [\n        \"pinLabelPreset=\\\"highContrast\\\" uses deterministic fallback: label text is normalized and uppercased because Azure Maps static pins do not provide full label contrast styling controls.\",\n        \"One or more pin labels were normalized before URL encoding (trimmed, internal whitespace collapsed, pipes replaced with slashes, and single quotes replaced with double quotes) to keep Azure Maps pin token formatting deterministic.\",\n        \"pinStyle.labelColor was normalized to uppercase 6-digit hex without # prefix.\"\n      ]\n    }\n  }\n}"
      }
    ],
    "_meta": {
      "version": "1.0.0",
      "build": {
        "identifier": "sha256:97517d493e336d6414135be0c5f00d69e75597e5dcf6ab581f64210fc93c9f08",
        "identifierSource": "imageDigest",
        "imageDigest": "sha256:97517d493e336d6414135be0c5f00d69e75597e5dcf6ab581f64210fc93c9f08"
      },
      "source": "jsonrpc-result"
    }
  }
}
```

### Error Handling

| Error Code | Description | Retryable |
|------------|-------------|-----------|
| `INVALID_COORDINATES` | Center coordinates out of range | No |
| `INVALID_INPUT` | Invalid zoom, width, height, or unsupported format (e.g., `jpeg`) | No |
| `RATE_LIMIT_EXCEEDED` | Too many requests | Yes |
| `SERVICE_UNAVAILABLE` | Azure Maps temporarily unavailable | Yes |

### Usage Notes

- **Base64 Decoding:** Use standard base64 decoding to convert `imageBase64` to binary image data
- **Embedding in HTML:** `<img src="data:image/png;base64,{imageBase64}" />`
- **File Export:** Decode base64 and write to a `.png` file
- **Zoom Level Guidelines:**
  - 0-3: World/continent view
  - 4-7: Country/state view
  - 8-11: City view
  - 12-15: Neighborhood view (default: 12)
  - 16-20: Street level
- **Image Size:**
  - **Default:** 800x600 (good for web)
  - **Email:** 600x400 (smaller file size)
  - **Print:** 1200x900+ (higher resolution)
  - **Max:** 2048x2048
- **Format Selection:**
  - `png`: Supported output format (recommended for overlays and labels)
  - `jpeg`: Not supported by this tool contract; requests return `INVALID_INPUT`
- **Route Overlay:** Use `routeGeometry` from `maps_calculate_route` with `outputLevel="full"` to overlay routes
- **Route Style Controls:**
  - `routeColor`: optional 6-digit hex (`#RRGGBB` or `RRGGBB`), normalized for Azure Maps route path style token usage
  - `routeWidth`: optional line width in pixels (range 1-20)
  - `routeOpacity`: optional line opacity (range 0-1)
  - Omission preserves backward-compatible behavior: red route (`FF0000`), width `3`, opacity `1`
- **Viewport Fit First:** Use `maps_fit_viewport` before this tool to get server-computed center/zoom and default-safe padding guidance.
- **Pin Limits:** Tested up to 50 pins. Higher counts may impact performance.
- **Pin Label Preset:**
  - `default`: preserves existing pin label behavior
  - `highContrast`: deterministic fallback for readability (label text normalized and uppercased)
  - Full label contrast styling for static pin labels is not currently exposed by Azure Maps static rendering API
- **Pin Style Controls (`pinStyle`):**
  - `labelAnchor`: label anchor offset (`"x y"`, e.g., `"15 50"`)
  - `labelSize`: label size in the range 8-36
  - `labelColor`: label text color as 6-digit hex
  - `pinColor`: pin color as 6-digit hex
  - `pinScale`: pin scale multiplier (0.5-4)
  - `pinOpacity`: pin opacity (0-1)
  - Colors are normalized in metadata (`effectivePinStyle`) for deterministic output transparency.
- **Pin Label Normalization:** labels are normalized before URL encoding to maintain deterministic pin token parsing. Use `data.metadata.labelNormalizationApplied` and related fields for explicit transparency.
- **Fallback Transparency:** Check `data.metadata.warnings` and `data.metadata.fallbackApplied` for explicit fallback signaling.
- **Token Consumption:** Response size varies (typically 200-500KB base64-encoded, ~1500-4000 tokens)

---

## 9. maps_generate_locked_html

**Purpose:** Generate a locked, non-interactive HTML map document for large or complex routes with labeled markers. Use this when `maps_render_static_map` would be too constrained by static image overlay limits, especially for long routes with 100+ waypoints.

**Azure Maps Runtime:** Azure Maps Web SDK v2 loaded by the generated HTML at render time.

### MCP Schema

```json
{
  "name": "maps_generate_locked_html",
  "description": "Generate a self-contained, locked (non-interactive) HTML map file with route visualization and labeled markers. Preferred for large routes that may exceed maps_render_static_map URL limits.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "title": {
        "type": "string",
        "description": "Map title displayed in the info panel"
      },
      "routeCoordinates": {
        "type": "array",
        "description": "Ordered route waypoints in [latitude, longitude] format",
        "items": {
          "type": "array",
          "items": { "type": "number" },
          "minItems": 2,
          "maxItems": 2
        },
        "minItems": 2
      },
      "markers": {
        "type": "array",
        "description": "Labeled stops rendered on the map",
        "items": {
          "type": "object",
          "properties": {
            "latitude": { "type": "number", "minimum": -90, "maximum": 90 },
            "longitude": { "type": "number", "minimum": -180, "maximum": 180 },
            "label": {
              "type": "string",
              "description": "Required marker label shown in the map data and info context"
            }
          },
          "required": ["latitude", "longitude", "label"]
        }
      },
      "routeColor": {
        "type": "string",
        "description": "Hex color for route line. Default: \"#2272B9\"",
        "pattern": "^#[0-9A-Fa-f]{6}$"
      },
      "routeWidth": {
        "type": "number",
        "description": "Route line width in pixels. Default: 5",
        "minimum": 1,
        "maximum": 20
      },
      "markerColor": {
        "type": "string",
        "description": "Hex color for markers. Default: \"#FF5733\"",
        "pattern": "^#[0-9A-Fa-f]{6}$"
      },
      "infoPanelStats": {
        "type": "array",
        "description": "Optional stat lines shown in the top-right info panel",
        "items": { "type": "string" }
      },
      "apiKey": {
        "type": "string",
        "description": "Optional Azure Maps subscription key. If omitted, the server's configured AZURE_MAPS_API_KEY is embedded instead."
      }
    },
    "required": ["title", "routeCoordinates", "markers"]
  }
}
```

### Request Example

```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "maps_generate_locked_html",
    "arguments": {
      "title": "PNW Family Road Trip 2026",
      "routeCoordinates": [
        [47.6062, -122.3321],
        [45.5152, -122.6784],
        [37.7749, -122.4194]
      ],
      "markers": [
        {"latitude": 47.6062, "longitude": -122.3321, "label": "Seattle Start"},
        {"latitude": 45.5152, "longitude": -122.6784, "label": "Portland Stop"},
        {"latitude": 37.7749, "longitude": -122.4194, "label": "San Francisco End"}
      ],
      "infoPanelStats": ["3 stops", "Long-distance route"],
      "routeColor": "#2272B9",
      "routeWidth": 5,
      "markerColor": "#FF5733"
    }
  },
  "id": 1
}
```

### Response Example

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>PNW Family Road Trip 2026</title>\n  ..."
      }
    ]
  }
}
```

### Output Shape

- `result.content[0].type`: always `text`
- `result.content[0].text`: complete HTML document string beginning with `<!DOCTYPE html>`
- The HTML includes:
  - Azure Maps Web SDK CSS/JS references
  - a locked map (`interactive: false`)
  - a route polyline built from `routeCoordinates`
  - HTML markers built from `markers`
  - a compact info panel using `title` and `infoPanelStats`

### Validation Notes

- `title` must be non-empty.
- `routeCoordinates` must contain 2-1000 `[latitude, longitude]` pairs.
- `markers` must contain 1-500 entries, and each marker requires non-empty `label` text.
- `infoPanelStats` supports up to 10 lines.
- `routeColor` and `markerColor` must be 6-digit hex colors such as `#2272B9`.
- Invalid tool arguments are surfaced as JSON-RPC tool errors on the HTTP endpoint rather than a tool-level `success: false` payload.

### Usage Notes

- **When to use:** Prefer this tool for complex itineraries, large routes, or any case where `maps_render_static_map` may exceed static overlay URL limits.
- **Static-map interplay:** `maps_render_static_map` does not auto-fallback to this tool. If static rendering fails with `OVERLAY_TOO_LARGE`, call `maps_generate_locked_html` explicitly with the same route intent.
- **Locked output:** The generated map disables pan/zoom/rotate and is meant for stable viewing rather than exploration.
- **Client-side rendering:** The server returns HTML only. The browser still loads Azure Maps Web SDK assets and initial map tiles when the HTML is opened.
- **API key handling:** If `apiKey` is omitted, the server embeds its configured Azure Maps key into the returned document.
- **Marker rendering:** Labels are required in input, but rendered markers currently use a pin glyph; label text is preserved in the HTML data and info context rather than painted directly beside each marker.

---

## JSON-RPC Error Codes

Standard JSON-RPC 2.0 error codes used by the server:

| Code | Message | Description |
|------|---------|-------------|
| -32600 | Invalid Request | Malformed JSON-RPC request (missing `jsonrpc` field) |
| -32601 | Method not found | Unknown `method` value (not `tools/list` or `tools/call`) |
| -32602 | Invalid params | Invalid `params` object structure |
| -32603 | Internal error | Unexpected server error during request processing |
| -32000 | Server error | Azure Maps API error (see tool-specific error codes) |

**Note:** Tool-specific errors (e.g., `GEOCODE_NO_RESULTS`) are returned within the MCP success envelope, not as JSON-RPC errors.

---

## Response Envelope Format

All tools follow this standardized response format:

### Success Response

```json
{
  "success": true,
  "data": {
    // Tool-specific data structure
  }
}
```

### Error Response

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "retryable": true,  // or false
    "retryAfter": 60    // Optional: seconds to wait before retry
  }
}
```

### Error Properties

- **code:** Machine-readable error code (see tool-specific error tables)
- **message:** Human-readable error description
- **retryable:** `true` if the request can be retried (network/rate limit errors), `false` for permanent failures
- **retryAfter:** Optional field for rate limit errors, indicating seconds to wait before retry

---

## Rate Limiting

Azure Maps API rate limits vary by SKU:

| SKU | Queries Per Second (QPS) | Concurrent Requests |
|-----|--------------------------|---------------------|
| Gen2 (S0) | 50 | 50 |
| Gen2 (S1) | 500 | 500 |

**Retry Strategy:**
1. Check `retryable: true` in error response
2. Wait `retryAfter` seconds (if provided) or use exponential backoff
3. Retry with same request
4. Max 3 retries recommended

**Best Practices:**
- Implement client-side request queuing for burst protection
- Cache geocoding results to reduce API calls
- Use batch operations where available

---

## Authentication

**Current Implementation:** API Key (Shared Key) authentication

**Header:** API key is passed via `subscription-key` header to Azure Maps (handled internally by MCP server)

**Configuration:** Set `AZURE_MAPS_API_KEY` environment variable on Container App

**Future:** Managed Identity support planned for V1.1 (see ROADMAP.md)

---

## Health Check

**Endpoint:** `GET /healthz`

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2026-05-24T18:15:00Z",
  "service": "azmaps-mcp-server",
  "version": "1.0.0"
}
```

**Use Case:** Container Apps health probes, monitoring dashboards

---

## MCP Client Example

Example using `@modelcontextprotocol/sdk` (TypeScript/JavaScript):

```typescript
import { Client } from '@modelcontextprotocol/sdk/client/index.js';

const client = new Client({
  name: 'my-travel-agent',
  version: '1.0.0'
});

// Connect to MCP server
await client.connect({
  url: 'https://ca-azmaps-mcp-dev.graysand-f7f65db5.eastus.azurecontainerapps.io/message',
  transport: 'http'
});

// List available tools
const tools = await client.listTools();
console.log('Available tools:', tools);

// Call a tool
const geocodeResult = await client.callTool({
  name: 'maps_search_address',
  arguments: {
    address: '1 Microsoft Way, Redmond, WA'
  }
});

console.log('Geocode result:', geocodeResult);
```

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2026-05-24 | Initial release - 7 tools (geocoding, POI search, routing, timezone, static maps) |
| 1.0.1 | 2026-06-02 | Added `maps_generate_locked_html` and clarified client parsing for JSON tool payloads vs raw HTML payloads. |

---

## Support

**Issues:** Report issues to rpatchwork or squad leads  
**Documentation:** See README.md for setup instructions  
**Limitations:** See LIMITATIONS.md for known constraints  
**Roadmap:** See ROADMAP.md for planned features
