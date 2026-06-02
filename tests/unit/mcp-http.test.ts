import { describe, expect, it } from 'vitest';
import {
  createServiceResponseMetadataFromEnv,
  withResponseMetadata,
} from '../../src/lib/mcp-http.js';

describe('MCP HTTP: Response Metadata', () => {
  it('should add _meta to result payload without changing existing keys', () => {
    const metadata = {
      version: '1.0.0',
      build: {
        identifier: '3732b6a51dbb22a7d9b6417c80cfc45fbcbdad3b',
        identifierSource: 'commit' as const,
        commit: '3732b6a51dbb22a7d9b6417c80cfc45fbcbdad3b',
      },
      source: 'jsonrpc-result' as const,
    };

    const result = withResponseMetadata(
      {
        content: [
          {
            type: 'text',
            text: '{"success":true}',
          },
        ],
      },
      metadata
    );

    expect(result.content).toHaveLength(1);
    expect(result._meta.version).toBe('1.0.0');
    expect(result._meta.build.identifierSource).toBe('commit');
    expect(result._meta.build.identifier).toBe(
      '3732b6a51dbb22a7d9b6417c80cfc45fbcbdad3b'
    );
  });

  it('should resolve image digest from container image reference env', () => {
    const metadata = createServiceResponseMetadataFromEnv(
      {
        AZURE_CONTAINER_APP_IMAGE:
          'azmapsmcp.azurecr.io/azmaps-mcp@sha256:97517d493e336d6414135be0c5f00d69e75597e5dcf6ab581f64210fc93c9f08',
        GIT_COMMIT: '3732b6a51dbb22a7d9b6417c80cfc45fbcbdad3b',
      },
      '1.0.0'
    );

    expect(metadata.build.identifierSource).toBe('imageDigest');
    expect(metadata.build.identifier).toBe(
      'sha256:97517d493e336d6414135be0c5f00d69e75597e5dcf6ab581f64210fc93c9f08'
    );
    expect(metadata.build.commit).toBe(
      '3732b6a51dbb22a7d9b6417c80cfc45fbcbdad3b'
    );
  });

  it('should resolve commit metadata when digest is unavailable', () => {
    const metadata = createServiceResponseMetadataFromEnv(
      {
        BUILD_SOURCEVERSION: '3732b6a51dbb22a7d9b6417c80cfc45fbcbdad3b',
      },
      '1.0.0'
    );

    expect(metadata.build.identifierSource).toBe('commit');
    expect(metadata.build.identifier).toBe(
      '3732b6a51dbb22a7d9b6417c80cfc45fbcbdad3b'
    );
    expect(metadata.build.commit).toBe(
      '3732b6a51dbb22a7d9b6417c80cfc45fbcbdad3b'
    );
  });

  it('should fall back to runtime revision when digest and commit are unavailable', () => {
    const metadata = createServiceResponseMetadataFromEnv(
      {
        CONTAINER_APP_REVISION: 'ca-azmaps-mcp-dev--abc123',
      },
      '1.0.0'
    );

    expect(metadata.build.identifierSource).toBe('unknown');
    expect(metadata.build.identifier).toBe('runtime:ca-azmaps-mcp-dev--abc123');
  });
});
