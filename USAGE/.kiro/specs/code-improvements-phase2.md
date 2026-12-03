---
title: Code Review - Phase 2 Improvements
date: 2026-01-23
status: draft
---

# Code Review - Phase 2 Improvements

## Executive Summary

This document outlines additional improvements identified after implementing memory leak fixes and error handling.

**Completed:**
- ✅ Memory leaks & resource management
- ✅ Inconsistent error handling

**Remaining Priority Issues:**
- 🔴 Deprecated dependencies
- 🟡 Race conditions in tests
- 🟡 Code duplication
- 🟢 Magic numbers & strings
- 🟢 Missing input validation

---

## 🔴 Critical: Deprecated Dependencies

### Issue: Using Deprecated `faker@4.1.0`

**Location:** `package.json`, `helpers/common_libs/index.js`, test files

**Current:**
```javascript
const faker = require('faker'); // v4.1.0 - deprecated
const correlationId = faker.random.uuid();
```

**Problem:**
- Package is deprecated and unmaintained
- Security vulnerabilities
- Missing new features

**Recommendation:**
```bash
npm uninstall faker
npm install @faker-js/faker@latest
```

**Migration:**
```javascript
// helpers/common_libs/index.js
// OLD
const faker = require('faker');

// NEW
const { faker } = require('@faker-js/faker');

// Usage remains the same
const correlationId = faker.string.uuid(); // Note: API changed slightly
```

**Files to Update:**
- `helpers/common_libs/index.js`
- `helpers/aws/sqs.js`
- All test files using faker

---

## 🟡 High: Race Conditions in Tests

### Issue: Hard-coded Delays

**Location:** `test/USAGE/usagesummary.js`

**Current:**
```javascript
await delay(240000); // 4 minute hard wait
const result2 = await iris.getJob({ jobId })
```

**Problems:**
- Wastes time if job completes early
- May fail if job takes longer
- Flaky tests
- Slow CI/CD pipeline

**Recommendation - Create Polling Utility:**

```javascript
// helpers/polling.js
const { TimeoutError } = require('./errors');
const logger = require('./logger');

/**
 * Polls a condition until it's met or timeout
 * @param {Function} conditionFn - Function that returns true when condition is met
 * @param {Object} options - Polling options
 * @returns {Promise<any>} Result from conditionFn
 */
async function pollUntil(conditionFn, options = {}) {
  const {
    interval = 5000,
    timeout = 300000,
    errorMessage = 'Polling timed out',
    onPoll = null
  } = options;

  const startTime = Date.now();
  let attempts = 0;

  while (Date.now() - startTime < timeout) {
    attempts++;
    
    try {
      const result = await conditionFn();
      
      if (result) {
        logger.info(`Polling succeeded after ${attempts} attempts`, {
          duration: Date.now() - startTime,
          attempts
        });
        return result;
      }
    } catch (error) {
      logger.debug(`Polling attempt ${attempts} failed`, { error: error.message });
    }

    if (onPoll) {
      await onPoll(attempts);
    }

    await new Promise(resolve => setTimeout(resolve, interval));
  }

  throw new TimeoutError(
    errorMessage,
    timeout,
    null,
    { attempts, duration: Date.now() - startTime }
  );
}

module.exports = { pollUntil };
```

**Usage in Tests:**

```javascript
const { pollUntil } = require('../../helpers/polling');

// OLD
await delay(240000);
const result2 = await iris.getJob({ jobId })

// NEW
const result2 = await pollUntil(
  async () => {
    const job = await iris.getJob({ jobId });
    
    if (job.body.status === 'COMPLETED') {
      return job;
    }
    
    if (job.body.status === 'FAILED') {
      throw new Error(`Job ${jobId} failed`);
    }
    
    return null; // Continue polling
  },
  {
    interval: 10000, // Check every 10 seconds
    timeout: 300000, // 5 minute max
    errorMessage: `Job ${jobId} did not complete in time`,
    onPoll: (attempts) => {
      logger.debug(`Waiting for job completion, attempt ${attempts}`);
    }
  }
);
```

**Benefits:**
- Faster test execution (completes as soon as ready)
- More reliable (handles variable timing)
- Better logging
- Configurable timeouts

