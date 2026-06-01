import { describe, expect, it } from 'vitest';
import { withResponseMetadata } from '../../src/lib/mcp-http.js';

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
});
