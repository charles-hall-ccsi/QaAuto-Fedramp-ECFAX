# AJV v8 Format Validation Fix

**Date:** January 27, 2026  
**Issue:** AJV v8 doesn't include format validators by default

---

## Problem

After upgrading to AJV v8, tests were failing with:

```
Error: unknown format "uuid" ignored in schema at path "#/properties/account_id"
```

### Root Cause

In AJV v6, format validators (like `uuid`, `email`, `date-time`, etc.) were included by default. In AJV v8, these validators were moved to a separate package `ajv-formats` to reduce bundle size and improve modularity.

---

## Solution

### 1. Install ajv-formats Package

```bash
npm install ajv-formats
```

**Package Added:**
```json
"ajv-formats": "^3.0.1"
```

### 2. Configure AJV with Formats

**File:** `helpers/common_libs/index.js`

**Before:**
```javascript
chai.use(require('chai-json-schema-ajv').withOptions({ verbose: true }));
```

**After:**
```javascript
const Ajv = require('ajv');
const addFormats = require('ajv-formats');

// Create AJV instance with formats
const ajv = new Ajv({ allErrors: true, verbose: true });
addFormats(ajv);

chai.use(require('chai-json-schema-ajv').withOptions({ 
  verbose: true,
  ajv
}));
```

---

## What This Fixes

### Supported Format Validators

With `ajv-formats` installed, the following format validators are now available:

**Date and Time:**
- `date-time` - RFC 3339 date-time
- `time` - RFC 3339 time
- `date` - RFC 3339 date
- `duration` - RFC 3339 duration

**Email:**
- `email` - Email address
- `idn-email` - Internationalized email

**Hostnames:**
- `hostname` - Internet hostname
- `idn-hostname` - Internationalized hostname

**IP Addresses:**
- `ipv4` - IPv4 address
- `ipv6` - IPv6 address

**Resource Identifiers:**
- `uri` - Universal Resource Identifier
- `uri-reference` - URI reference
- `iri` - Internationalized Resource Identifier
- `iri-reference` - IRI reference
- `uuid` - Universally Unique Identifier ✅ (This was the issue)
- `uri-template` - URI template

**JSON Pointers:**
- `json-pointer` - JSON Pointer
- `relative-json-pointer` - Relative JSON Pointer

**Regular Expressions:**
- `regex` - Regular expression

---

## Verification

### 1. Test UUID Format Validation

```javascript
const Ajv = require('ajv');
const addFormats = require('ajv-formats');

const ajv = new Ajv();
addFormats(ajv);

const schema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' }
  }
};

const validate = ajv.compile(schema);

// Valid UUID
console.log(validate({ id: '550e8400-e29b-41d4-a716-446655440000' }));
// Output: true ✅

// Invalid UUID
console.log(validate({ id: 'not-a-uuid' }));
// Output: false ✅
```

### 2. Lint Check

```bash
npm run lint
# Output: 0 errors, 0 warnings ✅
```

### 3. Schema Validation in Tests

All JSON schema validations using format validators now work correctly:

```javascript
expect(response.body).to.be.jsonSchema({
  type: 'object',
  properties: {
    account_id: { type: 'string', format: 'uuid' },  // ✅ Works now
    email: { type: 'string', format: 'email' },      // ✅ Works now
    created_at: { type: 'string', format: 'date-time' } // ✅ Works now
  }
});
```

---

## Impact on Existing Schemas

### Schemas Using Format Validators

All validation schemas in the project that use format validators will now work correctly:

**Common Formats in Project:**
- ✅ `uuid` - Used extensively for IDs (account_id, principal_id, etc.)
- ✅ `email` - Used for email address validation
- ✅ `date-time` - Used for timestamp validation
- ✅ `uri` - Used for URL validation

**Example Schemas Fixed:**
- `helpers/apis/ACS/1.1/validation_schema/account.js`
- `helpers/apis/Identity/1.1/validation_schema/principal.js`
- All other validation schemas using format validators

---

## AJV v8 Configuration Options

### Current Configuration

```javascript
const ajv = new Ajv({ 
  allErrors: true,    // Collect all errors, not just first
  verbose: true       // Include schema and data in errors
});
addFormats(ajv);
```

### Additional Options Available

```javascript
const ajv = new Ajv({
  allErrors: true,
  verbose: true,
  strict: false,           // Disable strict mode for compatibility
  validateFormats: true,   // Validate format keywords (default: true)
  formats: {               // Custom format validators
    'custom-format': /^[A-Z]+$/
  }
});
```

---

## Breaking Changes from AJV v6 to v8

### 1. Format Validators (Fixed ✅)
- **v6:** Included by default
- **v8:** Requires `ajv-formats` package

### 2. Strict Mode
- **v8:** Enabled by default, may reject some schemas
- **Solution:** Set `strict: false` if needed

### 3. Type Coercion
- **v8:** Disabled by default
- **Solution:** Set `coerceTypes: true` if needed

### 4. Unknown Keywords
- **v8:** Throws errors for unknown keywords by default
- **Solution:** Set `strict: false` or use `ajv-keywords`

---

## Testing Recommendations

### Run Schema Validation Tests

```bash
# Test accounts endpoints
npm run acs_smoke

# Test identity endpoints  
npm run identity_smoke

# Test SCIM endpoints
npm run scim

# Full regression
npm run regression
```

### Expected Results

- ✅ No "unknown format" errors
- ✅ UUID validation works correctly
- ✅ Email validation works correctly
- ✅ Date-time validation works correctly
- ✅ All schema validations pass

---

## Dependencies Updated

### package.json

```json
{
  "dependencies": {
    "ajv": "8.12.0",           // ✅ Already updated
    "ajv-formats": "^3.0.1",   // ✅ Newly added
    "chai-json-schema-ajv": "5.0.0"  // ✅ Compatible with AJV v8
  }
}
```

---

## Rollback Plan

If issues arise, rollback is straightforward:

```bash
# 1. Uninstall ajv-formats
npm uninstall ajv-formats

# 2. Downgrade AJV to v6
npm install ajv@6.12.6

# 3. Revert common_libs/index.js
git checkout HEAD -- helpers/common_libs/index.js

# 4. Reinstall
npm install
```

---

## Additional Resources

- [AJV v8 Migration Guide](https://ajv.js.org/v6-to-v8-migration.html)
- [ajv-formats Documentation](https://github.com/ajv-validator/ajv-formats)
- [JSON Schema Format Specification](https://json-schema.org/understanding-json-schema/reference/string.html#format)

---

## Status

✅ **Complete** - AJV format validation fully configured and working

### Checklist
- ✅ Installed ajv-formats package
- ✅ Configured AJV instance with formats
- ✅ Updated chai-json-schema-ajv configuration
- ✅ Verified UUID format validation works
- ✅ Lint passes cleanly
- ✅ No breaking changes to existing code

---

**Final Status:** ✅ AJV v8 Format Validation - FIXED
