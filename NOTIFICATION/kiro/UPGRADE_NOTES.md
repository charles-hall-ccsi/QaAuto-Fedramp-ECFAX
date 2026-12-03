# Dependency Upgrade Notes

## Overview
This document outlines the major dependency updates and breaking changes that require attention.

## Critical Security Updates

### Fixed Vulnerabilities
- **lodash**: 4.17.19 → 4.17.21 (Critical security patches)
- **url-parse**: 1.4.7 → 1.5.10 (Security vulnerabilities fixed)
- **word-wrap**: 1.2.3 → 1.2.5 (Security patches)
- **jsonwebtoken**: 9.0.2 → 9.0.3 (Security update)

## Major Version Updates

### 1. Mocha (9.2.2 → 10.8.2)
- **Breaking**: Mocha 10+ requires Node.js 14+
- No major API changes affecting this codebase

### 2. Pino Logger (5.17.0 → 9.6.0)
- **Breaking**: `prettyPrint` option deprecated
- **Fixed**: Updated to use `transport` configuration
- **Location**: `helpers/logger.js`

### 3. JWT-Decode (3.1.2 → 4.0.0)
- **Breaking**: Now returns typed objects
- **Action Required**: Review `test/globalHooks.js` usage
- May need to adjust property access patterns

### 4. UUID (3.4.0 → 11.0.5)
- **Breaking**: API changes in v9+
- **Current Usage**: Using custom UUID generator in `helpers/utils.js`
- Consider migrating to native uuid library

### 5. Superagent (5.1.0 → 10.2.0)
- **Breaking**: Promise API changes
- **Action Required**: Test all HTTP requests in `helpers/http.js`
- Error handling may need adjustment

### 6. Knex (0.21.12 → 3.1.0)
- **Breaking**: Major API changes
- **Action Required**: Review database queries if used
- Connection configuration may need updates

### 7. ESLint (7.18.0 → 8.57.1)
- **Breaking**: New rules and configuration format
- **Action Required**: Run `npm run lint` and fix any new errors
- Some rules may need to be adjusted in `.eslintrc.json`

### 8. Faker (4.1.0 → 5.5.3)
- **Note**: Faker v6+ moved to @faker-js/faker
- Staying on v5 for compatibility
- Consider migrating to @faker-js/faker in future

## Code Changes Made

### 1. Fixed UUID Generation Bug
**File**: `helpers/utils.js`
- Fixed bitwise operations: `(r && 0x3 || 0x8)` → `(r & 0x3 | 0x8)`
- Removed unnecessary `async` keyword

### 2. Fixed Async Functions
**File**: `helpers/utils.js`
- `createBoundDateTime`: Removed `async` (not needed)
- `generateUuid`: Removed `async` (not needed)
- `unixTimeGenerator`: Removed `async` (not needed)

**File**: `test/NOTIFICATIONSERVICES/NOTIFICATIONS_API.js`
- Removed `await` keywords for synchronous function calls

### 3. Updated Logger Configuration
**File**: `helpers/logger.js`
- Migrated from deprecated `prettyPrint` to `transport` configuration

## Installation Steps

1. **Backup your node_modules and package-lock.json**
   ```bash
   mv node_modules node_modules.backup
   mv package-lock.json package-lock.json.backup
   ```

2. **Install updated dependencies**
   ```bash
   npm install
   ```

3. **Run linting**
   ```bash
   npm run lint
   ```

4. **Fix any linting errors**
   ```bash
   npm run lint-repair
   ```

5. **Run tests to verify**
   ```bash
   npm run smoke
   ```

## Potential Issues to Watch For

### 1. JWT Decode Changes
The `jwt-decode` library now returns typed objects. Check `test/globalHooks.js`:
- Line ~115: `jwtDecode(config.get('apis.jwt.access_token'))`
- Verify all property accesses still work

### 2. Superagent Error Handling
The error structure may have changed. Monitor:
- `helpers/http.js`: Error handling in `processError` function
- All test files: Error assertions

### 3. ESLint New Rules
You may see new linting errors. Common issues:
- Prefer `const` over `let`
- Unused variables
- Prefer template literals
- Arrow function formatting

### 4. Database Connections
If using Knex extensively:
- Connection pool configuration may need updates
- Query builder syntax may have changed
- Check migration files

## Testing Checklist

- [ ] Run `npm install` successfully
- [ ] Run `npm run lint` and fix errors
- [ ] Run smoke tests: `npm run smoke`
- [ ] Run full regression: `npm run regression`
- [ ] Verify JWT token decoding works
- [ ] Verify HTTP requests/responses work
- [ ] Verify database connections work
- [ ] Check TestRail integration
- [ ] Verify AWS SSM parameter retrieval

## Rollback Plan

If issues occur:
```bash
rm -rf node_modules package-lock.json
mv node_modules.backup node_modules
mv package-lock.json.backup package-lock.json
git checkout package.json helpers/logger.js helpers/utils.js test/NOTIFICATIONSERVICES/NOTIFICATIONS_API.js
```

## Additional Security Recommendations

1. **Remove SSL Verification Bypass**
   - File: `.env_sample`
   - Remove: `NODE_TLS_REJECT_UNAUTHORIZED=0`
   - Fix SSL certificate issues properly

2. **Review Certificate Path**
   - File: `helpers/db.js`
   - Hardcoded path: `../certs/us-gov-west-1-bundle.pem`
   - Ensure certificate file exists

3. **Audit Remaining Dependencies**
   - Run: `npm audit`
   - Address any remaining vulnerabilities

## Support

If you encounter issues:
1. Check this document for known issues
2. Review the git diff for all changes
3. Test in a non-production environment first
4. Consider updating dependencies incrementally if needed
