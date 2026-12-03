# SCIM Principal Not Deleted - Debugging Guide

## Issue
Principal with email `Hannah.Effertz.1769792105812@gmail.com` was not deleted after SCIM tests.

## Analysis

### Email Pattern
```
Hannah.Effertz.1769792105812@gmail.com
└─────┬──────┘ └────┬────┘
  faker.person    Date.now()
```

This matches the pattern in SCIM User tests:
```javascript
const givenName = faker.person.firstName();  // "Hannah"
const familyName = faker.person.lastName();  // "Effertz"
const email = `${givenName}.${familyName}.${Date.now()}@gmail.com`;
```

**Conclusion:** This principal was created via `scimAPI.postV2Users()`, not for authentication.

### Expected Tracking

When `scimAPI.postV2Users()` is called:
```javascript
if (response.body && response.body.id) {
    this.created_principal_ids.push(response.body.id);  // Should track it
}
```

The principal ID **should** be in `scimAPI.created_principal_ids`.

### Expected Cleanup

The cleanup should delete it:
```javascript
await identityDbCrudAPI.deletePrincipalsAndRelatedData([
    ...identityAPI.created_principal_ids, 
    ...scimAPI.created_principal_ids  // Should include this principal
]);
```

---

## Possible Causes

### 1. Principal Has Dependencies (Most Likely)
The principal might have:
- Active account associations
- Active subscriptions
- Key stores
- Federations
- Roles

If deletion fails due to dependencies, the error handling will log it but continue.

### 2. Principal Created in Different Run
If the principal was created in the Identity or WEB run, but an error occurred before the proxy run completed, the cleanup might not have run at all.

### 3. Cleanup Order Issue
Principals might need to be deleted **after** accounts, but the current cleanup deletes accounts first, then principals. If there's a timing issue or the principal is still associated with an account, deletion could fail.

### 4. Response Body Structure Issue
The SCIM API might return a different structure than expected, causing the ID not to be tracked:
```javascript
// Expected:
response.body.id = "principal-id-here"

// Actual (if different):
response.body.principalId = "principal-id-here"  // Would not be tracked!
```

---

## Debugging Steps

### Step 1: Check if Principal Was Tracked

Add logging to the test to see what IDs are being tracked:

```javascript
after('delete created test data', async () => {
    console.log('=== CLEANUP DEBUG ===');
    console.log('identityAPI.created_principal_ids:', identityAPI.created_principal_ids);
    console.log('scimAPI.created_principal_ids:', scimAPI.created_principal_ids);
    console.log('Total principals to delete:', 
        identityAPI.created_principal_ids.length + scimAPI.created_principal_ids.length);
    
    await identityDbCrudAPI.deleteKeyStores(identityAPI.created_key_ids);
    await acsDbCrudAPI.deleteAccountsAndRelatedData([...acsAPI.created_account_ids, ...scimAPI.created_account_ids]);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
});
```

### Step 2: Check Cleanup Logs

Run the test and search for the principal email in logs:
```bash
npm test -- test/SCIM/1.1/scim.v2.Users/POST.js 2>&1 | tee scim-test.log
grep -i "hannah.effertz" scim-test.log
```

Look for:
- `[CLEANUP] Processing principal: <principal-id>`
- `[CLEANUP] ✓ Successfully deleted` or `[CLEANUP] ✗ Failed to delete`

### Step 3: Check Response Body Structure

Add logging to see what the SCIM API returns:
```javascript
// In test file, after scimAPI.postV2Users():
console.log('SCIM postV2Users response.body.id:', response.body.id);
console.log('Full response.body:', JSON.stringify(response.body, null, 2));
```

### Step 4: Manually Check Principal

Query the principal to see its current state:
```javascript
const { body } = await identityAPI.getPrincipals({
    name: 'Hannah.Effertz'
});
console.log('Found principals:', body);

// If found, check its details:
const principal = body.principals[0];
console.log('Principal ID:', principal.principal_id);
console.log('Principal status:', principal.status);
console.log('Principal accounts:', principal.accounts);
```

