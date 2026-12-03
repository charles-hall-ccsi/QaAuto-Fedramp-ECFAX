# Logging Level Improvements

## Issue

Error messages were appearing in logs even when tests passed successfully:

```
[ERROR] Failed to get Notify auth header
[ERROR] Failed to get cached Notify auth header
[ERROR] Failed to get Notify info
```

**Problem**: These errors appeared even though:
1. The test passed successfully
2. The Notify API is optional (not all environments have it configured)
3. The error was caught and handled gracefully

**Impact**: Confusing logs that make it appear something is broken when it's not.

---

## Root Cause

The NOTIFY helper class was logging all errors at ERROR level, even configuration errors for optional services:

```javascript
static async getAuthHeader () {
  try {
    const token = await config.get('apis.access_token')
    if (!token) {
      throw new Error('Notify API access token not configured');
    }
    return { Authorization: `Bearer ${token}` };
  } catch (error) {
    logger.error('Failed to get Notify auth header', { error: error.message });
    throw error;
  }
}
```

**Issue**: Missing configuration is logged as ERROR, but it's actually expected behavior when the service is optional.

---

## Solution

Implemented intelligent logging that distinguishes between:
1. **Configuration errors** (expected, log at DEBUG level)
2. **Runtime errors** (unexpected, log at ERROR level)

### Implementation

**Step 1: Mark Configuration Errors**
```javascript
if (!token) {
  const error = new Error('Notify API access token not configured');
  error.isConfigError = true; // Mark as config error
  throw error;
}
```

**Step 2: Log at Appropriate Level**
```javascript
catch (error) {
  // Only log as error if it's not a configuration issue
  if (error.isConfigError) {
    logger.debug('Notify API access token not configured');
  } else {
    logger.error('Failed to get Notify auth header', { error: error.message });
  }
  throw error;
}
```

---

## Changes Made

### helpers/apis/NOTIFY.js

**Before:**
```javascript
static async getAuthHeader () {
  try {
    const token = await config.get('apis.access_token')
    if (!token) {
      throw new Error('Notify API access token not configured');
    }
    return { Authorization: `Bearer ${token}` };
  } catch (error) {
    logger.error('Failed to get Notify auth header', { error: error.message });
    throw error;
  }
}
```

**After:**
```javascript
static async getAuthHeader () {
  try {
    const token = await config.get('apis.access_token')
    if (!token) {
      const error = new Error('Notify API access token not configured');
      error.isConfigError = true; // Mark as config error
      throw error;
    }
    return { Authorization: `Bearer ${token}` };
  } catch (error) {
    // Only log as error if it's not a configuration issue
    if (error.isConfigError) {
      logger.debug('Notify API access token not configured');
    } else {
      logger.error('Failed to get Notify auth header', { error: error.message });
    }
    throw error;
  }
}
```

Applied same pattern to:
- `authHeader()` method
- `getNotifyInfo()` method

---

## Log Level Guidelines

### When to Use Each Level

#### ERROR - Critical Issues
```javascript
logger.error('Database connection failed', { error: error.message });
logger.error('API request failed after retries', { url, attempts: 3 });
logger.error('Unexpected runtime error', { error: error.stack });
```

**Use for:**
- Unexpected failures
- Runtime errors
- Service unavailability (when service is required)
- Data corruption
- Security issues

#### WARN - Concerning but Non-Critical
```javascript
logger.warn('Retry attempt 2 of 3', { operation: 'sendMessage' });
logger.warn('Deprecated API used', { endpoint: '/old-api' });
logger.warn('Performance threshold exceeded', { duration: 5000 });
```

**Use for:**
- Degraded performance
- Deprecated features
- Retry attempts
- Approaching limits
- Non-critical failures

#### INFO - Normal Operations
```javascript
logger.info('Test suite started', { environment: 'gctest' });
logger.info('Message sent successfully', { queueUrl });
logger.info('Configuration loaded', { profile: 'production' });
```

**Use for:**
- Normal operations
- Successful completions
- State changes
- Milestones

#### DEBUG - Detailed Information
```javascript
logger.debug('Optional service not configured', { service: 'notify' });
logger.debug('Cache hit', { key: 'auth-token' });
logger.debug('Request parameters', { params });
```

**Use for:**
- Configuration details
- Optional features unavailable
- Cache operations
- Detailed flow information
- Development debugging

---

## Benefits

### 1. Cleaner Production Logs

**Before:**
```
[2026-02-25 12:45:42.205] ERROR: Failed to get Notify auth header
[2026-02-25 12:45:42.205] ERROR: Failed to get cached Notify auth header
[2026-02-25 12:45:42.205] ERROR: Failed to get Notify info
Test result: PASSED
```

**After:**
```
Test result: PASSED
```

(Debug messages only visible when LOG_LEVEL=debug)

### 2. Accurate Error Reporting

- **ERROR logs** = Actual problems that need attention
- **DEBUG logs** = Expected behavior for optional features
- **No false alarms** = Easier to spot real issues

