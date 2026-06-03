import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { staticMapTool } from '../../src/tools/static-map.js';
import { viewportTool } from '../../src/tools/viewport.js';
import { ViewportFitResultSchema } from '../../src/lib/types.js';

describe('Viewport Contract: Discoverability and Viewport Guidance', () => {
  it('should advertise maps_fit_viewport in server tool discoverability and dispatch paths', () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const serverPath = path.resolve(here, '../../src/server.ts');
    const source = fs.readFileSync(serverPath, 'utf-8');

    // tools/list discoverability
    expect(source).toContain('maps_fit_viewport');
    expect(source).not.toContain('maps_fit_viewport_from_route');

    // Tool dispatch parity: both MCP SDK and HTTP JSON-RPC paths should route it
    expect(source).toMatch(/case\s+'maps_fit_viewport'/);
  });

  it('should expose deterministic fit defaults and guidance on maps_fit_viewport input schema', () => {
    const schema = viewportTool.inputSchema as any;

    expect(schema.properties?.routeGeometry).toBeDefined();
    expect(schema.properties?.padding?.description).toContain('Default: 48');
    expect(schema.properties?.width?.description).toContain('Default: 800');
    expect(schema.properties?.height?.description).toContain('Default: 600');
    expect(schema.properties?.singlePointZoom?.description).toContain('Default: 14');
    expect(viewportTool.description).toContain('staticMapGuidance');
    expect(viewportTool.description).toContain('recommended pinLabelPreset="highContrast"');
  });

  it('should define stable viewport metadata output shape for fit computation', () => {
    const dataSchema: any = (ViewportFitResultSchema as any).shape.data;
    const viewportShape = dataSchema?.shape;

    expect(viewportShape?.center).toBeDefined();
    expect(viewportShape?.zoom).toBeDefined();
    expect(viewportShape?.bounds).toBeDefined();
    expect(viewportShape?.viewport).toBeDefined();
    expect(viewportShape?.sourceSummary).toBeDefined();
    expect(viewportShape?.staticMapGuidance).toBeDefined();
  });

  it('should preserve static map readability fallback contract', () => {
    const schema = staticMapTool.inputSchema as any;

    expect(schema.properties?.pinLabelPreset?.enum).toEqual(['default', 'highContrast']);
    expect(schema.properties?.pinLabelPreset?.description).toContain('Default: "default"');
  });
});
