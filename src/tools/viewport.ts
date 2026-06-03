import { Tool } from '@modelcontextprotocol/sdk/types.js';
import {
  Coordinates,
  GeoJsonLineString,
  GeoJsonLineStringSchema,
  ViewportFitParams,
  ViewportFitParamsSchema,
} from '../lib/types.js';
import { AzureMapsError, ErrorCode } from '../lib/errors.js';

const WEB_MERCATOR_TILE_SIZE = 256;

export const viewportTool: Tool = {
  name: 'maps_fit_viewport',
  description:
    'Compute map center and zoom from routeGeometry (GeoJSON LineString) and/or explicit coordinate sets so clients do not need viewport math. Defaults are tuned for itinerary readability: padding=48px, recommended pinLabelPreset="highContrast", recommended labelSize=12, labelAnchor="15 50", pinScale=1.1. Use these values with maps_render_static_map. Output includes staticMapGuidance with collision/clipping mitigation tips for dense labeled pins.',
  inputSchema: {
    type: 'object',
    properties: {
      coordinates: {
        type: 'array',
        description:
          'Optional explicit coordinates to include in fit. Format: [{ latitude, longitude }, ...].',
        items: {
          type: 'object',
          properties: {
            latitude: { type: 'number', minimum: -90, maximum: 90 },
            longitude: { type: 'number', minimum: -180, maximum: 180 },
          },
          required: ['latitude', 'longitude'],
        },
        minItems: 1,
      },
      routeGeometry: {
        description:
          'Optional route geometry as a GeoJSON LineString object or JSON string from maps_calculate_route outputLevel="full".',
        oneOf: [
          { type: 'string' },
          {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['LineString'] },
              coordinates: {
                type: 'array',
                items: {
                  type: 'array',
                  items: { type: 'number' },
                  minItems: 2,
                  maxItems: 2,
                },
                minItems: 1,
              },
            },
            required: ['type', 'coordinates'],
          },
        ],
      },
      width: {
        type: 'number',
        description: 'Viewport width in pixels. Default: 800',
        minimum: 1,
        maximum: 2048,
      },
      height: {
        type: 'number',
        description: 'Viewport height in pixels. Default: 600',
        minimum: 1,
        maximum: 2048,
      },
      padding: {
        type: 'number',
        description:
          'Uniform viewport padding in pixels applied on all sides. Default: 48. For dense labeled pins or edge-heavy routes, prefer 64+ to reduce clipping risk.',
        minimum: 0,
        maximum: 400,
      },
      minZoom: {
        type: 'number',
        description: 'Minimum allowed zoom level. Default: 0',
        minimum: 0,
        maximum: 20,
      },
      maxZoom: {
        type: 'number',
        description: 'Maximum allowed zoom level. Default: 20',
        minimum: 0,
        maximum: 20,
      },
      singlePointZoom: {
        type: 'number',
        description:
          'Zoom level used when all points collapse to a single location. Default: 14',
        minimum: 0,
        maximum: 20,
      },
    },
    anyOf: [
      { required: ['coordinates'] },
      { required: ['routeGeometry'] },
    ],
    additionalProperties: false,
  },
};

interface LongitudeBounds {
  west: number;
  east: number;
  spanDegrees: number;
  crossesAntimeridian: boolean;
  centerLongitude: number;
}

function normalizeLongitudeTo360(longitude: number): number {
  const normalized = longitude % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

function normalizeLongitudeTo180(longitude: number): number {
  let normalized = ((longitude + 180) % 360 + 360) % 360 - 180;
  if (normalized === -180) {
    normalized = 180;
  }
  return normalized;
}

function extractRouteCoordinates(routeGeometry: string | GeoJsonLineString): Coordinates[] {
  let parsed: unknown = routeGeometry;

  if (typeof routeGeometry === 'string') {
    try {
      parsed = JSON.parse(routeGeometry);
    } catch {
      throw new AzureMapsError(
        ErrorCode.INVALID_INPUT,
        'routeGeometry must be valid JSON when provided as a string.',
        { retryable: false }
      );
    }
  }

  const lineString = GeoJsonLineStringSchema.parse(parsed);
  return lineString.coordinates.map(([longitude, latitude]) => ({ latitude, longitude }));
}

function computeLongitudeBounds(longitudes: number[]): LongitudeBounds {
  const directMin = Math.min(...longitudes);
  const directMax = Math.max(...longitudes);
  const directSpan = directMax - directMin;

  const shifted = longitudes.map((longitude) => normalizeLongitudeTo360(longitude));
  const shiftedMin = Math.min(...shifted);
  const shiftedMax = Math.max(...shifted);
  const shiftedSpan = shiftedMax - shiftedMin;

  if (shiftedSpan < directSpan) {
    const centerShifted = shiftedMin + shiftedSpan / 2;
    return {
      west: normalizeLongitudeTo180(shiftedMin),
      east: normalizeLongitudeTo180(shiftedMax),
      spanDegrees: shiftedSpan,
      crossesAntimeridian: true,
      centerLongitude: normalizeLongitudeTo180(centerShifted),
    };
  }

  const centerDirect = directMin + directSpan / 2;
  return {
    west: directMin,
    east: directMax,
    spanDegrees: directSpan,
    crossesAntimeridian: false,
    centerLongitude: centerDirect,
  };
}

function latitudeToMercatorY(latitude: number): number {
  const clamped = Math.min(89.9999, Math.max(-89.9999, latitude));
  const radians = (clamped * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + radians / 2));
}