### 3. Better Monitoring

When monitoring production:
- ERROR count = Real issues
- WARN count = Things to watch
- INFO count = Activity level
- DEBUG = Troubleshooting only

### 4. Easier Troubleshooting

**Production (LOG_LEVEL=info):**
```
[INFO] Test suite started
[INFO] 45 tests passed
```

**Development (LOG_LEVEL=debug):**
```
[INFO] Test suite started
[DEBUG] Notify API access token not configured
[DEBUG] Using test data fixtures
[INFO] 45 tests passed
```

---

## Configuration

### Set Log Level

**Environment Variable:**
```bash
LOG_LEVEL=debug npm run smoke
```

**In Code:**
```javascript
logger.level = 'debug';
```

**In Config:**
```javascript
// config/default.js
module.exports = {
  logging: {
    level: process.env.LOG_LEVEL || 'info'
  }
}
```

### Log Levels (in order)

1. **error** - Only critical errors
2. **warn** - Errors + warnings
3. **info** - Errors + warnings + info (default)
4. **debug** - Everything (verbose)

---

## Pattern for Other Services

Apply this pattern to other optional services:

```javascript
async getOptionalServiceData() {
  try {
    const config = await this.getConfig();
    if (!config) {
      const error = new Error('Service not configured');
      error.isConfigError = true;
      throw error;
    }
    return await this.fetchData(config);
  } catch (error) {
    if (error.isConfigError) {
      logger.debug('Optional service not configured');
    } else {
      logger.error('Failed to get service data', { error: error.message });
    }
    throw error;
  }
}
```

**Key Points:**
1. Mark configuration errors with `error.isConfigError = true`
2. Check flag before logging
3. Use DEBUG for config errors, ERROR for runtime errors
4. Still throw the error (let caller handle it)

---

## Testing

### Test 1: Without Notify API Configured

```bash
# Don't set NOTIFICATION_NOTIFY_ACCESS_TOKEN
npm run smoke
```

**Expected:**
- ✅ Tests pass
- ✅ No ERROR logs about Notify API
- ✅ Clean output

**With DEBUG enabled:**
```bash
LOG_LEVEL=debug npm run smoke
```

**Expected:**
- ✅ Tests pass
- ✅ DEBUG log: "Notify API access token not configured"
- ✅ Clear it's expected behavior

### Test 2: With Notify API Configured

```bash
# Set token in config
NOTIFICATION_NOTIFY_ACCESS_TOKEN=your-token npm run smoke
```

**Expected:**
- ✅ Tests pass
- ✅ Application version in summary
- ✅ No errors or debug messages

### Test 3: With Notify API Down

```bash
# Token configured but API unavailable
npm run smoke
```

**Expected:**
- ✅ Tests pass
- ✅ ERROR log for actual API failure (not config)
- ✅ Summary shows without app version

---

## Related Improvements

This complements other logging improvements:

1. **Error Handling** - All errors caught and logged appropriately
2. **Configuration** - Graceful handling of missing optional config
3. **Test Summary** - Resilient to missing services
4. **AWS SDK** - No deprecation warnings cluttering logs

---

## Best Practices

### 1. Log at the Right Level

```javascript
// ❌ Bad: Everything as ERROR
logger.error('Config not found');
logger.error('Cache miss');
logger.error('Optional feature disabled');

// ✅ Good: Appropriate levels
logger.debug('Config not found');
logger.debug('Cache miss');
logger.info('Optional feature disabled');
```

### 2. Include Context

```javascript
// ❌ Bad: No context
logger.error('Failed');

// ✅ Good: Helpful context
logger.error('Failed to send SQS message', { 
  queueUrl, 
  messageId, 
  error: error.message 
});
```

### 3. Don't Log Sensitive Data

```javascript
// ❌ Bad: Logs password
logger.debug('Auth attempt', { username, password });

// ✅ Good: Masks sensitive data
logger.debug('Auth attempt', { username, password: '***' });
```

### 4. Use Structured Logging

```javascript
// ❌ Bad: String concatenation
logger.info('User ' + userId + ' logged in from ' + ip);

// ✅ Good: Structured data
logger.info('User logged in', { userId, ip });
```

---

## Summary

✅ **Fixed**: Error logs no longer appear for optional services
✅ **Improved**: Intelligent logging based on error type
✅ **Enhanced**: Clear distinction between config and runtime errors
✅ **Maintained**: All error information still available at DEBUG level

**Impact**: Cleaner logs, easier monitoring, better developer experience

---

## Files Modified

- `helpers/apis/NOTIFY.js` - Intelligent error logging
- `test/globalHooks.js` - Graceful handling of optional API (previous fix)

## Related Documentation

- **ERROR_HANDLING_IMPROVEMENTS.md** - Comprehensive error handling
- **TEST_SUMMARY_FIX.md** - Test summary improvements
- **CONFIGURATION_FIX.md** - Configuration handling