### Step 5: Try Manual Deletion

Try to delete the principal manually to see what error occurs:
```javascript
try {
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(['<principal-id>']);
    console.log('Manual deletion succeeded');
} catch (error) {
    console.log('Manual deletion failed:', error.message);
    console.log('Error details:', error);
}
```

---

## Likely Scenarios

### Scenario A: Deletion Failed Due to Dependencies
**Symptoms:**
- Principal is in tracking array
- Cleanup logs show: `[CLEANUP] ✗ Failed to delete principal <id>: <error>`
- Error mentions accounts, subscriptions, or other dependencies

**Solution:**
The cleanup order might need adjustment. Try deleting in this order:
1. Subscriptions
2. Account associations
3. Principals
4. Accounts

### Scenario B: Principal Not Tracked
**Symptoms:**
- Principal ID not in `scimAPI.created_principal_ids`
- No cleanup log for this principal
- Response body structure is different than expected

**Solution:**
Fix the tracking logic in `helpers/apis/SCIM/1.1/index.js`:
```javascript
async postV2Users ({ payload, sessionToken, ... }) {
    const response = await request({ ... });
    
    // Add logging to debug
    console.log('postV2Users response.body:', response.body);
    
    if (response.body && response.body.id) {
        this.created_principal_ids.push(response.body.id);
        console.log('Tracked principal ID:', response.body.id);
    } else {
        console.warn('Principal ID not found in response!');
    }
    
    return response;
}
```

### Scenario C: Cleanup Didn't Run
**Symptoms:**
- Test failed or was interrupted
- No cleanup logs at all
- Multiple resources left behind (not just one)

**Solution:**
Ensure tests complete successfully. Consider adding a global cleanup script that runs after all tests.

---

## Enhanced Debugging

### Add Detailed Logging to SCIM API

Temporarily add this to `helpers/apis/SCIM/1.1/index.js`:

```javascript
async postV2Users ({ payload, sessionToken, additionalHeaders, authorized = true, allowErrors = false }) {
    const response = await request({
      method: 'POST',
      url: `${this.url2}/scim/v2/Users`,
      payload,
      headers: authorized ? { ...({ authorization: `Bearer ${sessionToken}` }), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    
    // DEBUG LOGGING
    console.log('=== SCIM postV2Users DEBUG ===');
    console.log('Response status:', response.status);
    console.log('Response body.id:', response.body?.id);
    console.log('Response body keys:', Object.keys(response.body || {}));
    
    if (response.body && response.body.id) {
      this.created_principal_ids.push(response.body.id);
      console.log('✓ Tracked principal ID:', response.body.id);
      console.log('Total tracked principals:', this.created_principal_ids.length);
    } else {
      console.warn('✗ Principal ID NOT FOUND in response!');
      console.warn('Response body:', JSON.stringify(response.body, null, 2));
    }
    
    // ... rest of method
}
```

---

## Quick Fix: Manual Cleanup

If you need to clean up this specific principal now:

```javascript
// Find the principal
const { body } = await identityAPI.getPrincipals({
    name: 'Hannah.Effertz'
});

if (body.principals && body.principals.length > 0) {
    const principalId = body.principals[0].principal_id;
    
    // Delete via Identity DB CRUD
    await identityDbCrudAPI.deletePrincipalsAndRelatedData([principalId]);
    
    // Also delete via ACS DB CRUD (for shallow copy)
    await acsDbCrudAPI.deletePrincipalsAndRelatedData([principalId]);
}
```

---

## Next Steps

1. **Run Step 1** - Add logging to see what IDs are tracked
2. **Run the test** - Capture full output
3. **Check the logs** - Look for the principal email
4. **Determine the cause** - Is it tracked? Did deletion fail? What error?
5. **Apply the fix** - Based on what you find

The enhanced logging will show exactly what's happening with this principal.