function computeZoomLevel(
  points: Coordinates[],
  width: number,
  height: number,
  padding: number,
  minZoom: number,
  maxZoom: number,
  singlePointZoom: number,
  longitudeSpanDegrees: number,
  latitudeSpanDegrees: number
): number {
  const usableWidth = Math.max(1, width - padding * 2);
  const usableHeight = Math.max(1, height - padding * 2);

  if (points.length === 1 || (longitudeSpanDegrees === 0 && latitudeSpanDegrees === 0)) {
    return Math.min(maxZoom, Math.max(minZoom, singlePointZoom));
  }

  const longFraction = Math.max(longitudeSpanDegrees / 360, 1e-12);

  const north = Math.max(...points.map((point) => point.latitude));
  const south = Math.min(...points.map((point) => point.latitude));
  const mercatorSpan = Math.abs(latitudeToMercatorY(north) - latitudeToMercatorY(south));
  const latitudeFraction = Math.max(mercatorSpan / (2 * Math.PI), 1e-12);

  const zoomX = Math.log2(usableWidth / (WEB_MERCATOR_TILE_SIZE * longFraction));
  const zoomY = Math.log2(usableHeight / (WEB_MERCATOR_TILE_SIZE * latitudeFraction));

  const zoom = Math.floor(Math.min(zoomX, zoomY));
  return Math.min(maxZoom, Math.max(minZoom, zoom));
}

export function fitViewport(params: ViewportFitParams) {
  const fromRouteGeometry = params.routeGeometry !== undefined;
  const fromCoordinates = params.coordinates !== undefined && params.coordinates.length > 0;

  const routeCoordinates =
    params.routeGeometry !== undefined
      ? extractRouteCoordinates(params.routeGeometry)
      : [];

  const allPoints = [...routeCoordinates, ...(params.coordinates ?? [])];

  if (allPoints.length === 0) {
    throw new AzureMapsError(
      ErrorCode.INVALID_INPUT,
      'No coordinates available for viewport fitting. Provide coordinates and/or routeGeometry.',
      { retryable: false }
    );
  }

  const latitudes = allPoints.map((point) => point.latitude);
  const longitudes = allPoints.map((point) => point.longitude);

  const south = Math.min(...latitudes);
  const north = Math.max(...latitudes);
  const longitudeBounds = computeLongitudeBounds(longitudes);

  const center = {
    latitude: (south + north) / 2,
    longitude: longitudeBounds.centerLongitude,
  };

  const zoom = computeZoomLevel(
    allPoints,
    params.width,
    params.height,
    params.padding,
    params.minZoom,
    params.maxZoom,
    params.singlePointZoom,
    longitudeBounds.spanDegrees,
    north - south
  );

  return {
    success: true as const,
    data: {
      center,
      zoom,
      bounds: {
        south,
        west: longitudeBounds.west,
        north,
        east: longitudeBounds.east,
        crossesAntimeridian: longitudeBounds.crossesAntimeridian,
      },
      viewport: {
        width: params.width,
        height: params.height,
        padding: params.padding,
        usableWidth: Math.max(1, params.width - params.padding * 2),
        usableHeight: Math.max(1, params.height - params.padding * 2),
      },
      sourceSummary: {
        pointCount: allPoints.length,
        fromRouteGeometry,
        fromCoordinates,
      },
      staticMapGuidance: {
        recommendedPinLabelPreset: 'highContrast' as const,
        recommendedPinStyle: {
          labelSize: 12,
          labelAnchor: '15 50',
          pinScale: 1.1,
        },
        collisionMitigationTips: [
          'Start with zoom and center from this tool, then pass the values to maps_render_static_map.',
          'Use padding=48 (default) or 64+ when pins are near image edges to reduce clipping risk.',
          'For dense pins, keep labelSize around 11-12 and shorten labels (for example, numeric stop IDs).',
          'If labels overlap heavily, split the itinerary into multiple maps or switch to maps_generate_locked_html.',
        ],
      },
    },
  };
}

export async function handleFitViewport(args: unknown): Promise<any> {
  try {
    const params = ViewportFitParamsSchema.parse(args);
    return fitViewport(params);
  } catch (error) {
    if (error instanceof AzureMapsError) {
      return error.toErrorResponse();
    }
    throw error;
  }
}
