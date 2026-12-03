# Polling Implementation for IRIS Job Status

## Summary

Replaced hard-coded delays (180-360 seconds) with intelligent polling for IRIS job status checks across all test files. This significantly speeds up test execution by checking job completion status every 10 seconds instead of waiting for a fixed duration.

## Changes Made

### 1. New Utility Function (`helpers/utils.js`)

Added `pollJobStatus()` function that:
- Polls IRIS job status every 10 seconds (configurable)
- Returns immediately when job completes (instead of waiting full timeout)
- Provides detailed logging of polling attempts and elapsed time
- Handles errors gracefully with retry logic
- Default timeout: 300 seconds (5 minutes)
- Default check interval: 10 seconds

**Key Benefits:**
- Tests complete faster when jobs finish early
- Better visibility with progress logging
- More reliable error handling
- Configurable timeouts and intervals

### 2. Updated Test Files (17 files)

Replaced `await delay(180000-360000)` + `iris.getJob()` pattern with `pollJobStatus()`:

1. `test/NOTIFICATIONSERVICES/01_IRIS_INBOUND_OUTBOUND.js`
2. `test/NOTIFICATIONSERVICES/eapi_inbound_outbound.js`
3. `test/NOTIFICATIONSERVICES/EMAIL0_WEBHOOK0.js`
4. `test/NOTIFICATIONSERVICES/EMAIL1_WEBHOOK0.js`
5. `test/NOTIFICATIONSERVICES/EXTERNAL_EMAIL_ADDRESS.js`
6. `test/NOTIFICATIONSERVICES/FAILED_FAXES.js` (2 instances)
7. `test/NOTIFICATIONSERVICES/FAILED_FAX_E07.js`
8. `test/NOTIFICATIONSERVICES/HMAC.js` (2 instances)
9. `test/NOTIFICATIONSERVICES/MULTI_FILEATTACH.js`
10. `test/NOTIFICATIONSERVICES/multiple_dids_at_once.js`
11. `test/NOTIFICATIONSERVICES/principals_different_timezone.js`
12. `test/NOTIFICATIONSERVICES/principals_multiple_subscription_one.js`
13. `test/NOTIFICATIONSERVICES/principal_notification_disabled.js`
14. `test/NOTIFICATIONSERVICES/principal_single_subscriptions_many.js`
15. `test/NOTIFICATIONSERVICES/principal_user_service_same_subscription.js`
16. `test/NOTIFICATIONSERVICES/send_empty_faxes.js` (4 instances)

**Total replacements:** 21 hard-coded delays converted to intelligent polling

### 3. Preserved Delays

The following delays were intentionally kept as they serve different purposes:
- `test/NOTIFICATIONSERVICES/fstor_outbound.js` - Waiting for log propagation (60s, 6s)
- `test/NOTIFICATIONSERVICES/fstor_inbound.js` - Waiting for log propagation (60s, 100s)
- `test/NOTIFICATIONSERVICES/01_IRIS_INBOUND_OUTBOUND.js` - Waiting for log propagation (60s)

These delays wait for logs to appear in OpenSearch, not for job completion, so polling wouldn't be appropriate.

## Usage Example

### Before:
```javascript
console.log("***** Wait 4 minutes for IRIS send-fs to complete... *****")
await delay(240000)
const result2 = await iris.getJob({jobId})
assert.equal(result2.body.status.activity_state, "COMPLETE")
```

### After:
```javascript
console.log("***** Polling for IRIS send-fs to complete... *****")
const result2 = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)
assert.equal(result2.body.status.activity_state, "COMPLETE")
```

## Performance Impact

### Expected Improvements:
- **Best case:** Jobs completing in 30 seconds now take 30 seconds instead of 180-360 seconds (6-12x faster)
- **Average case:** Jobs completing in 90 seconds now take 90 seconds instead of 180-360 seconds (2-4x faster)
- **Worst case:** Jobs taking full timeout remain the same duration but with better visibility

### Example Scenarios:
- Job completes in 45 seconds: **Old: 180s wait → New: 45s + 60s log delay = 105s** (1.7x faster)
- Job completes in 120 seconds: **Old: 240s wait → New: 120s + 60s log delay = 180s** (1.3x faster)
- Job completes in 30 seconds: **Old: 180s wait → New: 30s + 60s log delay = 90s** (2x faster)

### Important Note: Log Propagation Delay

After a job completes, logs take 30-60 seconds to propagate to OpenSearch. Tests that query OpenSearch immediately after polling need to add a 60-second delay:

```javascript
// Poll for job completion
const result = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)

// Wait for logs to propagate to OpenSearch
console.log("***** Waiting for logs to propagate to OpenSearch... *****")
await delay(60000)

// Now query OpenSearch
const logs = await opensearch.getMessagesDashboard({queryBody: payload})
```

This delay is only needed when:
- ✅ Test queries OpenSearch immediately after polling
- ✅ Test validates notification logs or poller logs
- ❌ Test uses `waitUntil` to poll for data (delay built-in)
- ❌ Test doesn't query logs at all

