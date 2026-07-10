import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { AzureMapsClient } from '../lib/azure-maps-client.js';
import { StaticMapParamsSchema } from '../lib/types.js';
import { AzureMapsError, ErrorCode } from '../lib/errors.js';

// ============================================================================
// TOOL DEFINITION: maps_render_static_map
// ============================================================================

export const staticMapTool: Tool = {
  name: 'maps_render_static_map',
  description:
    'Generate a static map image (PNG) with optional route overlays and optional labeled POI markers. Labels are URL-safe normalized before request encoding (trim, whitespace collapse, pipe replacement, single-quote replacement). Optional pinStyle exposes supported Azure Maps static pin modifiers (label anchor/size/color, pin color/scale/opacity). Use pinLabelPreset="highContrast" for deterministic readability fallback. For route- or itinerary-heavy maps, pair with maps_fit_viewport and use its guidance to tune zoom/center/padding before rendering. Returns base64-encoded image data and metadata that signals applied fallback/normalization behaviors.',
  inputSchema: {
    type: 'object',
    properties: {
      center: {
        type: 'object',
        description: 'Map center coordinates',
        properties: {
          latitude: { type: 'number', minimum: -90, maximum: 90 },
          longitude: { type: 'number', minimum: -180, maximum: 180 },
        },
        required: ['latitude', 'longitude'],
      },
      zoom: {
        type: 'number',
        description:
          'Zoom level (0-20). 0 = world view, 20 = street level. Default: 12',
        minimum: 0,
        maximum: 20,
      },
      width: {
        type: 'number',
        description: 'Image width in pixels (1-2048). Default: 800',
        minimum: 1,
        maximum: 2048,
      },
      height: {
        type: 'number',
        description: 'Image height in pixels (1-2048). Default: 600',
        minimum: 1,
        maximum: 2048,
      },
      routeGeometry: {
        type: 'string',
        description:
          'Optional route geometry to overlay (encoded polyline or GeoJSON LineString from maps_calculate_route with outputLevel="full")',
      },
      routeColor: {
        type: 'string',
        description:
          'Optional route line color as 6-digit hex (for example "FF0000" or "#FF0000"). Default: "FF0000".',
        pattern: '^#?[0-9a-fA-F]{6}$',
      },
      routeWidth: {
        type: 'number',
        description: 'Optional route line width in pixels (1-20). Default: 3.',
        minimum: 1,
        maximum: 20,
      },
      routeOpacity: {
        type: 'number',
        description: 'Optional route line opacity (0-1). Omitted by default.',
        minimum: 0,
        maximum: 1,
      },
      pins: {
        type: 'array',
        description:
          'Array of map pins. Optional label text is supported per pin. Labels may be normalized for deterministic token formatting; check response metadata for applied normalization details. If labels collide at target zoom, reduce label density, abbreviate labels, increase viewport padding, or split output into multiple maps.',
        items: {
          type: 'object',
          properties: {
            latitude: { type: 'number', minimum: -90, maximum: 90 },
            longitude: { type: 'number', minimum: -180, maximum: 180 },
            label: {
              type: 'string',
              description:
                'Optional pin label (max 100 chars). Labels are normalized before encoding and reflected in response metadata to keep output deterministic.',
            },
          },
          required: ['latitude', 'longitude'],
        },
      },
      pinStyle: {
        type: 'object',
        description:
          'Optional map-level pin styling modifiers passed to Azure Maps static pins syntax. These controls are additive and do not change existing defaults when omitted. Typical readability baseline for dense labeled pins: labelAnchor="15 50", labelSize=11-12, pinScale=1.1.',
        properties: {
          labelAnchor: {
            type: 'string',
            description:
              'Label anchor offset in "x y" format (for example "15 50").',
            pattern: '^\\d+\\s+\\d+$',
          },
          labelSize: {
            type: 'number',
            description: 'Label size (8-36).',
            minimum: 8,
            maximum: 36,
          },
          labelColor: {
            type: 'string',
            description:
              'Label text color as 6-digit hex (for example "FFFFFF" or "#FFFFFF").',
            pattern: '^#?[0-9a-fA-F]{6}$',
          },
          pinColor: {
            type: 'string',
            description:
              'Pushpin color as 6-digit hex (for example "002D62" or "#002D62").',
            pattern: '^#?[0-9a-fA-F]{6}$',
          },
          pinScale: {
            type: 'number',
            description: 'Pin scale multiplier (0.5-4).',
            minimum: 0.5,
            maximum: 4,
          },
          pinOpacity: {
            type: 'number',
            description: 'Pin opacity (0-1).',
            minimum: 0,
            maximum: 1,
          },
        },
      },
      pinLabelPreset: {
        type: 'string',
        description:
          'Map-level readability preset for pin labels. "default" preserves existing behavior. "highContrast" enables deterministic readability fallback when native static-map contrast styling is unavailable. Default: "default".',
        enum: ['default', 'highContrast'],
      },
      format: {
        type: 'string',
        description:
          'Image format. Only "png" is supported. Requests using "jpeg" return INVALID_INPUT. Default: "png"',
        enum: ['png'],
      },
    },
    required: ['center'],
  },
};

// ============================================================================
// HANDLER: maps_render_static_map
// ============================================================================

export async function handleRenderStaticMap(
  args: unknown,
  client: AzureMapsClient
): Promise<any> {
  try {
    const parsed = StaticMapParamsSchema.safeParse(args);
    if (!parsed.success) {
      const requestedFormat =
        typeof args === 'object' && args !== null && 'format' in args
          ? (args as { format?: unknown }).format
          : undefined;

      if (requestedFormat === 'jpeg') {
        return new AzureMapsError(
          ErrorCode.INVALID_INPUT,
          'Static map format "jpeg" is not supported. Use format="png".',
          {
            retryable: false,
            details: {
              parameter: 'format',
              value: 'jpeg',
              supportedValues: ['png'],
            },
          }
        ).toErrorResponse();
      }

      return new AzureMapsError(
        ErrorCode.INVALID_INPUT,
        'Invalid parameters for maps_render_static_map.',
        {
          retryable: false,
          details: {
            issues: parsed.error.issues,
          },
        }
      ).toErrorResponse();
    }

    const params = parsed.data;
    const result = await client.renderStaticMap(params);
    return result;
  } catch (error) {
    if (error instanceof AzureMapsError) {
      return error.toErrorResponse();
    }
    throw error;
  }
}
