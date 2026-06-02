import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { AzureMapsClient } from '../lib/azure-maps-client.js';
import { POISearchParamsSchema } from '../lib/types.js';
import { AzureMapsError } from '../lib/errors.js';

// ============================================================================
// TOOL DEFINITION: maps_search_nearby
// ============================================================================

export const poiSearchTool: Tool = {
  name: 'maps_search_nearby',
  description:
    'Search nearby points of interest by category around a center point. Returns success/data with POI name, category, coordinates, distanceMeters, and optional address fields.',
  inputSchema: {
    type: 'object',
    properties: {
      latitude: {
        type: 'number',
        description: 'Search center latitude (-90 to 90)',
        minimum: -90,
        maximum: 90,
      },
      longitude: {
        type: 'number',
        description: 'Search center longitude (-180 to 180)',
        minimum: -180,
        maximum: 180,
      },
      category: {
        type: 'string',
        description:
          'POI category query (e.g., "hotel", "restaurant", "gas station", "airport", "museum", "hospital"). Prefer general terms for higher recall.',
      },
      radius: {
        type: 'number',
        description:
          'Search radius in meters (1-50000). Default: 5000 (5 km)',
        minimum: 1,
        maximum: 50000,
      },
      maxResults: {
        type: 'number',
        description:
          'Maximum number of POIs to return (1-100). Default: 10. Keep this low for token-efficient agent responses.',
        minimum: 1,
        maximum: 100,
      },
    },
    required: ['latitude', 'longitude', 'category'],
  },
};

// ============================================================================
// HANDLER: maps_search_nearby
// ============================================================================

export async function handlePOISearch(
  args: unknown,
  client: AzureMapsClient
): Promise<any> {
  try {
    const params = POISearchParamsSchema.parse(args);
    const result = await client.searchPOIs(params);
    return result;
  } catch (error) {
    if (error instanceof AzureMapsError) {
      return error.toErrorResponse();
    }
    throw error;
  }
}
