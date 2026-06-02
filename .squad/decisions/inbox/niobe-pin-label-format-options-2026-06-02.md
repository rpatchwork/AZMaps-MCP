# Niobe Decision: Static Pin Label Format Options (2026-06-02)

Requester: rpatchwork
Owner: Niobe (Geospatial Engineer)
Scope: maps_render_static_map pin label readability and safe formatting controls

## Problem

Static map labeled pins were previously functional but readability controls were limited to label normalization plus pinLabelPreset highContrast fallback.

## Research Findings

Based on Azure Maps Static Image API documentation and examples, current static rendering supports pushpin style modifiers in the pins token, including:

- la: label anchor offset
- ls: label size
- lc: label color
- co: pin color
- sc: pin scale
- al: pin opacity

These controls are feasible in current AZMaps-MCP implementation because renderStaticMap already builds and URL-encodes pins manually.

Not feasible as native static pin controls in this path:

- Label halo/stroke width
- Full font-family/font-weight typography controls
- Arbitrary background callout box styling

## Decision

Expose additive map-level pinStyle controls in maps_render_static_map:

- labelAnchor ("x y")
- labelSize (8-36)
- labelColor (6-digit hex, optional # prefix)
- pinColor (6-digit hex, optional # prefix)
- pinScale (0.5-4)
- pinOpacity (0-1)

Behavior:

- Backward compatible when pinStyle is omitted
- Existing pinLabelPreset behavior remains unchanged
- deterministic label normalization and highContrast fallback retained
- deterministic pinStyle normalization added (for example, #ffffff -> FFFFFF)
- metadata now includes requestedPinStyle and effectivePinStyle for transparency
- metadata warnings include style normalization notes when applied

## Rationale

This provides meaningful readability improvement using native static-map capabilities while avoiding risky or unsupported pseudo-controls.

## Validation Plan

- Unit tests: pins token encoding and metadata normalization for pinStyle
- Integration test: labeled pins with explicit pinStyle render successfully (when API key is available)
- Existing labeled pin and fallback tests remain to guard regressions

## Compatibility Assessment

- Additive schema change only
- Existing clients continue to work unchanged
- Existing defaults preserved

## Remaining Limitation

Full label halo/stroke/background typography styling remains unsupported by Azure Maps static rendering API in this flow. Use maps_generate_locked_html when richer visual styling is required.
