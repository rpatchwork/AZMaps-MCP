# Static Route Style Controls Backlog

Last updated: 2026-07-10
Owner: Morpheus (Lead)
Status model: Todo | In Progress | Done

## Confirmed Gap
Azure Maps static image supports route line style controls, and this backlog tracked MCP contract exposure for:
- `routeColor`
- `routeWidth`
- `routeOpacity`

Current state (repo evidence): exposure is implemented in code, tests, and docs listed below.

## Backward Compatibility and Default Behavior (Must Hold)
- Existing `maps_render_static_map` requests without route style inputs must behave exactly as today.
- New fields are additive and optional only; no required-field changes.
- Defaults must preserve current rendering appearance for existing consumers.
- Invalid style inputs must return existing structured validation errors and must not alter current successful-call behavior.
- Tool contract must remain deterministic in `tools/list` and `tools/call` outputs.

## Specialist Lanes

### Lane: Lead / Design

#### Epic LD-1: Contract and rollout approval
Status: Done

Task LD-1.1: Define additive input schema contract for route style controls
- Status: Done
- Acceptance Criteria:
  - `maps_render_static_map` input schema includes optional `routeColor`, `routeWidth`, `routeOpacity`.
  - Contract documents allowed ranges/formats and normalization expectations.
  - Backward-compatibility defaults are explicitly documented.

Task LD-1.2: Define release gate checklist updates for style controls
- Status: Done
- Acceptance Criteria:
  - Gate checklist includes discovery check (`tools/list`) and runtime call check (`tools/call`) for new fields.
  - Evidence capture path for gate outputs is specified.

### Lane: Backend Implementation

#### Epic BE-1: Additive static-map route style implementation
Status: Done

Task BE-1.1: Extend schema/types for route style inputs
- Status: Done
- Acceptance Criteria:
  - Validation accepts only supported color/width/opacity formats.
  - Optional fields omitted -> existing default route appearance.
  - No regressions in existing static-map argument handling.

Task BE-1.2: Apply route style values to Azure Maps static path rendering
- Status: Done
- Acceptance Criteria:
  - When provided, `routeColor`, `routeWidth`, `routeOpacity` are reflected in generated static-map path parameters.
  - When omitted, generated path parameters remain functionally equivalent to current behavior.
  - Structured warnings/normalization metadata is emitted if clamping/normalization occurs.

Task BE-1.3: Preserve deterministic metadata and error envelope behavior
- Status: Done
- Acceptance Criteria:
  - Existing `_meta` payload shape remains additive-compatible.
  - Validation failures use existing error envelope conventions.

### Lane: Testing

#### Epic QA-1: Contract, regression, and parity validation
Status: Done

Task QA-1.1: Unit tests for route style validation and normalization
- Status: Done
- Acceptance Criteria:
  - Valid and invalid values covered for all 3 fields.
  - Default-path behavior covered when fields are absent.
  - Regression assertions confirm legacy calls still pass unchanged.

Task QA-1.2: Integration tests for static-map rendering contract
- Status: Done
- Acceptance Criteria:
  - `maps_render_static_map` succeeds with explicit style arguments.
  - `maps_render_static_map` succeeds with legacy payload (no style args).
  - Response metadata and content fields remain contract-compatible.

Task QA-1.3: Required test execution evidence (auditable)
- Status: Done
- Acceptance Criteria:
  - Test commands and exit codes are captured in a release/gate evidence artifact.
  - Includes at minimum required unit + integration suites touching static-map schema/client/tool layers.

### Lane: Docs

#### Epic DOC-1: Tooling and behavior documentation updates
Status: Done

Task DOC-1.1: Update API reference for route style controls
- Status: Done
- Acceptance Criteria:
  - `maps_render_static_map` docs list `routeColor`, `routeWidth`, `routeOpacity` with defaults and constraints.
  - At least one example shows explicit styling, and one example shows omitted style fields.

Task DOC-1.2: Update limitations/usage guidance
- Status: Done
- Acceptance Criteria:
  - Clarifies supported styling scope and any Azure Maps renderer limits.
  - Reiterates backward-compatible defaults for clients that do not adopt new fields.

Task DOC-1.3: Documentation validation task (auditable)
- Status: Done
- Acceptance Criteria:
  - Documentation diff references all changed contracts.
  - Gate checklist confirms docs and runtime schema are aligned before close.

## Auditable Completion Checklist
- [x] `tools/list` contract surface is represented in schema/docs as optional `routeColor`, `routeWidth`, `routeOpacity` under `maps_render_static_map`.
- [x] Legacy static-map calls without route style fields still pass and preserve prior output behavior.
- [x] Styled static-map call passes and returns non-empty PNG payload.
- [x] Required unit/integration test commands executed with recorded pass/fail evidence.
- [x] API and limitations docs updated and aligned with runtime schema.
- [x] Decision and evidence artifacts linked in squad reporting before marking Done.

## Evidence Snapshot (2026-07-10)

### Backend implementation evidence
- `src/lib/azure-maps-client.ts` applies `routeColor`, `routeWidth`, `routeOpacity` and maps them into static path style modifiers.

### Test evidence
- Unit tests include explicit validation and behavior coverage:
  - `tests/unit/types.test.ts`
  - `tests/unit/azure-maps-client.test.ts`
- Integration tests include static map success assertions with PNG payload and route overlay scenarios:
  - `tests/integration/static-map.test.ts`
- Fresh execution in this workspace/session:
  - `npm run test -- tests/unit/types.test.ts tests/unit/azure-maps-client.test.ts` -> exit 0, 2 files passed, 107 tests passed
  - `npm run test -- tests/integration/static-map.test.ts` -> exit 0, 1 file passed, 20 tests passed

### Documentation evidence
- API reference documents the route style contract and examples:
  - `API-REFERENCE.md`
- README documents route style defaults and backward-compatible omission behavior:
  - `README.md`

### Documentation closeout
- `LIMITATIONS.md` now includes route-style-specific guidance aligned with API docs/README.
