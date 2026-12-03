# Code Review Recommendations - Part 2

## 🟠 MEDIUM PRIORITY (Next 2-4 Weeks)

### 4. Implement Environment Variable Validation

**Current Issue:** No validation of required env vars at startup

**Recommendation:**
Create `helpers/env-validator.js`:
```javascript
const requiredVars = {
  NODE_ENV: ['gcdev', 'gctest', 'gcpreprod', 'gcprod'],
  JWT: 'string',
  AWS_PROFILE: 'string'
};

function validateEnv() {
  const errors = [];
  
  Object.entries(requiredVars).forEach(([key, validator]) => {
    const value = process.env[key];
    
    if (!value) {
      errors.push(`Missing required env var: ${key}`);
    } else if (Array.isArray(validator) && !validator.includes(value)) {
      errors.push(`Invalid ${key}: must be one of ${validator.join(', ')}`);
    }
  });
  
  if (errors.length > 0) {
    throw new Error(`Environment validation failed:\n${errors.join('\n')}`);
  }
}

module.exports = { validateEnv };
```

Call in `test/globalHooks.js` before tests run.

**Effort:** 2 hours  
**Risk:** Low

---

### 5. Add Request Retry Logic

**Current Issue:** No automatic retry for transient failures

**Recommendation:**
Update `helpers/http.js`:
```javascript
const retry = require('async-retry');

async function request(options) {
  return retry(async (bail) => {
    try {
      return await makeRequest(options);
    } catch (error) {
      // Don't retry 4xx errors (client errors)
      if (error.status >= 400 && error.status < 500) {
        bail(error);
      }
      throw error;
    }
  }, {
    retries: 3,
    minTimeout: 1000,
    maxTimeout: 5000
  });
}
```

**Benefits:**
- Handles transient network issues
- Reduces flaky test failures
- Configurable retry strategy

**Effort:** 3 hours  
**Risk:** Low

---

### 6. Implement Test Data Cleanup Manager

**Current Issue:** Test data tracked in arrays, cleanup scattered

**Recommendation:**
Create `helpers/test-data-manager.js`:
```javascript
class TestDataManager {
  constructor() {
    this.resources = new Map();
  }

  track(type, id, cleanupFn) {
    if (!this.resources.has(type)) {
      this.resources.set(type, []);
    }
    this.resources.get(type).push({ id, cleanupFn });
  }

  async cleanup() {
    const types = Array.from(this.resources.keys()).reverse();
    
    for (const type of types) {
      const items = this.resources.get(type);
      logger.info(`Cleaning up ${items.length} ${type}(s)`);
      
      await Promise.allSettled(
        items.map(item => item.cleanupFn(item.id))
      );
    }
    
    this.resources.clear();
  }
}
```

**Usage:**
```javascript
const tdm = new TestDataManager();

// Track created resources
const account = await acsAPI.postAccount();
tdm.track('account', account.body.account_id, 
  (id) => acsAPI.deleteAccount({ accountId: id }));

// Cleanup in afterAll
after(async () => {
  await tdm.cleanup();
});
```

**Effort:** 4 hours  
**Risk:** Low

---
