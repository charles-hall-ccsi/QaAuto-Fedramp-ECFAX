# SCIM Critical Bug: Instance Recreation Loses Tracked IDs

## The Critical Bug

**Severity:** CRITICAL  
**Impact:** 66% of SCIM-created resources are never deleted  
**Root Cause:** `scimAPI` instance is recreated 3 times, losing tracked IDs

## Problem Explanation

All SCIM test files run tests 3 times using `.forEach()`:
1. **Identity run** - Tests against Identity API
2. **WEB run** - Tests against WEB API  
3. **proxy run** - Tests against proxy API

Each run creates a **NEW** `scimAPI` instance:

```javascript
[
  { run: 'Identity' },
  { run: 'WEB' },
  { run: 'proxy' }
].forEach(({ run }) => {
  describe(`${endpoint} - ${run} run`, () => {
    before('get a session token', async () => {
      // ... determine URL2 based on run type
      scimAPI = new ScimAPI({ URL2 });  // ❌ CREATES NEW INSTANCE
      // ... create resources
    });
  });
});
```

### What Happens:

**Run 1 (Identity):**
- Creates `scimAPI` instance #1
- Creates account A
- `scimAPI.created_account_ids = ['A']`

**Run 2 (WEB):**
- Creates `scimAPI` instance #2 ← **NEW INSTANCE**
- Creates account B
- `scimAPI.created_account_ids = ['B']` ← **Lost 'A'!**

**Run 3 (proxy):**
- Creates `scimAPI` instance #3 ← **NEW INSTANCE**
- Creates account C
- `scimAPI.created_account_ids = ['C']` ← **Lost 'A' and 'B'!**

**Cleanup:**
- Only deletes account C
- **Accounts A and B are orphaned!**

### Impact:
- **66% of SCIM resources are never deleted** (2 out of 3 runs)
- This explains why you're seeing leftover SCIM accounts
- Same issue affects principals created via SCIM

---

## The Fix

### Strategy:
Create the `scimAPI` instance **ONCE** before the forEach loop, then **reuse** it across all runs.

### Implementation:

**Before (BROKEN):**
```javascript
describe('Test Suite', () => {
  let scimAPI;  // Declared but not initialized
  
  [
    { run: 'Identity' },
    { run: 'WEB' },
    { run: 'proxy' }
  ].forEach(({ run }) => {
    describe(`${endpoint} - ${run} run`, () => {
      before('get a session token', async () => {
        scimAPI = new ScimAPI({ URL2 });  // ❌ Recreated each time
        // ...
      });
    });
  });
});
```

**After (FIXED):**
```javascript
describe('Test Suite', () => {
  let scimAPI;
  
  before('initialize scimAPI', async () => {
    // Create once, reuse across all runs
    scimAPI = new ScimAPI({ URL2: config.get('apis.web.baseUrl') });
  });
  
  [
    { run: 'Identity' },
    { run: 'WEB' },
    { run: 'proxy' }
  ].forEach(({ run }) => {
    describe(`${endpoint} - ${run} run`, () => {
      before('get a session token', async () => {
        // Don't recreate - reuse existing instance
        // scimAPI = new ScimAPI({ URL2 });  // ❌ REMOVED
        // ...
      });
    });
  });
});
```

---

## Files That Need Fixing

All 12 SCIM test files have this bug:

1. ✅ `test/SCIM/1.1/scim.v2.Accounts/POST.js` - FIXED
2. ❌ `test/SCIM/1.1/scim.v2.Accounts/GET.js`
3. ❌ `test/SCIM/1.1/scim.v2.Accounts.{id}/GET.js`
4. ❌ `test/SCIM/1.1/scim.v2.Accounts.{id}/DELETE.js`
5. ❌ `test/SCIM/1.1/scim.v2.Accounts.{id}/PATCH.js`
6. ❌ `test/SCIM/1.1/scim.v2.Users/POST.js`
7. ❌ `test/SCIM/1.1/scim.v2.Users/GET.js`
8. ❌ `test/SCIM/1.1/scim.v2.Users.{id}/GET.js`
9. ❌ `test/SCIM/1.1/scim.v2.Users.{id}/PUT.js`
10. ❌ `test/SCIM/1.1/scim.v2.Users.{id}/PATCH.js`
11. ❌ `test/SCIM/1.1/scim.v2.Users.{id}/DELETE.js`
12. ❌ `test/SCIM/1.1/Basic_Auth/POST.js`

