import { describe, expect, it, vi } from 'vitest';
import { handleReverseGeocode } from '../../src/tools/reverse-geocode.js';
import { ErrorCode } from '../../src/lib/errors.js';

describe('reverse-geocode tool: validation mapping', () => {
  it('maps out-of-range coordinates to INVALID_COORDINATES', async () => {
    const client = {
      reverseGeocode: vi.fn(),
    } as any;

    const result = await handleReverseGeocode(
      {
        latitude: 91,
        longitude: 0,
      },
      client
    );

    expect(client.reverseGeocode).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      success: false,
      error: {
        code: ErrorCode.INVALID_COORDINATES,
        retryable: false,
      },
    });
  });

  it('keeps non-coordinate validation errors as INVALID_INPUT', async () => {
    const client = {
      reverseGeocode: vi.fn(),
    } as any;

    const result = await handleReverseGeocode(
      {
        longitude: 0,
      },
      client
    );

    expect(client.reverseGeocode).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      success: false,
      error: {
        code: ErrorCode.INVALID_INPUT,
        retryable: false,
      },
    });
  });
});
