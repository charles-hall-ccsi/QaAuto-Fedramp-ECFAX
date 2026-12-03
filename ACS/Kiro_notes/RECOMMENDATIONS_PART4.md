# Code Review Recommendations - Part 4

## 📊 CODE QUALITY IMPROVEMENTS

### 11. Add Unit Tests for Helpers

**Current:** No unit tests for utility functions

**Recommendation:**
Create `test/unit/helpers/` directory:

```javascript
// test/unit/helpers/utils.test.js
const { expect } = require('chai');
const { randomCase, obfuscateSensitiveData } = require('../../../helpers/utils');

describe('Utils', () => {
  describe('randomCase', () => {
    it('should return string with same length', () => {
      const result = randomCase('hello');
      expect(result).to.have.lengthOf(5);
    });
    
    it('should contain same characters', () => {
      const result = randomCase('abc').toLowerCase();
      expect(result).to.equal('abc');
    });
  });
  
  describe('obfuscateSensitiveData', () => {
    it('should mask access_token', () => {
      const obj = { access_token: '1234567890abcdef' };
      const result = obfuscateSensitiveData(obj);
      expect(result).to.include('**********');
      expect(result).to.include('abcdef');
    });
  });
});
```

**Coverage Target:** 80%+

**Effort:** 12 hours  
**Risk:** Low

---

### 12. Implement Structured Logging

**Current:** Mix of console.log and logger

**Recommendation:**
Standardize on structured logging:

```javascript
// helpers/logger.js - Add context
const logger = pino({
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: !process.env.SUITE_TAG,
      translateTime: 'SYS:standard'
    }
  },
  base: {
    env: process.env.NODE_ENV,
    version: require('../package.json').version
  }
});

// Usage with context
logger.info({
  test: 'C55703',
  endpoint: 'POST /accounts',
  duration: 1234
}, 'Test completed successfully');
```

**Benefits:**
- Better log analysis
- Easier debugging
- Structured data for log aggregation

**Effort:** 4 hours  
**Risk:** Low

---

### 13. Add Pre-commit Hooks

**Current:** Husky configured but not fully utilized

**Recommendation:**
Update `.husky/pre-commit`:

```bash
#!/bin/sh
. "$(dirname "$0")/_/husky.sh"

# Run linter
npm run lint-repair

# Check for secrets
if command -v gitleaks &> /dev/null; then
  gitleaks detect --no-git --verbose
fi

# Check for large files
find . -type f -size +5M | grep -v node_modules && exit 1

# Run unit tests (fast)
npm run test:unit
```

**Effort:** 2 hours  
**Risk:** Low

---

### 14. Improve Error Messages

**Current:** Generic error messages

**Recommendation:**
Add context to errors:

```javascript
// Before
throw new Error(e);

// After
throw new Error(`Failed to create account: ${e.message}`, { 
  cause: e,
  context: { tenantId, parentId }
});

// In tests
try {
  await acsAPI.postAccount({ payload });
} catch (error) {
  logger.error({
    test: this.test.title,
    error: error.message,
    context: error.context
  }, 'Test failed');
  throw error;
}
```

**Effort:** 6 hours  
**Risk:** Low

---
