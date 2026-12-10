import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Express } from 'express';
import { parse as parseYaml } from 'yaml';

export interface OpenApiSchema {
  $ref?: string;
  allOf?: OpenApiSchema[];
  type?: string | string[];
  enum?: unknown[];
  required?: string[];
  properties?: Record<string, OpenApiSchema>;
  items?: OpenApiSchema;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
}

export interface OpenApiSpec {
  components?: {
    schemas?: Record<string, OpenApiSchema>;
  };
  paths: Record<
    string,
    Record<
      string,
      {
        responses?: Record<
          string,
          {
            content?: {
              'application/json'?: {
                schema?: OpenApiSchema;
              };
            };
          }
        >;
      }
    >
  >;
}

export interface RegisteredRoute {
  method: string;
  path: string;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OPENAPI_PATH = path.resolve(
  __dirname,
  '../../../specs/002-order-payment-resume-and-cancel/contracts/openapi.yaml'
);

export function loadOpenApiSpec(): OpenApiSpec {
  const raw = fs.readFileSync(OPENAPI_PATH, 'utf8');
  return parseYaml(raw) as OpenApiSpec;
}

function normalizeRoutePath(prefix: string, routePath: string): string {
  const joined = `${prefix}${routePath}`
    .replace(/\/+/g, '/')
    .replace(/:([A-Za-z0-9_]+)/g, '{$1}');
  return joined.length > 1 ? joined.replace(/\/$/, '') : joined;
}

interface ExpressLayer {
  rawPath?: string;
  path?: string;
  route?: {
    path: string | string[];
    methods: Record<string, boolean>;
  };
  handle?: {
    stack?: ExpressLayer[];
  };
}

export function extractExpressRoutes(app: Express): RegisteredRoute[] {
  const internal = app as unknown as {
    router?: { stack?: ExpressLayer[] };
    _router?: { stack?: ExpressLayer[] };
  };
  const rootStack = internal.router?.stack ?? internal._router?.stack ?? [];
  const routes: RegisteredRoute[] = [];

  function walk(stack: ExpressLayer[], prefix: string): void {
    for (const layer of stack) {
      if (layer.route) {
        const routePaths = Array.isArray(layer.route.path) ? layer.route.path : [layer.route.path];
        const methods = Object.keys(layer.route.methods)
          .filter((m) => layer.route?.methods[m] && m !== '_all')
          .map((m) => m.toUpperCase());

        for (const p of routePaths) {
          const normalized = normalizeRoutePath(prefix, p);
          for (const method of methods) {
            routes.push({ method, path: normalized });
          }
        }
      } else if (layer.handle?.stack) {
        const mount =
          typeof layer.rawPath === 'string'
            ? layer.rawPath
            : typeof layer.path === 'string'
              ? layer.path
              : '';
        const nextPrefix = mount === '/' ? prefix : `${prefix}${mount}`;
        walk(layer.handle.stack, nextPrefix);
      }
    }
  }

  walk(rootStack, '');
  return routes;
}

function resolveRef(spec: OpenApiSpec, schema: OpenApiSchema): OpenApiSchema {
  if (!schema.$ref) return schema;
  const match = /^#\/components\/schemas\/([A-Za-z0-9_]+)$/.exec(schema.$ref);
  if (!match) {
    throw new Error(`Unsupported OpenAPI $ref: ${schema.$ref}`);
  }
  const target = spec.components?.schemas?.[match[1]];
  if (!target) {
    throw new Error(`Missing OpenAPI component schema: ${match[1]}`);
  }
  return resolveRef(spec, target);
}

function matchesPrimitiveType(typeName: string, value: unknown): boolean {
  switch (typeName) {
    case 'object':
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    case 'array':
      return Array.isArray(value);
    case 'string':
      return typeof value === 'string';
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value);
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'null':
      return value === null;
    default:
      throw new Error(`Unsupported OpenAPI schema type: ${typeName}`);
  }
}

function validateValueAgainstSchema(
  spec: OpenApiSpec,
  rawSchema: OpenApiSchema,
  value: unknown,
  loc: string
): void {
  const schema = resolveRef(spec, rawSchema);

  if (schema.allOf) {
    for (const sub of schema.allOf) {
      validateValueAgainstSchema(spec, sub, value, loc);
    }
    return;
  }

  if (schema.type !== undefined) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
    const ok = allowed.some((t) => matchesPrimitiveType(t, value));
    if (!ok) {
      throw new Error(
        `OpenAPI type mismatch at ${loc}: expected ${allowed.join('|')}, got ${value === null ? 'null' : typeof value}`
      );
    }
    if (value === null) return;
  }

  if (schema.enum && !schema.enum.includes(value)) {
    throw new Error(
      `OpenAPI enum mismatch at ${loc}: expected one of [${schema.enum.join(', ')}], got ${String(value)}`
    );
  }

  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) {
      throw new Error(`OpenAPI minimum violation at ${loc}: ${value} < ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      throw new Error(`OpenAPI maximum violation at ${loc}: ${value} > ${schema.maximum}`);
    }
  }

  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      throw new Error(`OpenAPI minLength violation at ${loc}: ${value.length} < ${schema.minLength}`);
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      throw new Error(`OpenAPI maxLength violation at ${loc}: ${value.length} > ${schema.maxLength}`);
    }
  }

  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    if (schema.required) {
      for (const reqKey of schema.required) {
        if (!Object.prototype.hasOwnProperty.call(record, reqKey) || record[reqKey] === undefined) {
          throw new Error(`OpenAPI missing required property at ${loc}.${reqKey}`);
        }
      }
    }
    if (schema.properties) {
      for (const [propKey, propSchema] of Object.entries(schema.properties)) {
        if (record[propKey] !== undefined) {
          validateValueAgainstSchema(spec, propSchema, record[propKey], `${loc}.${propKey}`);
        }
      }
    }
  }

  if (Array.isArray(value) && schema.items) {
    for (let i = 0; i < value.length; i += 1) {
      validateValueAgainstSchema(spec, schema.items, value[i], `${loc}[${i}]`);
    }
  }
}

export function assertMatchesOpenApiResponse(
  spec: OpenApiSpec,
  pathKey: string,
  method: string,
  statusCode: number,
  body: unknown
): void {
  const pathItem = spec.paths[pathKey];
  if (!pathItem) {
    throw new Error(`OpenAPI drift: path '${pathKey}' is not documented in openapi.yaml`);
  }
  const operation = pathItem[method.toLowerCase()];
  if (!operation) {
    throw new Error(
      `OpenAPI drift: method '${method.toUpperCase()} ${pathKey}' is not documented in openapi.yaml`
    );
  }
  const responseDef = operation.responses?.[String(statusCode)];
  if (!responseDef) {
    throw new Error(
      `OpenAPI drift: status ${statusCode} for '${method.toUpperCase()} ${pathKey}' is not documented in openapi.yaml`
    );
  }
  const schema = responseDef.content?.['application/json']?.schema;
  if (!schema) {
    throw new Error(
      `OpenAPI drift: missing application/json schema for '${method.toUpperCase()} ${pathKey}' (${statusCode})`
    );
  }
  validateValueAgainstSchema(spec, schema, body, `${method.toUpperCase()} ${pathKey} [${statusCode}]`);
}
