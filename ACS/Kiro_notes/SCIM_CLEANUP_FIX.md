# SCIM Test Cleanup Fix

## Issue
When SCIM tests are run, some user principals and accounts aren't being deleted.

## Root Cause
One SCIM test file was missing `scimAPI.created_account_ids` in its cleanup, causing SCIM-created accounts to be left behind.

## Investigation

### What We Found

1. **SCIM API tracks resources correctly** ✅
   - `scimAPI.created_principal_ids` - tracks principals created via SCIM
   - `scimAPI.created_account_ids` - tracks accounts created via SCIM

2. **Most SCIM tests have correct cleanup** ✅
   ```javascript
   after('delete created test data', async () => {
       await identityDbCrudAPI.deleteKeyStores(identityAPI.created_key_ids);
       await acsDbCrudAPI.deleteAccountsAndRelatedData([...acsAPI.created_account_ids, ...scimAPI.created_account_ids]);
       await acsDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
       await identityDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
   });
   ```

3. **One test file had incomplete cleanup** ❌
   - File: `test/SCIM/1.1/scim.v2.Accounts.{id}/GET.js`
   - Issue: Missing `...scimAPI.created_account_ids` in account cleanup
   - Result: SCIM-created accounts were not being deleted

### The Bug

**Before (line 23):**
```javascript
await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
```

This only deleted accounts created via `acsAPI`, not accounts created via `scimAPI`.

**After (fixed):**
```javascript
await acsDbCrudAPI.deleteAccountsAndRelatedData([...acsAPI.created_account_ids, ...scimAPI.created_account_ids]);
```

Now it deletes accounts from both sources.

---

## Fix Applied

### File Modified
- `test/SCIM/1.1/scim.v2.Accounts.{id}/GET.js`

### Change Made
Added `...scimAPI.created_account_ids` to the account cleanup call to ensure SCIM-created accounts are included in cleanup.

### Before:
```javascript
after('delete created test data', async () => {
    await identityDbCrudAPI.deleteKeyStores(identityAPI.created_key_ids);
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);  // ❌ Missing scimAPI accounts
    await acsDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
});
```

### After:
```javascript
after('delete created test data', async () => {
    await identityDbCrudAPI.deleteKeyStores(identityAPI.created_key_ids);
    await acsDbCrudAPI.deleteAccountsAndRelatedData([...acsAPI.created_account_ids, ...scimAPI.created_account_ids]);  // ✅ Fixed
    await acsDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
});
```

---

## Verification

### All SCIM Test Files Checked

✅ **Correct cleanup (11 files):**
- `test/SCIM/1.1/scim.v2.Users/POST.js`
- `test/SCIM/1.1/scim.v2.Users/GET.js`
- `test/SCIM/1.1/scim.v2.Users.{id}/GET.js`
- `test/SCIM/1.1/scim.v2.Users.{id}/PUT.js`
- `test/SCIM/1.1/scim.v2.Users.{id}/PATCH.js`
- `test/SCIM/1.1/scim.v2.Users.{id}/DELETE.js`
- `test/SCIM/1.1/scim.v2.Accounts/POST.js`
- `test/SCIM/1.1/scim.v2.Accounts/GET.js`
- `test/SCIM/1.1/scim.v2.Accounts.{id}/DELETE.js`
- `test/SCIM/1.1/scim.v2.Accounts.{id}/PATCH.js`
- `test/SCIM/1.1/Basic_Auth/POST.js`

✅ **Fixed (1 file):**
- `test/SCIM/1.1/scim.v2.Accounts.{id}/GET.js` ← **This was the problem**

---

## How SCIM Resource Tracking Works

### When Creating Users via SCIM
```javascript
async postV2Users ({ payload, sessionToken, ... }) {
    const response = await request({ ... });
    
    // Track the principal ID
    if (response.body && response.body.id) {
        this.created_principal_ids.push(response.body.id);
    }
    
    // Track the primary account ID if created
    if (response.body['urn:ccsi:params:scim:schemas:extension:custom:2.0:User']
        .attributes.primaryAccount) {
        this.created_account_ids.push(primaryAccount);
    }
    
    return response;
}
```

### When Creating Accounts via SCIM
```javascript
async postV2Accounts ({ payload, sessionToken, ... }) {
    const response = await request({ ... });
    
    // Track the account ID
    if (response.body && response.body.id) {
        this.created_account_ids.push(response.body.id);
    }
    
    return response;
}
```

---

## Expected Outcome

After this fix:
- ✅ All SCIM-created principals will be deleted
- ✅ All SCIM-created accounts will be deleted
- ✅ All ACS-created principals will be deleted
- ✅ All ACS-created accounts will be deleted
- ✅ All Identity-created principals will be deleted
- ✅ All key stores will be deleted

---

## Testing the Fix

### Run SCIM Tests
```bash
npm test -- test/SCIM/1.1/scim.v2.Accounts.{id}/GET.js
```

### Check Cleanup Logs
Look for:
```
[CLEANUP] Starting cleanup of X accounts
[CLEANUP] Processing account: <scim-created-account-id>
[CLEANUP] ✓ Successfully deleted account: <scim-created-account-id>
[CLEANUP] Account cleanup complete: X succeeded, 0 failed
```

### Verify No Orphaned Resources
After running SCIM tests, check for leftover resources:
```javascript
// Check for test accounts
const { body } = await acsAPI.getAccountSearch({
    filters: 'name co "SCIM Test Account"'
});
console.log(`Found ${body.total_results} SCIM test accounts`);
// Should be 0

// Check for test principals
const { body: principals } = await identityAPI.getPrincipals({
    name: 'SCIM'
});
console.log(`Found ${principals.total_results} SCIM test principals`);
// Should be 0
```

---

## Related Issues

This fix complements the earlier cleanup improvements:
1. **Array mutation fix** - Ensures correct deletion order
2. **Error handling** - Continues cleanup even if one deletion fails
3. **Enhanced logging** - Shows exactly what's being cleaned up
4. **SCIM tracking** - Now properly includes SCIM-created resources

---

## Summary

**Problem:** One SCIM test file wasn't including SCIM-created accounts in cleanup  
**Solution:** Added `...scimAPI.created_account_ids` to the cleanup call  
**Impact:** All SCIM-created resources will now be properly cleaned up  
**Files Changed:** 1 (`test/SCIM/1.1/scim.v2.Accounts.{id}/GET.js`)  
**Risk:** Very low - simple addition to existing cleanup pattern  
**Testing:** Run SCIM tests and verify no orphaned resources remain
