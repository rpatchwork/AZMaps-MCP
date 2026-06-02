import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { AzureMapsClient } from '../lib/azure-maps-client.js';
import { ReverseGeocodeParamsSchema } from '../lib/types.js';
import {
  AzureMapsError,
  createInvalidCoordinatesError,
  createInvalidInputError,
} from '../lib/errors.js';

// ============================================================================
// TOOL DEFINITION: maps_reverse_geocode
// ============================================================================

export const reverseGeocodeTool: Tool = {
  name: 'maps_reverse_geocode',
  description:
    'Reverse geocode coordinates to a human-readable address. Returns success/data with formattedAddress and structured components. Out-of-range coordinates return a non-retryable INVALID_COORDINATES error payload.',
  inputSchema: {
    type: 'object',
    properties: {
      latitude: {
        type: 'number',
        description: 'Latitude coordinate (-90 to 90)',
        minimum: -90,
        maximum: 90,
      },
      longitude: {
        type: 'number',
        description: 'Longitude coordinate (-180 to 180)',
        minimum: -180,
        maximum: 180,
      },
    },
    required: ['latitude', 'longitude'],
  },
};

// ============================================================================
// HANDLER: maps_reverse_geocode
// ============================================================================

export async function handleReverseGeocode(
  args: unknown,
  client: AzureMapsClient
): Promise<any> {
  try {
    const parsed = ReverseGeocodeParamsSchema.safeParse(args);
    if (!parsed.success) {
      const hasOutOfRangeCoordinateIssue = parsed.error.issues.some(
        (issue) =>
          (issue.code === 'too_small' || issue.code === 'too_big') &&
          (issue.path[0] === 'latitude' || issue.path[0] === 'longitude')
      );

      if (hasOutOfRangeCoordinateIssue) {
        const input =
          typeof args === 'object' && args !== null
            ? (args as { latitude?: unknown; longitude?: unknown })
            : undefined;

        const latitude =
          typeof input?.latitude === 'number' ? input.latitude : undefined;
        const longitude =
          typeof input?.longitude === 'number' ? input.longitude : undefined;

        return createInvalidCoordinatesError(latitude, longitude).toErrorResponse();
      }

      return createInvalidInputError(
        'Invalid parameters for maps_reverse_geocode.'
      ).toErrorResponse();
    }

    const params = parsed.data;
    const result = await client.reverseGeocode(params);
    return result;
  } catch (error) {
    if (error instanceof AzureMapsError) {
      return error.toErrorResponse();
    }
    throw error;
  }
}