## Testing Recommendations

1. Run smoke tests to verify polling works correctly:
   ```bash
   npm run smoke
   ```

2. Monitor logs for polling progress messages:
   - "Job status check attempt X: COMPLETE (elapsed: Ys)"
   - "Job completed successfully after Ys (X attempts)"

3. Verify no timeout errors occur for legitimate long-running jobs

4. Check that tests complete faster overall

## Configuration

The polling function accepts these parameters:
- `getJobFn`: Function that returns job status (required)
- `maxTimeout`: Maximum wait time in ms (default: 300000 = 5 minutes)
- `checkInterval`: Time between checks in ms (default: 10000 = 10 seconds)

To adjust timeouts for specific tests, modify the parameters:
```javascript
// Longer timeout for complex jobs
await pollJobStatus(() => iris.getJob({jobId}), 600000, 10000)

// More frequent checks
await pollJobStatus(() => iris.getJob({jobId}), 300000, 5000)
```

## Rollback Plan

If issues arise, the `delay` package is still imported in all files. To rollback:
1. Replace `pollJobStatus()` calls with original `delay()` + `iris.getJob()` pattern
2. Remove `pollJobStatus` from imports
3. Restore original console.log messages

## Files Modified

- `helpers/utils.js` - Added `pollJobStatus()` function
- 17 test files - Updated to use polling instead of fixed delays
- `POLLING_IMPLEMENTATION.md` - This documentation

## Related Tasks

- Task 1-7: Code review, dependency updates, error handling, configuration fixes, AWS SDK migration, test summary fixes, logging improvements
- Task 8: **Polling implementation (current)**


## Update: Support for Expected Failures

### Issue Discovered
Tests that intentionally send invalid faxes (e.g., invalid DID, empty files) were failing because the polling function threw an error when encountering FAILED or ERROR job statuses.

### Solution
Added an optional `allowFailure` parameter to `pollJobStatus()`:

```javascript
const pollJobStatus = async (getJobFn, maxTimeout = 300000, checkInterval = 10000, allowFailure = false)
```

When `allowFailure` is `true`, the function returns the result even if the job status is FAILED or ERROR, allowing tests to examine error details.

### Updated Tests
Tests that expect failures now use `allowFailure = true`:

1. `test/NOTIFICATIONSERVICES/FAILED_FAXES.js` (2 tests)
   - C67427: Invalid file type (E02 error)
   - C66605: Invalid DID (E44 error)

2. `test/NOTIFICATIONSERVICES/FAILED_FAX_E07.js` (1 test)
   - C58968: RAST failure (E48 error)

3. `test/NOTIFICATIONSERVICES/send_empty_faxes.js` (1 test)
   - C85605: Empty file without coverpage (E02 error)

### Usage Examples

**For successful jobs (default behavior):**
```javascript
const result = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)
// Throws error if job fails
```

**For tests expecting failures:**
```javascript
const result = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000, true)
// Returns result even if job fails, allowing test to check error details
assert.equal(result.body.metadata.send_error_status.status, "E44")
```

### Benefits
- ✅ Tests for expected failures now work correctly
- ✅ Error details can be examined and validated
- ✅ Backward compatible (default behavior unchanged)
- ✅ Clear intent when allowing failures

---

*Updated: February 25, 2026 - Added allowFailure parameter*


## Important: Log Propagation Delays

### Issue
With faster polling, jobs complete quickly but logs may not have propagated to OpenSearch yet. Tests that query OpenSearch immediately after job completion may fail with "Log not found" errors.

### Solution
Added 60-second delays in tests that query OpenSearch after job completion:

**Tests Updated:**
1. `test/NOTIFICATIONSERVICES/FAILED_FAXES.js`
   - C67427: Added delay before OpenSearch queries
   - C66605: Added delay before OpenSearch queries

2. `test/NOTIFICATIONSERVICES/FAILED_FAX_E07.js`
   - C58968: Added delay before OpenSearch queries

3. `test/NOTIFICATIONSERVICES/send_empty_faxes.js`
   - C85605: Added delay before OpenSearch queries

### Pattern
```javascript
// Job completes quickly with polling
const resultIris = await iris.getJob({ jobId })

// Verify job error status
assert.equal(resultIris.body.metadata.send_error_status.status, "E44")

// Wait for logs to propagate to OpenSearch
console.log("***** Waiting for logs to propagate to OpenSearch... *****")
await delay(60000)

// Now query OpenSearch
const result = await opensearch.getMessagesDashboard({ queryBody: payload })
```

### Why This Matters
- **Polling makes jobs complete faster** (30-120s instead of 180-360s)
- **OpenSearch indexing takes time** (~60s for logs to be searchable)
- **Old code masked this** - 180-360s delays gave logs time to propagate
- **New code needs explicit delays** - After fast job completion, wait for logs

### Trade-off
While we added 60s delays for log propagation, tests are still faster overall:
- **Old**: 180s delay (job + logs)
- **New**: 30s polling + 60s log delay = 90s total (2x faster)

---

*Updated: February 25, 2026 - Added log propagation delays*