---

## 🟡 High: Code Duplication

### Issue 1: Repeated Auth Header Logic

**Location:** `helpers/apis/USAGE.js` and other API classes

**Current:**
```javascript
// Repeated in every method
headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders
```

**Recommendation - Create Base API Class:**

```javascript
// helpers/apis/BaseAPI.js
const { request } = require('../http');
const { config, format } = require('../common_libs');
const { ValidationError } = require('../errors');

class BaseAPI {
  constructor(baseUrlConfigPath) {
    this.baseUrl = config.get(baseUrlConfigPath);
  }

  static getAuthHeader() {
    const token = config.get('apis.jwt.access_token');
    return { authorization: `Bearer ${token}` };
  }

  _buildHeaders(authorized, additionalHeaders = {}) {
    return authorized 
      ? { ...BaseAPI.getAuthHeader(), ...additionalHeaders }
      : additionalHeaders;
  }

  _buildParameters(params) {
    const parameters = {};
    
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        parameters[key] = value;
      }
    });
    
    return Object.keys(parameters).length > 0 ? parameters : undefined;
  }

  async _request({ method, endpoint, parameters, payload, authorized = true, additionalHeaders = {}, allowErrors = false }) {
    return request({
      method,
      url: format(this.baseUrl + endpoint, parameters || {}),
      parameters: this._buildParameters(parameters || {}),
      payload,
      headers: this._buildHeaders(authorized, additionalHeaders),
      allowErrors
    });
  }
}

module.exports = BaseAPI;
```

**Updated USAGE.js:**

```javascript
const BaseAPI = require('./BaseAPI');
const endpoints = require('./endpoints').usage;

class USAGE extends BaseAPI {
  constructor() {
    super('apis.usage_api.baseUrl');
  }

  async getUsageSummary({ page, size, field, order, servicekey, fromDatetime, toDatetime, additionalHeaders, authorized = true, allowErrors = false }) {
    return this._request({
      method: 'GET',
      endpoint: endpoints.usagesummary,
      parameters: {
        servicekey,
        from_date: fromDatetime,
        to_date: toDatetime,
        page,
        size,
        field,
        order
      },
      authorized,
      additionalHeaders,
      allowErrors
    });
  }

  async getUsageSummaryByUsageId({ usageId, additionalHeaders, authorized = true, allowErrors = false }) {
    return this._request({
      method: 'GET',
      endpoint: endpoints.usageusageId,
      parameters: { usage_id: usageId },
      authorized,
      additionalHeaders,
      allowErrors
    });
  }
}

module.exports = USAGE;
```

**Benefits:**
- 50% less code in API classes
- Consistent behavior across all APIs
- Single place to update auth logic
- Easier to add features (retry, caching, etc.)

---

## 🟢 Medium: Magic Numbers & Strings

### Issue: Hard-coded Values Throughout Code

**Current Examples:**
```javascript
expect(response.status).to.equal(200); // Repeated everywhere
result.status_id === 5 // What is 5?
await delay(240000); // What is this number?
```

**Recommendation - Create Constants:**

```javascript
// constants/http.js
module.exports = {
  HTTP_STATUS: {
    OK: 200,
    CREATED: 201,
    ACCEPTED: 202,
    NO_CONTENT: 204,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    INTERNAL_SERVER_ERROR: 500,
    SERVICE_UNAVAILABLE: 503
  },
  
  HTTP_METHODS: {
    GET: 'GET',
    POST: 'POST',
    PUT: 'PUT',
    PATCH: 'PATCH',
    DELETE: 'DELETE'
  }
};

// constants/testrail.js
module.exports = {
  TEST_STATUS: {
    PASSED: 1,
    BLOCKED: 2,
    UNTESTED: 3,
    RETEST: 4,
    FAILED: 5
  }
};

// constants/timeouts.js
module.exports = {
  FAX_PROCESSING: 240000,      // 4 minutes
  JOB_COMPLETION: 300000,       // 5 minutes
  API_REQUEST: 30000,           // 30 seconds
  POLL_INTERVAL: 5000,          // 5 seconds
  SHORT_WAIT: 1000,             // 1 second
  REPORT_GENERATION: 60000      // 1 minute
};

// constants/index.js
module.exports = {
  ...require('./http'),
  ...require('./testrail'),
  ...require('./timeouts')
};
```

