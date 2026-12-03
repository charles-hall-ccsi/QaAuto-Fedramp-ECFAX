# Test Data Cleanup - Quick Reference Guide

## What Was Fixed?

Your smoke tests weren't fully cleaning up created accounts and principals. I've fixed **5 critical issues**:

1. ✅ **Array mutation bug** - `.reverse()` was breaking the cleanup order
2. ✅ **No error handling** - One failure stopped entire cleanup
3. ✅ **No logging** - Couldn't see what was happening
4. ✅ **No verification** - Couldn't tell if cleanup succeeded
5. ✅ **Inconsistent patterns** - ACS and Identity handled errors differently

---

## How to Verify the Fixes

### 1. Run Your Smoke Tests
```bash
npm run test:smoke
```

### 2. Check the Logs
You should now see cleanup messages like:
```
[INFO] Cleaning up account: abc-123-def-456
[INFO] Successfully deleted account: abc-123-def-456
[INFO] Account cleanup complete: 5 succeeded, 0 failed
```

### 3. Look for Failures
If any deletions fail, you'll see:
```
[ERROR] Failed to delete account abc-123: Account has active subscriptions
[INFO] Account cleanup complete: 4 succeeded, 1 failed
```

**Important:** Cleanup will continue even if one item fails!

---

## What Changed?

### Before:
```javascript
// ❌ Mutated original array
for (const accountId of accountIds.reverse()) {
    // ❌ If this fails, cleanup stops completely
    await this.deleteAccountById({ accountId });
}
```

### After:
```javascript
// ✅ Creates copy, doesn't mutate original
const accountIdsToDelete = [...accountIds].reverse();

for (const accountId of accountIdsToDelete) {
    try {
        logger.info(`Cleaning up account: ${accountId}`);
        await this.deleteAccountById({ accountId });
        logger.info(`Successfully deleted account: ${accountId}`);
    } catch (error) {
        // ✅ Logs error and continues with next account
        logger.error(`Failed to delete account ${accountId}: ${error.message}`);
    }
}
```

---

## Files Modified

1. `helpers/apis/ACS/1.1/db_crud_operations.js`
   - Fixed `deleteAccountsAndRelatedData()`
   - Fixed `deletePrincipalsAndRelatedData()`
   - Fixed `deleteFaxnumbersAndRelatedData()`

2. `helpers/apis/Identity/1.1/db_crud_operations.js`
   - Improved `deletePrincipalsAndRelatedData()`

---

## Common Scenarios

### Scenario 1: All Deletions Succeed
**Log Output:**
```
[INFO] Cleaning up account: id-1
[INFO] Successfully deleted account: id-1
[INFO] Cleaning up account: id-2
[INFO] Successfully deleted account: id-2
[INFO] Account cleanup complete: 2 succeeded, 0 failed
```
**Result:** ✅ All resources cleaned up

---

### Scenario 2: Some Deletions Fail
**Log Output:**
```
[INFO] Cleaning up account: id-1
[INFO] Successfully deleted account: id-1
[INFO] Cleaning up account: id-2
[ERROR] Failed to delete account id-2: 404 Not Found
[INFO] Cleaning up account: id-3
[INFO] Successfully deleted account: id-3
[INFO] Account cleanup complete: 2 succeeded, 1 failed
```
**Result:** ✅ Cleanup continued, 2 out of 3 deleted

---

### Scenario 3: Network Error During Cleanup
**Log Output:**
```
[INFO] Cleaning up account: id-1
[ERROR] Failed to delete account id-1: Network timeout
[INFO] Cleaning up account: id-2
[INFO] Successfully deleted account: id-2
[INFO] Account cleanup complete: 1 succeeded, 1 failed
```
**Result:** ✅ Cleanup continued despite network error

---

## Troubleshooting

### Problem: Still seeing orphaned resources

**Check 1:** Look at the cleanup logs
```bash
npm run test:smoke 2>&1 | grep -i "cleanup complete"
```

**Check 2:** See if deletions are failing
```bash
npm run test:smoke 2>&1 | grep -i "failed to delete"
```

**Check 3:** Verify resources are being tracked
Add this to your test to debug:
```javascript
console.log('Tracked accounts:', acsAPI.created_account_ids);
console.log('Tracked principals:', acsAPI.created_principal_ids);
```

---

### Problem: Cleanup is slow

**Cause:** Deleting resources one-by-one is slow

**Solution (Future Enhancement):**
Implement parallel cleanup for independent resources. See `RECOMMENDATIONS_PART2.md` for the Test Data Cleanup Manager design.

---

### Problem: Want to verify cleanup succeeded

**Solution:** Check the return value:
```javascript
const results = await acsDbCrudAPI.deleteAccountsAndRelatedData(accountIds);
console.log(`Cleanup: ${results.success.length} succeeded, ${results.failed.length} failed`);

if (results.failed.length > 0) {
    console.log('Failed deletions:', results.failed);
}
```

---

## Next Steps (Optional)

### Phase 1: Monitor (Recommended)
1. Run smoke tests regularly
2. Monitor cleanup logs for failures
3. Track orphaned resource count over time

### Phase 2: Enhance (If Needed)
1. Add retry logic for transient failures
2. Implement parallel cleanup
3. Create cleanup verification script

### Phase 3: Automate (Advanced)
1. Scheduled job to find orphaned resources
2. Cleanup metrics dashboard
3. Automated cleanup reports

See `CLEANUP_FIXES_APPLIED.md` for detailed enhancement plans.

---

## Key Takeaways

✅ **Cleanup is now resilient** - Won't stop on first error
✅ **Cleanup is visible** - Detailed logs show what's happening  
✅ **Cleanup is verifiable** - Returns success/failure counts
✅ **Cleanup is consistent** - Same pattern across all methods
✅ **Cleanup is correct** - No more array mutation bugs

**Bottom Line:** Your smoke tests should now properly clean up all created resources!
