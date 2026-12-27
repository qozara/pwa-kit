import type { JsonSchemaNode } from '../types/protocol.js';

export const MAX_SCHEMA_DEPTH = 16;

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function containsForbiddenKeys(value: unknown, depth = 0): boolean {
  if (depth > MAX_SCHEMA_DEPTH) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.some((item) => containsForbiddenKeys(item, depth + 1));
  }
  if (value && typeof value === 'object') {
    if (!isPlainObject(value)) {
      return true;
    }
    for (const key of Object.getOwnPropertyNames(value)) {
      if (FORBIDDEN_OBJECT_KEYS.has(key)) {
        return true;
      }
      if (containsForbiddenKeys(value[key], depth + 1)) {
        return true;
      }
    }
  }
  return false;
}

export function canonicalizeKey(key: string): string {
  return key.toLowerCase().replace(/[_\-\s]+/g, '');
}

/**
 * Recursively maps flattened, underscore-stripped, or camelCase object keys (e.g.
 * `proteing` -> `protein_g`, `carbsg` -> `carbs_g`, `fatg` -> `fat_g`) to their exact
 * declared JSON Schema property keys when a unique canonical match exists.
 * Never mutates the original object and never copies forbidden prototype keys.
 */
export function normalizePayloadKeys(
  value: unknown,
  schema: JsonSchemaNode,
  depth = 0
): unknown {
  if (depth > MAX_SCHEMA_DEPTH) {
    return value;
  }

  if (schema.type === 'array' && Array.isArray(value)) {
    const itemSchema = schema.items;
    return itemSchema ? value.map((item) => normalizePayloadKeys(item, itemSchema, depth + 1)) : value;
  }

  if (schema.type === 'object' && isPlainObject(value)) {
    const knownProps = schema.properties ?? {};
    const canonicalMap = new Map<string, string>();
    const ambiguous = new Set<string>();

    for (const propKey of Object.keys(knownProps)) {
      const canon = canonicalizeKey(propKey);
      if (canonicalMap.has(canon)) {
        ambiguous.add(canon);
      } else {
        canonicalMap.set(canon, propKey);
      }
    }

    const result: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_OBJECT_KEYS.has(key)) {
        result[key] = value[key];
        continue;
      }

      let targetKey = key;
      if (!Object.hasOwn(knownProps, key)) {
        const canon = canonicalizeKey(key);
        const mapped = !ambiguous.has(canon) ? canonicalMap.get(canon) : undefined;
        if (mapped && !Object.hasOwn(value, mapped) && !Object.hasOwn(result, mapped)) {
          targetKey = mapped;
        }
      }

      const propSchema = Object.hasOwn(knownProps, targetKey)
        ? knownProps[targetKey]
        : schema.additionalProperties && typeof schema.additionalProperties === 'object'
          ? schema.additionalProperties
          : undefined;

      result[targetKey] = propSchema
        ? normalizePayloadKeys(value[key], propSchema, depth + 1)
        : value[key];
    }
    return result;
  }

  if (schema.type === 'string' && Array.isArray(schema.enum) && typeof value === 'string') {
    if (schema.enum.includes(value)) {
      return value;
    }
    const canonVal = canonicalizeKey(value);
    const matches = schema.enum.filter(
      (entry): entry is string => typeof entry === 'string' && canonicalizeKey(entry) === canonVal
    );
    if (matches.length === 1) {
      return matches[0];
    }
  }

  return value;
}

export interface PayloadValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateActionPayload(
  schema: JsonSchemaNode,
  value: unknown,
  path = 'payload'
): PayloadValidationResult {
  const errors: string[] = [];
  if (containsForbiddenKeys(value)) {
    errors.push(`${path} contains forbidden prototype keys or exceeds maximum nesting depth`);
    return { valid: false, errors };
  }
  validateNode(schema, value, path, errors, 0);
  return { valid: errors.length === 0, errors };
}

function validateNode(
  schema: JsonSchemaNode,
  value: unknown,
  path: string,
  errors: string[],
  depth: number
): void {
  if (depth > MAX_SCHEMA_DEPTH) {
    errors.push(`${path} exceeds maximum nesting depth`);
    return;
  }

  if (schema.enum && !schema.enum.includes(value as string | number | boolean)) {
    errors.push(`${path} must be one of [${schema.enum.join(', ')}]`);
    return;
  }

  switch (schema.type) {
    case 'object': {
      if (!isPlainObject(value)) {
        errors.push(`${path} must be an object`);
        return;
      }
      if (schema.required) {
        for (const reqKey of schema.required) {
          if (
            !Object.hasOwn(value, reqKey) ||
            value[reqKey] === undefined ||
            value[reqKey] === null
          ) {
            errors.push(`${path}.${reqKey} is required`);
          }
        }
      }
      const knownProps = schema.properties ?? {};
      for (const [propKey, propSchema] of Object.entries(knownProps)) {
        if (Object.hasOwn(value, propKey) && value[propKey] !== undefined) {
          if (value[propKey] === null) {
            errors.push(`${path}.${propKey} must not be null`);
          } else {
            validateNode(propSchema, value[propKey], `${path}.${propKey}`, errors, depth + 1);
          }
        }
      }
      if (schema.additionalProperties === false) {
        const allowedSet = new Set(Object.keys(knownProps));
        for (const ownKey of Object.keys(value)) {
          if (!allowedSet.has(ownKey) && value[ownKey] !== undefined) {
            errors.push(`${path}.${ownKey} is not an allowed property`);
          }
        }
      } else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
        const allowedSet = new Set(Object.keys(knownProps));
        for (const [k, v] of Object.entries(value)) {
          if (!allowedSet.has(k) && v !== undefined) {
            validateNode(schema.additionalProperties, v, `${path}.${k}`, errors, depth + 1);
          }
        }
      }
      break;
    }
    case 'array': {
      if (!Array.isArray(value)) {
        errors.push(`${path} must be an array`);
        return;
      }
      if (schema.minItems !== undefined && value.length < schema.minItems) {
        errors.push(`${path} must contain at least ${schema.minItems} item(s)`);
      }
      if (schema.maxItems !== undefined && value.length > schema.maxItems) {
        errors.push(`${path} must contain at most ${schema.maxItems} item(s)`);
      }
      if (schema.items) {
        for (let i = 0; i < value.length; i += 1) {
          validateNode(schema.items, value[i], `${path}[${i}]`, errors, depth + 1);
        }
      }
      break;
    }
    case 'string': {
      if (typeof value !== 'string') {
        errors.push(`${path} must be a string`);
        return;
      }
      if (schema.minLength !== undefined && value.trim().length < schema.minLength) {
        errors.push(`${path} must be at least ${schema.minLength} character(s)`);
      }
      if (schema.maxLength !== undefined && value.length > schema.maxLength) {
        errors.push(`${path} must be at most ${schema.maxLength} character(s)`);
      }
      break;
    }
    case 'number':
    case 'integer': {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        errors.push(`${path} must be a valid number`);
        return;
      }
      if (schema.type === 'integer' && !Number.isInteger(value)) {
        errors.push(`${path} must be an integer`);
      }
      if (schema.minimum !== undefined && value < schema.minimum) {
        errors.push(`${path} must be >= ${schema.minimum}`);
      }
      if (schema.maximum !== undefined && value > schema.maximum) {
        errors.push(`${path} must be <= ${schema.maximum}`);
      }
      break;
    }
    case 'boolean': {
      if (typeof value !== 'boolean') {
        errors.push(`${path} must be a boolean`);
      }
      break;
    }
  }
}