**Usage:**
```javascript
const { HTTP_STATUS, TEST_STATUS, TIMEOUTS } = require('../constants');

// In tests
expect(response.status).to.equal(HTTP_STATUS.OK);

// In TestRail helper
if (result.status_id === TEST_STATUS.FAILED) {
  // handle failure
}

// In polling
await pollUntil(condition, { timeout: TIMEOUTS.JOB_COMPLETION });
```

---

## 🟢 Medium: Missing Input Validation

### Issue: No Validation of Inputs

**Location:** All API helper methods

**Current:**
```javascript
async getUsageSummaryByUsageId({ usageId, ... }) {
  // No validation that usageId is valid
  return request({ url: format(endpoint, { usage_id: usageId }) });
}
```

**Recommendation - Create Validators:**

```javascript
// helpers/validators.js
const { validate: isUuid } = require('uuid');
const { ValidationError } = require('./errors');

class Validators {
  static validateRequired(value, fieldName) {
    if (value === undefined || value === null || value === '') {
      throw new ValidationError(
        `${fieldName} is required`,
        fieldName
      );
    }
  }

  static validateUuid(value, fieldName) {
    this.validateRequired(value, fieldName);
    
    if (!isUuid(value)) {
      throw new ValidationError(
        `${fieldName} must be a valid UUID`,
        fieldName,
        null,
        { value }
      );
    }
  }

  static validateDate(value, fieldName) {
    if (value && !(value instanceof Date) && isNaN(Date.parse(value))) {
      throw new ValidationError(
        `${fieldName} must be a valid date`,
        fieldName,
        null,
        { value }
      );
    }
  }

  static validateEnum(value, allowedValues, fieldName) {
    if (value && !allowedValues.includes(value)) {
      throw new ValidationError(
        `${fieldName} must be one of: ${allowedValues.join(', ')}`,
        fieldName,
        null,
        { value, allowedValues }
      );
    }
  }

  static validatePositiveInteger(value, fieldName) {
    if (value !== undefined && (!Number.isInteger(value) || value < 0)) {
      throw new ValidationError(
        `${fieldName} must be a positive integer`,
        fieldName,
        null,
        { value }
      );
    }
  }
}

module.exports = Validators;
```

**Usage in API Methods:**

```javascript
const Validators = require('../validators');

async getUsageSummaryByUsageId({ usageId, additionalHeaders, authorized = true, allowErrors = false }) {
  Validators.validateUuid(usageId, 'usageId');
  
  return this._request({
    method: 'GET',
    endpoint: endpoints.usageusageId,
    parameters: { usage_id: usageId },
    authorized,
    additionalHeaders,
    allowErrors
  });
}

async getUsageSummary({ page, size, servicekey, fromDatetime, toDatetime, ...options }) {
  Validators.validateRequired(servicekey, 'servicekey');
  Validators.validateDate(fromDatetime, 'fromDatetime');
  Validators.validateDate(toDatetime, 'toDatetime');
  Validators.validatePositiveInteger(page, 'page');
  Validators.validatePositiveInteger(size, 'size');
  
  // ... rest of method
}
```

---

## 🟢 Medium: Typos in Code

### Issue: Spelling Errors

**Location:** `helpers/apis/endpoints.js`

```javascript
// TYPO: "delelter" should be "delete"
deleltereport: '/reports/v1/usageSummary/{usageDateValue}'

// TYPO: "messagId" should be "messageId"
usagemessagId: '/usage/message_id/{message_id}'
```

**Fix:**
```javascript
deleteReport: '/reports/v1/usageSummary/{usageDateValue}',
usageMessageId: '/usage/message_id/{message_id}'
```

---

## 🟢 Medium: AWS SDK Inconsistency

### Issue: Mixed AWS SDK Versions

**Current:**
- `helpers/aws/ssm.js` uses AWS SDK v3
- `helpers/aws/cwl.js`, `sqs.js`, `s3.js` use AWS SDK v2

