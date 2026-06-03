# Travel Planning Capability Backlog (Existing MCP Context)

Last updated: 2026-06-02

This backlog proposes additional Azure Maps capabilities to expose next for a Copilot travel-planning assistant.

Prioritization criteria:
- Travel-planning user value first
- MCP tool simplicity second
- Low prompt complexity for clients

Current exposed baseline (already shipped):
- `maps_search_address`
- `maps_batch_geocode`
- `maps_reverse_geocode`
- `maps_search_nearby`
- `maps_calculate_route`
- `maps_get_timezone`
- `maps_fit_viewport`
- `maps_render_static_map`
- `maps_generate_locked_html`

## Reprioritized Roadmap (2026-06-02)

### P1 (Highest) - Immediate Travel-Agent Leverage

1. Route Matrix (Travel Time/Distance for Multiple Stops)
- User value: Enables stop-order and itinerary scenario comparison before committing to a route.
- MCP simplicity: Single matrix request and deterministic pairwise result shape.
- Why now: Highest leverage planning primitive missing from current 9-tool surface.

2. POI/Fuzzy Text Search by Place Name
- User value: Lets agents resolve natural place terms (landmarks, stations, hotel names) before geocoding fallback.
- MCP simplicity: One text input with optional location bias.
- Why now: Reduces clarification turns and ambiguity in conversational planning.

3. Nearby Search Filters (Open-Now, Brand, Rating)
- User value: Better traveler decision quality with fewer follow-up searches.
- MCP simplicity: Extend existing nearby schema with optional filters.
- Why now: Most frequent user intent is "best nearby now," not just any match.

### P2 - Strong Value, Moderate Surface Growth

4. Waypoint Optimization (Stop Reordering)
- User value: Lower total travel time for multi-stop day plans.
- MCP simplicity: Return optimized order plus before/after summary.
- Why later: Depends on matrix-style travel-time primitives for best outcomes.

5. Corridor/Along-Route POI Search
- User value: Finds fuel/food/rest stops without manually searching each waypoint.
- MCP simplicity: Route geometry in, filtered POIs out.
- Why later: High utility once route-first workflows are standard.

6. Reachability/Isochrone Tool
- User value: Answers "what can I reach in X minutes" for lodging and activity planning.
- MCP simplicity: Origin + budget + mode.
- Why later: Valuable but introduces additional geometry/result complexity.

### P3 - Valuable, Higher Complexity or Niche

7. Transit-Focused Routing Profiles
- User value: Better planning for non-driving itineraries.
- MCP simplicity: Adds mode-specific complexity and edge-case behavior.
- Why later: Useful but broader behavior surface than current car-first flows.

8. EV Routing Constraints
- User value: Critical for EV road trips and charging confidence.
- MCP simplicity: Introduces battery, charger, and dwell-time semantics.
- Why later: High value for a subset of users; larger schema expansion.

9. Localized Route Instructions
- User value: Improves handoff quality for multilingual travelers.
- MCP simplicity: Mostly additive output controls.
- Why later: Important UX enhancement after core planning primitives expand.

## Keep / Not Needed Yet

- Keep current static map plus locked HTML dual-tool model.
- Keep viewport fitting server-side (`maps_fit_viewport`) and avoid duplicating fit math in clients.
- Do not add prompt-heavy workflow logic; prefer explicit tool contracts and predictable call patterns.
- Defer broad real-time event streaming until there is clear user demand beyond current synchronous planning flows.

## Suggested Delivery Order

1. Route matrix tool
2. POI/fuzzy text search tool
3. Nearby search filtering enhancements
4. Waypoint optimization
5. Corridor/along-route POI search
6. Reachability/isochrone
7. Transit profiles
8. EV routing constraints
9. Localized route instructions