---

## Fix Template

For each file, make these two changes:

### Change 1: Initialize scimAPI in outer before() hook

Find the outer `before()` hook (usually "get registration") and add initialization:

```javascript
before('get registration', async () => {
    tenantId = config.get('account_details.tenant_id');
    const { body: registrations } = await identityAPI.getSSORelyingPartyRegistrations();
    registration = registrations.find(r => r.tenant_id === tenantId);
    
    // ADD THIS LINE:
    scimAPI = new ScimAPI({ URL2: config.get('apis.web.baseUrl') });
});
```

### Change 2: Comment out the recreation line

Find the inner `before()` hook (inside forEach) and comment out the recreation:

```javascript
before('get a session token', async () => {
    let URL2;
    if (run === 'Identity') {
      URL2 = config.get('apis.acs_identity.baseUrl');
    }
    if (run === 'WEB') {
      URL2 = config.get('apis.web.baseUrl');
    }
    if (run === 'proxy') {
      URL2 = config.get('apis.proxy.baseUrl');
    }
    // COMMENT OUT THIS LINE:
    // scimAPI = new ScimAPI({ URL2 });
    
    // ... rest of the code
});
```

---

## Why This Fix Works

1. **Single Instance:** `scimAPI` is created once and reused
2. **Accumulated IDs:** All created resources are tracked in the same arrays
3. **Complete Cleanup:** The `after()` hook has access to ALL created IDs

### Example Flow After Fix:

**Run 1 (Identity):**
- Uses existing `scimAPI` instance
- Creates account A
- `scimAPI.created_account_ids = ['A']`

**Run 2 (WEB):**
- Uses **same** `scimAPI` instance
- Creates account B
- `scimAPI.created_account_ids = ['A', 'B']` ← **Preserved!**

**Run 3 (proxy):**
- Uses **same** `scimAPI` instance
- Creates account C
- `scimAPI.created_account_ids = ['A', 'B', 'C']` ← **All preserved!**

**Cleanup:**
- Deletes accounts A, B, and C
- **No orphaned resources!** ✅

---

## Testing the Fix

### Before Fix:
```bash
# Run SCIM tests
npm test -- test/SCIM/

# Check for orphaned accounts
# You'll find accounts from Identity and WEB runs left behind
```

### After Fix:
```bash
# Run SCIM tests
npm test -- test/SCIM/

# Check cleanup logs
# Should see:
[CLEANUP] Starting cleanup of X accounts
[CLEANUP] Processing account: <account-from-identity-run>
[CLEANUP] ✓ Successfully deleted account: <account-from-identity-run>
[CLEANUP] Processing account: <account-from-web-run>
[CLEANUP] ✓ Successfully deleted account: <account-from-web-run>
[CLEANUP] Processing account: <account-from-proxy-run>
[CLEANUP] ✓ Successfully deleted account: <account-from-proxy-run>
[CLEANUP] Account cleanup complete: X succeeded, 0 failed
```

---

## Expected Outcome

After fixing all 12 files:
- ✅ 100% of SCIM-created accounts will be deleted (not just 33%)
- ✅ 100% of SCIM-created principals will be deleted (not just 33%)
- ✅ No more orphaned "ACS SCIM Test Account" resources
- ✅ Cleanup logs will show all resources being deleted

---

## Priority

**CRITICAL** - This bug causes 66% of SCIM test resources to be orphaned.

Fix all 12 files to ensure complete cleanup.
