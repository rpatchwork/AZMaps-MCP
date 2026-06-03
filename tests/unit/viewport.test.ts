import { describe, expect, it } from 'vitest';
import { fitViewport } from '../../src/tools/viewport.js';
import { ViewportFitParamsSchema } from '../../src/lib/types.js';

describe('Viewport Tool: fitViewport', () => {
  it('should apply published defaults through ViewportFitParamsSchema', () => {
    const parsed = ViewportFitParamsSchema.parse({
      routeGeometry: JSON.stringify({
        type: 'LineString',
        coordinates: [
          [-122.3493, 47.6205],
          [-122.3321, 47.6062],
        ],
      }),
    });

    expect(parsed.width).toBe(800);
    expect(parsed.height).toBe(600);
    expect(parsed.padding).toBe(48);
    expect(parsed.minZoom).toBe(0);
    expect(parsed.maxZoom).toBe(20);
    expect(parsed.singlePointZoom).toBe(14);
  });

  it('should compute center/zoom for coordinate set with defaults', () => {
    const result = fitViewport({
      coordinates: [
        { latitude: 47.6062, longitude: -122.3321 },
        { latitude: 47.6205, longitude: -122.3493 },
      ],
      width: 800,
      height: 600,
      padding: 48,
      minZoom: 0,
      maxZoom: 20,
      singlePointZoom: 14,
    });

    expect(result.success).toBe(true);
    expect(result.data.center.latitude).toBeGreaterThan(47.60);
    expect(result.data.center.latitude).toBeLessThan(47.63);
    expect(result.data.zoom).toBeGreaterThanOrEqual(0);
    expect(result.data.zoom).toBeLessThanOrEqual(20);
    expect(result.data.sourceSummary.fromCoordinates).toBe(true);
  });

  it('should accept routeGeometry string and include route source summary', () => {
    const routeGeometry = JSON.stringify({
      type: 'LineString',
      coordinates: [
        [-122.3493, 47.6205],
        [-122.3421, 47.6101],
        [-122.3321, 47.6062],
      ],
    });

    const result = fitViewport({
      routeGeometry,
      width: 800,
      height: 600,
      padding: 48,
      minZoom: 0,
      maxZoom: 20,
      singlePointZoom: 14,
    });

    expect(result.success).toBe(true);
    expect(result.data.sourceSummary.fromRouteGeometry).toBe(true);
    expect(result.data.sourceSummary.pointCount).toBe(3);
    expect(result.data.staticMapGuidance.recommendedPinLabelPreset).toBe('highContrast');
    expect(result.data.staticMapGuidance.recommendedPinStyle.labelSize).toBe(12);
    expect(result.data.staticMapGuidance.collisionMitigationTips[0]).toContain(
      'maps_render_static_map'
    );
  });

  it('should detect antimeridian-crossing bounds', () => {
    const result = fitViewport({
      coordinates: [
        { latitude: 37.7749, longitude: 179.8 },
        { latitude: 37.7849, longitude: -179.7 },
      ],
      width: 800,
      height: 600,
      padding: 48,
      minZoom: 0,
      maxZoom: 20,
      singlePointZoom: 14,
    });

    expect(result.success).toBe(true);
    expect(result.data.bounds.crossesAntimeridian).toBe(true);
  });

  it('should use singlePointZoom for a single point', () => {
    const result = fitViewport({
      coordinates: [{ latitude: 47.6062, longitude: -122.3321 }],
      width: 800,
      height: 600,
      padding: 48,
      minZoom: 0,
      maxZoom: 20,
      singlePointZoom: 13,
    });

    expect(result.success).toBe(true);
    expect(result.data.zoom).toBe(13);
  });
});
