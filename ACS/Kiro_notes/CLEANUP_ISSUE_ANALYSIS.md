# Test Data Cleanup Issue - Analysis & Fixes

## Executive Summary
The smoke tests are not fully cleaning up created principals and accounts due to several issues in the cleanup mechanism. This document provides a detailed analysis and recommended fixes.

---

## Issues Identified

### ✅ Issue 1: Array Mutation with `.reverse()`
**Location:** `helpers/apis/ACS/1.1/db_crud_operations.js:238`

**Problem:**
```javascript
async deleteAccountsAndRelatedData (accountIds = []) {      
    for (const accountId of accountIds.reverse()) {  // ⚠️ MUTATES ORIGINAL ARRAY
```

The `.reverse()` method **mutates the original array** in `acsAPI.created_account_ids`. This causes:
- First cleanup: Works correctly (child → parent order)
- Original array is now reversed permanently
- If cleanup fails partway, subsequent test runs have wrong deletion order
- Can cause "parent has children" errors

**Fix:**
```javascript
async deleteAccountsAndRelatedData (accountIds = []) {      
    // Create a copy before reversing to avoid mutating the original array
    const accountIdsToDelete = [...accountIds].reverse();
    for (const accountId of accountIdsToDelete) {
```

---

### ✅ Issue 2: No Error Handling in ACS Cleanup
**Location:** `helpers/apis/ACS/1.1/db_crud_operations.js:238-290`

**Problem:**
If ANY deletion fails (network error, 404, 500, etc.), the entire cleanup loop stops. Remaining resources are left orphaned.

**Current Code:**
```javascript
async deleteAccountsAndRelatedData (accountIds = []) {      
    for (const accountId of accountIds.reverse()) {
        // If ANY of these fail, cleanup stops completely
        await this.getSubscriptionsByAccountId({ accountId });
        await this.deletePrincipalSubscriptionById({ principalSubscriptionId });
        // ... more deletions
    }
}
```

**Fix:** Wrap in try-catch and add logging:
```javascript
async deleteAccountsAndRelatedData (accountIds = []) {
    const accountIdsToDelete = [...accountIds].reverse();
    const logger = require('../../../logger');
    
    for (const accountId of accountIdsToDelete) {
        try {
            logger.info(`Cleaning up account: ${accountId}`);
            // ... deletion logic
        } catch (error) {
            logger.error(`Failed to delete account ${accountId}: ${error.message}`);
            // Continue with next account instead of stopping
        }
    }
}
```

---

### ✅ Issue 3: No Error Handling in Principal Cleanup
**Location:** `helpers/apis/ACS/1.1/db_crud_operations.js:292-318`

**Problem:**
Same issue as accounts - no try-catch around individual principal deletions.

**Fix:**
```javascript
async deletePrincipalsAndRelatedData (principalIds = []) {
    const logger = require('../../../logger');
    
    for (const principalId of principalIds) {
        try {
            logger.info(`Cleaning up principal: ${principalId}`);
            // ... deletion logic
        } catch (error) {
            logger.error(`Failed to delete principal ${principalId}: ${error.message}`);
            // Continue with next principal
        }
    }
}
```

---

### ✅ Issue 4: Inconsistent Error Handling Between ACS and Identity
**Comparison:**

**Identity Cleanup** (has try-catch):
```javascript
async deletePrincipalsAndRelatedData (principalIds = []) {
    try {
        for (const principalId of principalIds) {
            // ... deletion logic
        }
    } catch (error) {
        console.log(error)  // ⚠️ Only logs, doesn't continue
    }
}
```

**ACS Cleanup** (no try-catch):
```javascript
async deleteAccountsAndRelatedData (accountIds = []) {
    for (const accountId of accountIds.reverse()) {
        // ... deletion logic - any error stops everything
    }
}
```

**Fix:** Both should have per-item try-catch blocks to continue cleanup even if one item fails.

---

### ✅ Issue 5: No Cleanup Verification
**Problem:**
After cleanup runs, there's no verification that resources were actually deleted. Tests don't know if cleanup succeeded or failed.

**Recommendation:**
Add cleanup verification and reporting:
```javascript
async deleteAccountsAndRelatedData (accountIds = []) {
    const logger = require('../../../logger');
    const results = { success: [], failed: [] };
    
    for (const accountId of accountIdsToDelete) {
        try {
            // ... deletion logic
            results.success.push(accountId);
        } catch (error) {
            logger.error(`Failed to delete account ${accountId}: ${error.message}`);
            results.failed.push({ accountId, error: error.message });
        }
    }
    
    logger.info(`Cleanup complete: ${results.success.length} succeeded, ${results.failed.length} failed`);
    return results;
}
```

---

### ✅ Issue 6: Faxnumber Cleanup May Leave Orphans
**Location:** `helpers/apis/ACS/1.1/db_crud_operations.js:320-348`

**Problem:**
The `deleteFaxnumbersAndRelatedData` method has the same issues:
- No error handling
- No logging
- Stops on first error

**Fix:** Apply same pattern as accounts/principals.

---

## Root Cause Summary

1. **Array Mutation**: `.reverse()` mutates the tracking array, causing wrong deletion order
2. **No Error Resilience**: Any single failure stops entire cleanup
3. **No Logging**: Can't diagnose which resources failed to delete
4. **No Verification**: Tests don't know if cleanup succeeded
5. **Inconsistent Patterns**: Identity has try-catch, ACS doesn't

---

## Recommended Implementation Order

### Phase 1: Critical Fixes (Do First)
1. Fix `.reverse()` mutation in all cleanup methods
2. Add try-catch blocks around individual deletions
3. Add logging for each deletion attempt

### Phase 2: Improvements
4. Add cleanup verification and reporting
5. Standardize error handling across ACS and Identity
6. Add cleanup summary to test output

### Phase 3: Advanced (Optional)
7. Implement cleanup retry logic for transient failures
8. Add cleanup metrics to track orphaned resources
9. Create cleanup verification script to run after test suites

---

## Testing the Fixes

After implementing fixes, verify with:

1. **Run smoke tests and check logs:**
   ```bash
   npm run test:smoke
   ```
   Look for cleanup log messages showing what was deleted

2. **Intentionally fail a test mid-execution:**
   - Stop test suite with Ctrl+C during execution
   - Run cleanup verification
   - Check if resources were properly tracked

3. **Query database for orphaned resources:**
   ```javascript
   // Check for test accounts created in last 24 hours
   const accounts = await acsDbCrudAPI.getAccounts({ size: 1000 });
   const testAccounts = accounts.filter(a => 
       a.name.includes('ACS Test Account') && 
       new Date(a.created) > Date.now() - 86400000
   );
   console.log(`Found ${testAccounts.length} test accounts`);
   ```

---

## Files to Modify

1. `helpers/apis/ACS/1.1/db_crud_operations.js`
   - Fix `deleteAccountsAndRelatedData()`
   - Fix `deletePrincipalsAndRelatedData()`
   - Fix `deleteFaxnumbersAndRelatedData()`

2. `helpers/apis/Identity/1.1/db_crud_operations.js`
   - Improve `deletePrincipalsAndRelatedData()` error handling

3. Test files (optional - add cleanup verification):
   - `test/ACS/1.1/accounts/POST.js`
   - `test/Identity/1.1/principals/POST.js`

---

## Expected Outcomes

After fixes:
- ✅ All created resources deleted even if some deletions fail
- ✅ Clear logs showing what was deleted and what failed
- ✅ No array mutation issues
- ✅ Consistent error handling across all cleanup methods
- ✅ Tests can verify cleanup succeeded
