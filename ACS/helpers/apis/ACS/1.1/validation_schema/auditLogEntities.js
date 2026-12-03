// `_raw` is a deliberate wrapper key used to carry the serialized-string form of an
// audit log entities payload; disable the dangling-underscore rule for this module.
/* eslint-disable no-underscore-dangle */
const { expect } = require('../../../../common_libs');

// Validate audit log entities.
//
// The audit producer emits `entities` in one of two encodings depending on the
// service/log path: a parsed JSON array of entity objects, or a single serialized
// string. When entities arrive as parsed objects we assert STRICTLY via
// containSubset (verifying modifiedFields/attributes/operation/result exactly).
// When they arrive as a serialized string we fall back to substring checks, which
// cannot verify structured values as precisely.
//
// TODO (ACS-BUG-AUDIT-ENTITIES): capture a real serialized-string audit payload so we
// can parse it into structured objects and drop the fuzzy string branch, making every
// assertion strict regardless of encoding.
function validateEntityString(str, expected) {
  Object.entries(expected).forEach(([key, value]) => {
    if (value === null || value === undefined) return;
    if (Array.isArray(value)) {
      // Verify the key is present, plus each element value when the array is non-empty.
      expect(str, `entities should contain ${key}`).to.include(key);
      value.forEach((element) => {
        if (element !== null && element !== undefined && typeof element !== 'object') {
          expect(str, `entities should contain ${key} element ${element}`).to.include(String(element));
        }
      });
    } else if (typeof value === 'object') {
      Object.entries(value).forEach(([k, v]) => {
        if (v) expect(str, `entities should contain ${k}=${v}`).to.include(`${k}=${v}`);
      });
    } else {
      expect(str, `entities should contain ${key}=${value}`).to.include(`${key}=${value}`);
    }
  });
}

function expectEntitiesContain(entities, expected) {
  if (Array.isArray(entities)) {
    // Check if it's an array of parsed objects or _raw wrappers
    const hasRaw = entities.some(e => e._raw);
    if (hasRaw) {
      const combinedStr = entities.map(e => e._raw || JSON.stringify(e)).join('');
      validateEntityString(combinedStr, expected);
    } else if (entities.length > 0 && typeof entities[0] === 'object' && !entities[0]._raw) {
      // Structured objects: assert the full expected shape (modifiedFields, attributes, etc.)
      expect(entities).to.containSubset([expected]);
    } else {
      const str = entities.join('');
      validateEntityString(str, expected);
    }
  } else {
    validateEntityString(String(entities), expected);
  }
}

// Flatten the `entities` field of one or more audit log records into a single array.
// Each record's `entities` may be a parsed array of objects or a serialized string;
// string payloads are wrapped as `{ _raw: <string> }` so downstream matchers can handle
// both encodings uniformly.
function normalizeEntities (auditLogs) {
  return auditLogs.reduce((acc, log) => {
    if (Array.isArray(log.entities)) {
      acc.push(...log.entities);
    } else if (typeof log.entities === 'string') {
      acc.push({ _raw: log.entities });
    }
    return acc;
  }, []);
}

// Count how many normalized entities match a given entityName, across both encodings:
// parsed objects (by `entityName`) and serialized strings (by `entityName=<name>`
// substring occurrences within each `_raw` payload).
function countEntitiesByName (entities, entityName) {
  return entities.reduce((count, entity) => {
    if (entity.entityName === entityName) return count + 1;
    if (entity._raw) {
      const matches = entity._raw.match(new RegExp(`entityName=${entityName}`, 'g'));
      return count + (matches ? matches.length : 0);
    }
    return count;
  }, 0);
}

module.exports = { expectEntitiesContain, validateEntityString, normalizeEntities, countEntitiesByName };