**Recommendation:**
Migrate all to AWS SDK v3 for consistency and better performance.

```javascript
// helpers/aws/cwl.js - Migrated to v3
const { CloudWatchLogsClient, FilterLogEventsCommand } = require('@aws-sdk/client-cloudwatch-logs');
const { ErrorHandler } = require('../errors');

const client = new CloudWatchLogsClient({});

class CWLUtils {
  static async getEvents(params, events = []) {
    const command = new FilterLogEventsCommand(params);
    const response = await client.send(command);
    
    if (response.events?.length) {
      events.push(...response.events);
    }
    
    if (response.nextToken) {
      params.nextToken = response.nextToken;
      return CWLUtils.getEvents(params, events);
    }
    
    return events;
  }

  static async filterLogEvents({ logGroupName, filterPattern, startTime, allowEmpty = false }) {
    return ErrorHandler.handleAwsOperation(
      async () => {
        const params = { logGroupName, filterPattern, startTime };
        const events = await CWLUtils.getEvents(params);

        if (!events.length && !allowEmpty) {
          throw new Error(`No logs found with filter: ${filterPattern}`);
        }
        
        return events;
      },
      'cloudwatch-logs',
      { logGroupName, filterPattern }
    );
  }
}

module.exports = CWLUtils;
```

---

## 🔵 Low: Environment Variable Usage

### Issue: Inconsistent Config Access

**Current:**
```javascript
// Some places use process.env directly
const env = process.env.NODE_ENV;

// Others use config
const env = config.get('env');
```

**Recommendation:**
Always use config module for consistency and testability.

---

## Implementation Roadmap

### Week 1: Critical Issues
- [ ] Update faker to @faker-js/faker
- [ ] Fix all faker usage across codebase
- [ ] Test all affected functionality

### Week 2: High Priority
- [ ] Create polling utility
- [ ] Replace all hard delays with polling
- [ ] Create BaseAPI class
- [ ] Refactor USAGE API to use BaseAPI
- [ ] Refactor other API classes

### Week 3: Medium Priority
- [ ] Create constants files
- [ ] Replace magic numbers/strings
- [ ] Create validators utility
- [ ] Add validation to API methods
- [ ] Fix typos in endpoints
- [ ] Migrate AWS SDK to v3

### Week 4: Testing & Documentation
- [ ] Test all changes
- [ ] Update documentation
- [ ] Create migration guide
- [ ] Code review

---

## Files to Create

1. `helpers/polling.js` - Polling utility
2. `helpers/apis/BaseAPI.js` - Base API class
3. `helpers/validators.js` - Input validators
4. `constants/http.js` - HTTP constants
5. `constants/testrail.js` - TestRail constants
6. `constants/timeouts.js` - Timeout constants
7. `constants/index.js` - Constants barrel export

## Files to Update

1. `package.json` - Update faker dependency
2. `helpers/common_libs/index.js` - Update faker import
3. `helpers/apis/USAGE.js` - Extend BaseAPI, add validation
4. `helpers/apis/ACS.js` - Extend BaseAPI, add validation
5. `helpers/apis/IRIS.js` - Extend BaseAPI, add validation
6. `helpers/apis/endpoints.js` - Fix typos
7. `helpers/aws/cwl.js` - Migrate to SDK v3, add error handling
8. `helpers/aws/sqs.js` - Migrate to SDK v3, add error handling
9. `helpers/aws/s3.js` - Already updated
10. `test/USAGE/usagesummary.js` - Use polling, constants
11. `test/Report/reportusagesummary.js` - Use polling, constants

---

## Benefits Summary

**Performance:**
- Faster test execution (polling vs delays)
- Better resource usage (connection pooling)

**Reliability:**
- Less flaky tests
- Better error handling
- Input validation

**Maintainability:**
- Less code duplication
- Consistent patterns
- Self-documenting constants

**Security:**
- Updated dependencies
- No deprecated packages

---

## Next Review Focus

After Phase 2 completion, review:
1. Test organization and structure
2. TypeScript migration feasibility
3. Configuration validation
4. Performance monitoring
5. CI/CD optimization
