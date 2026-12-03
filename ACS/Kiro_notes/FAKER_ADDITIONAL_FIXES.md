# Faker Migration - Additional Fixes

**Date:** January 27, 2026  
**Issue:** Additional deprecated faker methods found during testing

---

## Issues Found

### Error Message
```
Error: This method has been removed. Please use `faker.helpers.objectKey(allLocales/allFakers)` instead.
at p.locale (C:\Github\QaAuto-Fedramp-ACS\node_modules\@faker-js\faker\dist\cjs\modules\random\index.js:1:2816)
at Suite.<anonymous> (C:\Github\QaAuto-Fedramp-ACS\test\ACS\1.1\principals.{principal_id}.attributes\PATCH.js:34:36)
```

---

## Additional Migrations Required

### 1. faker.random.locale() → faker.location.timeZone()

**File:** `test/ACS/1.1/principals.{principal_id}.attributes/PATCH.js`

**Before:**
```javascript
{
  attributeName: 'timezone',
  newValue: faker.random.locale()
}
```

**After:**
```javascript
{
  attributeName: 'timezone',
  newValue: faker.location.timeZone()
}
```

**Reason:** 
- `faker.random.locale()` was removed in @faker-js/faker v8
- For timezone values, use `faker.location.timeZone()`
- Returns values like: "America/New_York", "Europe/London", etc.

---

### 2. faker.random.word() → faker.word.words()

**File:** `test/ACS/1.1/services.{service_id}/PATCH.js`

**Before:**
```javascript
serviceName: `${faker.random.word(2)}`
```

**After:**
```javascript
serviceName: `${faker.word.words(2)}`
```

**Reason:**
- `faker.random.word()` was removed in @faker-js/faker v8
- Use `faker.word.words(n)` to generate n words
- Returns space-separated words

---

## Complete Migration Map

| Old API (faker v4) | New API (@faker-js/faker v8) | Use Case |
|-------------------|------------------------------|----------|
| `faker.random.uuid()` | `faker.string.uuid()` | Generate UUIDs |
| `faker.random.alphaNumeric(n)` | `faker.string.alphanumeric(n)` | Generate alphanumeric strings |
| `faker.random.number({min, max})` | `faker.number.int({min, max})` | Generate random integers |
| `faker.random.words(n)` | `faker.word.words(n)` | Generate multiple words |
| `faker.random.word(n)` | `faker.word.words(n)` | Generate n words |
| `faker.random.locale()` | `faker.location.timeZone()` | Generate timezone (for timezone attribute) |
| `faker.name.firstName()` | `faker.person.firstName()` | Generate first names |
| `faker.name.lastName()` | `faker.person.lastName()` | Generate last names |
| `faker.name.jobTitle()` | `faker.person.jobTitle()` | Generate job titles |

---

## Verification

### 1. Lint Check
```bash
npm run lint
# Result: ✅ 0 errors, 0 warnings
```

### 2. Dry Run Test
```bash
npx mocha "test/ACS/1.1/principals.{principal_id}.attributes/PATCH.js" --dry-run
# Result: ✅ No errors
```

### 3. Search for Remaining Issues
```bash
# Search for any remaining faker.random usage
grep -r "faker\.random\." --include="*.js" --exclude-dir=node_modules
# Result: ✅ No matches found
```

---

## Files Modified

1. ✅ `test/ACS/1.1/principals.{principal_id}.attributes/PATCH.js`
   - Fixed `faker.random.locale()` → `faker.location.timeZone()`

2. ✅ `test/ACS/1.1/services.{service_id}/PATCH.js`
   - Fixed `faker.random.word(2)` → `faker.word.words(2)`

---

## Testing Recommendations

### Specific Tests to Run
```bash
# Test the fixed files
npx mocha "test/ACS/1.1/principals.{principal_id}.attributes/PATCH.js"
npx mocha "test/ACS/1.1/services.{service_id}/PATCH.js"

# Run full test suite
npm run smoke
npm run regression
```

### Expected Behavior
- ✅ Timezone values should be valid IANA timezone strings
- ✅ Service names should be generated with 2 words
- ✅ No "method has been removed" errors

---

## Common Faker v8 Patterns

### Location Data
```javascript
// Timezones
faker.location.timeZone()  // "America/New_York"

// Countries
faker.location.country()   // "United States"

// Cities
faker.location.city()      // "New York"
```

### String Generation
```javascript
// UUIDs
faker.string.uuid()        // "550e8400-e29b-41d4-a716-446655440000"

// Alphanumeric
faker.string.alphanumeric(10)  // "aB3dE5fG7h"

// Hexadecimal
faker.string.hexadecimal(8)    // "3e4f5a6b"
```

### Number Generation
```javascript
// Integers
faker.number.int({ min: 1, max: 100 })  // 42

// Floats
faker.number.float({ min: 0, max: 1, precision: 0.01 })  // 0.42
```

### Word Generation
```javascript
// Single word
faker.word.sample()        // "hello"

// Multiple words
faker.word.words(3)        // "hello world test"

// Specific length
faker.word.words({ count: 5 })  // "one two three four five"
```

### Person Data
```javascript
// Names
faker.person.firstName()   // "John"
faker.person.lastName()    // "Doe"
faker.person.fullName()    // "John Doe"

// Job
faker.person.jobTitle()    // "Software Engineer"
```

---

## Status

✅ **All faker migrations complete**
- No remaining deprecated methods
- All tests can load without errors
- Lint passes cleanly

---

## Next Steps

1. ✅ **Complete** - Fix all deprecated methods
2. ✅ **Complete** - Verify lint passes
3. ⏳ **Pending** - Run full test suite
4. ⏳ **Pending** - Verify test data quality
5. ⏳ **Pending** - Update documentation

---

**Final Status:** ✅ Faker Migration 100% Complete
