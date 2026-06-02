import { describe, expect, it, beforeAll } from 'vitest';
import { AzureMapsClient } from '../../src/lib/azure-maps-client.js';
import { ErrorCode } from '../../src/lib/errors.js';

const API_KEY = process.env.AZURE_MAPS_API_KEY;
const SKIP_INTEGRATION = !API_KEY;

describe.skipIf(SKIP_INTEGRATION)('Integration: Reverse Geocoding', () => {
  let client: AzureMapsClient;

  const expectSuccessOrNoResults = async (
    latitude: number,
    longitude: number
  ) => {
    const outcome = await client
      .reverseGeocode({ latitude, longitude })
      .then((result) => ({ kind: 'success' as const, result }))
      .catch((error) => ({ kind: 'error' as const, error }));

    if (outcome.kind === 'success') {
      expect(outcome.result.success).toBe(true);
      expect(outcome.result.data).toBeTruthy();
      expect(outcome.result.data.components).toBeTypeOf('object');

      if (outcome.result.data.address !== undefined) {
        expect(outcome.result.data.address).toBeTruthy();
      }
    } else {
      expect(outcome.error).toMatchObject({
        code: ErrorCode.GEOCODE_NO_RESULTS,
        retryable: false,
      });
    }
  };

  beforeAll(() => {
    if (!API_KEY) {
      console.warn(
        '⚠️  Skipping integration tests: AZURE_MAPS_API_KEY not set'
      );
      return;
    }

    client = new AzureMapsClient({
      endpoint: 'https://atlas.microsoft.com',
      apiKey: API_KEY,
    });
  });

  describe('Happy Path: Known Locations', () => {
    it('should reverse geocode Seattle coordinates', async () => {
      const result = await client.reverseGeocode({
        latitude: 47.6062,
        longitude: -122.3321,
      });

      expect(result.success).toBe(true);
      expect(result.data.address).toContain('Seattle');
      expect(result.data.components.municipality).toBe('Seattle');
      expect(result.data.components.countrySubdivision).toBe('WA');
      expect(result.data.components.countryCode).toBe('US');
      expect(result.data.components.country).toBeTruthy();
    });

    it('should reverse geocode Paris coordinates', async () => {
      const result = await client.reverseGeocode({
        latitude: 48.8566,
        longitude: 2.3522,
      });

      expect(result.success).toBe(true);
      expect(result.data.address).toContain('Paris');
      expect(result.data.components.countryCode).toBe('FR');
      expect(result.data.components.country).toBeTruthy();
    });

    it('should reverse geocode Tokyo coordinates', async () => {
      const result = await client.reverseGeocode({
        latitude: 35.6762,
        longitude: 139.6503,
      });

      expect(result.success).toBe(true);
      expect(result.data.address).toBeTruthy();
      expect(result.data.components.countryCode).toBe('JP');
      expect(result.data.components.country).toBeTruthy();
    });
  });

  describe('Edge Cases: Polar Coordinates', () => {
    it('should handle North Pole coordinates (90, 0)', async () => {
      await expectSuccessOrNoResults(90, 0);
    });

    it('should handle South Pole coordinates (-90, 0)', async () => {
      await expectSuccessOrNoResults(-90, 0);
    });
  });

  describe('Edge Cases: Date Line', () => {
    it('should handle coordinates on date line (0, 180)', async () => {
      await expectSuccessOrNoResults(0, 180);
    });

    it('should handle coordinates on date line (0, -180)', async () => {
      await expectSuccessOrNoResults(0, -180);
    });
  });

  describe('Edge Cases: Ocean Coordinates', () => {
    it('should handle Pacific Ocean coordinates (0, -170)', async () => {
      await expectSuccessOrNoResults(0, -170);
    });
  });

  describe('Validation: Invalid Coordinates', () => {
    it('should reject latitude > 90', async () => {
      await expect(
        client.reverseGeocode({
          latitude: 91,
          longitude: 0,
        })
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_COORDINATES,
        retryable: false,
      });
    });

    it('should reject latitude < -90', async () => {
      await expect(
        client.reverseGeocode({
          latitude: -91,
          longitude: 0,
        })
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_COORDINATES,
        retryable: false,
      });
    });

    it('should reject longitude > 180', async () => {
      await expect(
        client.reverseGeocode({
          latitude: 0,
          longitude: 181,
        })
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_COORDINATES,
        retryable: false,
      });
    });

    it('should reject longitude < -180', async () => {
      await expect(
        client.reverseGeocode({
          latitude: 0,
          longitude: -181,
        })
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_COORDINATES,
        retryable: false,
      });
    });
  });
});
