# Intelligent Polling Migration Guide

## Overview

The framework now includes intelligent polling that checks job status periodically instead of waiting for a fixed duration. This significantly reduces test execution time.

## Migration from Old to New

### Old Pattern (Deprecated)

```javascript
it('Test case', async function () {
    const res = await metadata(metadataJsonContent, validPdf);
    const jobId = res.body.job_id;
    
    await consoleWait();
    await waitForAPIResponse(400000); // Always waits 6.6 minutes!
    
    response = await getJobInfodata(jobId);
    expect(response.body.metadata.workflow_state).to.equal('COMPLETE');
});
```

**Problems:**
- Always waits full 400 seconds even if job completes in 30 seconds
- No feedback during wait
- No early failure detection

### New Pattern (Recommended)

```javascript
it('Test case', async function () {
    const res = await metadata(metadataJsonContent, validPdf);
    const jobId = res.body.job_id;
    
    // Polls every 5 seconds, completes as soon as job is done
    response = await waitForJobCompletion(
        getJobInfodata,
        jobId,
        400000,  // max wait: 400 seconds
        5000     // poll interval: 5 seconds
    );
    
    expect(response.body.metadata.workflow_state).to.equal('COMPLETE');
});
```

**Benefits:**
- Completes immediately when job finishes
- Logs progress during polling
- Detects failures early
- Throws clear error on timeout

## API Reference

### waitForJobCompletion

```javascript
waitForJobCompletion(getJobFn, jobId, maxWaitTime, pollInterval)
```

**Parameters:**
- `getJobFn` (Function): Function that fetches job status. Should accept jobId and return response with `body.metadata.workflow_state`
- `jobId` (String): The job ID to poll
- `maxWaitTime` (Number, optional): Maximum time to wait in milliseconds. Default: 400000 (6.6 minutes)
- `pollInterval` (Number, optional): How often to check status in milliseconds. Default: 5000 (5 seconds)

**Returns:**
- Promise that resolves with the job response when complete

**Throws:**
- Error if job doesn't complete within maxWaitTime

**Completed States:**
- `COMPLETE` - Job finished successfully
- `FAILED` - Job failed
- `ERROR` - Job encountered an error

### Example Usage Patterns

#### Basic Usage

```javascript
const response = await waitForJobCompletion(getJobInfodata, jobId);
```

#### Custom Timeout

```javascript
// Wait up to 10 minutes
const response = await waitForJobCompletion(
    getJobInfodata,
    jobId,
    600000
);
```

#### Custom Poll Interval

```javascript
// Check every 2 seconds
const response = await waitForJobCompletion(
    getJobInfodata,
    jobId,
    400000,
    2000
);
```

#### With Error Handling

```javascript
try {
    const response = await waitForJobCompletion(getJobInfodata, jobId);
    expect(response.body.metadata.workflow_state).to.equal('COMPLETE');
} catch (error) {
    console.error(`Job ${jobId} failed: ${error.message}`);
    throw error;
}
```

## Migration Checklist

When updating tests to use intelligent polling:

- [ ] Replace `await consoleWait()` + `await waitForAPIResponse()` with `await waitForJobCompletion()`
- [ ] Pass the correct job fetching function (usually `getJobInfodata`)
- [ ] Pass the job ID
- [ ] Adjust timeout if needed (default 400s is usually fine)
- [ ] Adjust poll interval if needed (default 5s is usually fine)
- [ ] Remove the separate `response = await getJobInfodata(jobId)` call (waitForJobCompletion returns the response)
- [ ] Test the updated test case

## Performance Impact

### Before (Fixed Wait)

```
Test 1: 400 seconds (job completed in 45s, wasted 355s)
Test 2: 400 seconds (job completed in 120s, wasted 280s)
Test 3: 400 seconds (job completed in 30s, wasted 370s)
Total: 1200 seconds (20 minutes)
```

### After (Intelligent Polling)

```
Test 1: 45 seconds
Test 2: 120 seconds
Test 3: 30 seconds
Total: 195 seconds (3.25 minutes)
```

**Time Saved: 83.75%**

## Logging Output

The intelligent polling provides helpful logs:

```
Waiting for job abc-123 to complete (max wait: 400s, poll interval: 5s)
Job abc-123 status: PROCESSING - continuing to poll...
Job abc-123 status: PROCESSING - continuing to poll...
Job abc-123 completed with state: COMPLETE (took 47.3s)
```

## Backward Compatibility

The old `waitForAPIResponse` function is still available but deprecated. It will log a warning:

```
Using deprecated waitForAPIResponse with fixed wait of 400s. Consider using waitForJobCompletion instead.
```

## Best Practices

1. **Use intelligent polling for all job-based tests** - It's faster and more reliable
2. **Keep default poll interval (5s)** - Good balance between responsiveness and API load
3. **Adjust timeout based on expected job duration** - Use shorter timeouts for quick jobs
4. **Don't poll too frequently** - Intervals under 2 seconds may overload the API
5. **Log job IDs** - Makes debugging easier when tests fail

## Common Pitfalls

### ❌ Wrong: Polling too frequently
```javascript
await waitForJobCompletion(getJobInfodata, jobId, 400000, 500); // 0.5s interval
```

### ✅ Right: Reasonable poll interval
```javascript
await waitForJobCompletion(getJobInfodata, jobId, 400000, 5000); // 5s interval
```

### ❌ Wrong: Still using old pattern
```javascript
await waitForAPIResponse(400000);
response = await getJobInfodata(jobId);
```

### ✅ Right: Using intelligent polling
```javascript
response = await waitForJobCompletion(getJobInfodata, jobId);
```

## Questions?

If you have questions about migrating to intelligent polling, please:
1. Check this guide
2. Look at updated test examples in `test/IRIS/IRISSEND.js`
3. Ask the team in Slack
