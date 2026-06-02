import { z } from 'zod';
import type { ServiceResponseMetadata } from './types.js';

const DIGEST_ENV_KEYS = [
  'IMAGE_DIGEST',
  'BUILD_DIGEST',
  'CONTAINER_IMAGE_DIGEST',
  'OCI_IMAGE_DIGEST',
] as const;

const IMAGE_REF_ENV_KEYS = [
  'CONTAINER_IMAGE',
  'AZURE_CONTAINER_APP_IMAGE',
  'DOCKER_IMAGE',
  'IMAGE',
] as const;

const COMMIT_ENV_KEYS = [
  'BUILD_COMMIT',
  'GIT_COMMIT',
  'COMMIT_SHA',
  'SOURCE_COMMIT',
  'SOURCE_VERSION',
  'BUILD_SOURCEVERSION',
  'GITHUB_SHA',
  'VERCEL_GIT_COMMIT_SHA',
] as const;

const RUNTIME_REVISION_ENV_KEYS = [
  'CONTAINER_APP_REVISION',
  'CONTAINERAPP_REVISION',
  'WEBSITE_SITE_NAME',
  'HOSTNAME',
] as const;

function normalizeStringValue(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function firstNonEmptyEnv(
  env: Record<string, string | undefined>,
  keys: readonly string[]
): string | undefined {
  for (const key of keys) {
    const value = normalizeStringValue(env[key]);
    if (value) {
      return value;
    }
  }

  return undefined;
}

function extractDigest(value: string | undefined): string | undefined {
  const normalized = normalizeStringValue(value);
  if (!normalized) {
    return undefined;
  }

  const match = normalized.match(/sha256:[a-fA-F0-9]{64}/);
  return match ? match[0].toLowerCase() : undefined;
}

function extractCommit(value: string | undefined): string | undefined {
  const normalized = normalizeStringValue(value);
  if (!normalized) {
    return undefined;
  }

  if (normalized.toLowerCase() === 'unknown') {
    return undefined;
  }

  const shaMatch = normalized.match(/[a-fA-F0-9]{40}/);
  if (shaMatch) {
    return shaMatch[0].toLowerCase();
  }

  return normalized;
}

export function createServiceResponseMetadataFromEnv(
  env: Record<string, string | undefined>,
  version: string
): ServiceResponseMetadata {
  const digestFromEnv = extractDigest(firstNonEmptyEnv(env, DIGEST_ENV_KEYS));
  const digestFromImageRef = extractDigest(
    firstNonEmptyEnv(env, IMAGE_REF_ENV_KEYS)
  );
  const imageDigest = digestFromEnv || digestFromImageRef;
  const commit = extractCommit(firstNonEmptyEnv(env, COMMIT_ENV_KEYS));
  const runtimeRevision = normalizeStringValue(
    firstNonEmptyEnv(env, RUNTIME_REVISION_ENV_KEYS)
  );

  if (imageDigest) {
    return {
      version,
      build: {
        identifier: imageDigest,
        identifierSource: 'imageDigest',
        commit,
        imageDigest,
      },
      source: 'jsonrpc-result',
    };
  }

  if (commit) {
    return {
      version,
      build: {
        identifier: commit,
        identifierSource: 'commit',
        commit,
      },
      source: 'jsonrpc-result',
    };
  }

  if (runtimeRevision) {
    return {
      version,
      build: {
        identifier: `runtime:${runtimeRevision}`,
        identifierSource: 'unknown',
      },
      source: 'jsonrpc-result',
    };
  }

  return {
    version,
    build: {
      identifier: 'unknown',
      identifierSource: 'unknown',
    },
    source: 'jsonrpc-result',
  };
}

type ToolCallParams = {
  name: string;
  args: unknown;
};

type ValidationFailure = {
  code: number;
  message: string;
  data?: Record<string, unknown>;
};

export function validateToolCallParams(params: unknown):
  | { ok: true; value: ToolCallParams }
  | { ok: false; error: ValidationFailure } {
  if (!params || typeof params !== 'object') {
    return {
      ok: false,
      error: {
        code: -32602,
        message: 'Invalid params: expected an object with name and optional arguments',
      },
    };
  }

  const record = params as Record<string, unknown>;
  const name = record.name;

  if (typeof name !== 'string' || name.trim().length === 0) {
    return {
      ok: false,
      error: {
        code: -32602,
        message: 'Invalid params: name must be a non-empty string',
      },
    };
  }

  return {
    ok: true,
    value: {
      name,
      args: record.arguments,
    },
  };
}

export function formatToolResultText(name: string, toolResult: unknown): string {
  // maps_generate_locked_html returns full HTML text and should not be JSON-escaped.
  if (name === 'maps_generate_locked_html' && typeof toolResult === 'string') {
    return toolResult;
  }

  if (typeof toolResult === 'string') {
    return toolResult;
  }

  return JSON.stringify(toolResult, null, 2);
}

export function withResponseMetadata<T extends Record<string, unknown>>(
  result: T,
  metadata: ServiceResponseMetadata
): T & { _meta: ServiceResponseMetadata } {
  return {
    ...result,
    _meta: metadata,
  };
}

export function isZodValidationError(error: unknown): error is z.ZodError {
  return error instanceof z.ZodError;
}
