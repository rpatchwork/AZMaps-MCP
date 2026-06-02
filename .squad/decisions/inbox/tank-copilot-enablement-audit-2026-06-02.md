# Tank Copilot Enablement Audit - 2026-06-02

## Context
- Requested by: rpatchwork
- Scope: MCP tool descriptions and client-facing docs for AI-agent usability
- Files reviewed: `src/tools/*.ts`, `API-REFERENCE.md`, `README.md`, `CLAWPILOT-SETUP.md`, `azmaps-mcp-config.json`

## Audit Findings

### 1. Tool Inventory Drift Across Docs
- `CLAWPILOT-SETUP.md` stated 7 tools and test script validation for 7 tools.
- Runtime exposes 8 tools (`maps_generate_locked_html` included).
- Impact: agents and client setup docs under-advertise capability and can miss the locked-HTML fallback path.

### 2. Parameter Name Drift For Static Map
- `maps_render_static_map` contract uses `pins`, while config examples in `azmaps-mcp-config.json` used `markers`.
- Impact: tool calls fail or degrade due to schema mismatch.

### 3. Weak MCP Parsing Guidance
- MCP response shape was documented, but not explicit enough about parsing behavior by tool.
- Missing clear statement that most tools return JSON text while `maps_generate_locked_html` returns raw HTML text.
- Impact: generic agent parsers may incorrectly JSON-parse locked HTML output.

### 4. Overly Promotional / Ambiguous Tool Descriptions
- `maps_generate_locked_html` description used promotional wording and included a technically misleading claim implying no external API calls after initial load.
- Several tool descriptions lacked explicit contract-centric guidance (payload shape, determinism cues, partial-failure semantics).
- Impact: lower instruction quality for autonomous clients selecting and sequencing tools.

## Changes Implemented

### Runtime Tool Description Improvements (`src/tools/*.ts`)
- Improved MCP-contract clarity for:
  - `maps_search_address`
  - `maps_batch_geocode`
  - `maps_reverse_geocode`
  - `maps_search_nearby`
  - `maps_calculate_route`
  - `maps_get_timezone`
  - `maps_render_static_map`
  - `maps_generate_locked_html`
- Emphasis added on:
  - deterministic usage defaults (`maxResults=1`, output-level sizing)
  - partial-failure semantics (batch geocode)
  - static map argument naming (`pins`)
  - locked HTML output mode (`result.content[0].text` is HTML)

### Documentation / Config Alignment
- `README.md`
  - Updated tool badge from 7 to 8 primitives
  - Added explicit "MCP Client Usage Model" section
  - Clarified JSON-vs-HTML output handling
  - Updated project structure line from 7 to 8 tool implementations
- `CLAWPILOT-SETUP.md`
  - Updated all 7-tool references to 8
  - Added missing `maps_generate_locked_html` entry
  - Added client parsing rules for JSON vs HTML output
  - Added tool-selection guidance for static map vs locked HTML
- `azmaps-mcp-config.json`
  - Corrected static map example argument from `markers` to `pins`
  - Added missing `maps_generate_locked_html` capability entry and example
- `API-REFERENCE.md`
  - Added client parsing note for JSON vs raw HTML tool text payloads
  - Added version history row for 1.0.1 clarification/addition

## Validation
- Documentation and schema-language audit only; no deployment actions taken.
- No test execution required for these doc/description updates.

## Decision
- Approved: keep MCP-client guidance contract-first, deterministic, and explicit about output parsing differences.
- Follow-up recommendation: periodically auto-diff `tools/list` runtime output against docs/config to prevent future drift.
