# Trinity Decision Note: Version Metadata + Pin Format Implementation (2026-06-01)

- Date: 2026-06-01
- Author: Trinity (Backend Dev)
- Requested by: rpatchwork
- Scope: Add client-visible production version metadata in normal JSON-RPC usage, complete static-pin formatting/readability contract closure, preserve JSON-RPC compatibility.

## Decision Summary

Implemented additive JSON-RPC response metadata at `result._meta` for successful `initialize`, `tools/list`, and `tools/call` responses, so chat clients can read production version/build identifiers during normal usage (not only from `/healthz`).

Completed static-map pin formatting/readability closure by hardening deterministic label normalization for token-safe pin URL encoding, while exposing explicit normalization/fallback signaling in static-map response metadata.

## Implementation Notes

1. JSON-RPC metadata contract (backward-compatible)
- Added `_meta` to successful `result` envelopes with:
  - `version`
  - `build.identifier`
  - `build.identifierSource` (`imageDigest | commit | unknown`)
  - optional `build.commit`, `build.imageDigest`
  - `source: "jsonrpc-result"`
- Existing `result.content` payload shape remains unchanged.

2. Static pin formatting contract closure
- Added deterministic pre-encoding label normalization:
  - trim leading/trailing whitespace
  - collapse internal whitespace
  - replace `|` with `/`
  - replace `'` with `"`
- Added metadata transparency fields:
  - `labelNormalizationApplied`
  - `labelNormalizationCount`
  - `labelNormalizationRules`
  - warnings when normalization occurs
- Preserved existing `pinLabelPreset` behavior and `highContrast` fallback metadata.

3. Compatibility and risk
- JSON-RPC compatibility preserved via additive fields only.
- Tool payload text remains stringified in the existing `result.content[0].text` channel.
- No deployment performed.

## Verification Coverage

- Unit tests updated for:
  - JSON-RPC metadata helper behavior
  - static-map label normalization URL behavior + metadata signaling
  - type schema validation for new metadata fields
- Integration tests updated for static-map highContrast + routeGeometry + mixed-pin metadata assertions.

## Blockers

- None encountered during implementation.
