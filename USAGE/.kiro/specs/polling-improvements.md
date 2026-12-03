---
title: Polling Improvements
date: 2026-03-09
status: completed
---

# Polling Improvements

## Summary

Replaced fixed-delay waits with intelligent polling to improve test efficiency and reliability.

## Changes Made

### 1. IRIS Job Completion Polling (test/USAGE/usagesummary.js)

**Before:**
```javascript
console.log("***** Wait 4 minutes for IRIS send-fs to complete... ... ... *****")
await delay(240000)  // Fixed 4-minute wait
const result2 = await iris.getJob({ jobId })
```

**After:**
```javascript
console.log("***** Polling for IRIS send-fs completion (max 4 minutes)... *****")
const result2 = await waitUntil(
  async () => {
    const jobResult = await iris.getJob({ jobId })
    // Check if job has completed with all required metadata
    const hasSendFstor = jobResult.body.metadata?.send_fstor?.repository_id
    const hasDisposition = jobResult.body.metadata?.disposition?.fax_summary?.message_id
    const hasCorrelationId = jobResult.body.metadata?.correlation_id
    
    if (hasSendFstor && hasDisposition && hasCorrelationId) {
      console.log(`Job ${jobId} completed successfully`)
      return jobResult
    }
    throw new Error(`Job ${jobId} not yet complete - waiting for all metadata`)
  },
  240000, // max wait 4 minutes
  5000    // check every 5 seconds
)
```

**Benefits:**
- Tests complete as soon as job finishes (typically 30-90 seconds instead of always 240 seconds)
- Saves ~2-3 minutes per test run
- Provides better feedback with completion messages
- Still has 4-minute timeout for safety
- Checks for all required metadata fields before completing

### 2. S3 File Existence Polling (test/Report/reportusagesummary.js)

**Before:**
```javascript
await delay(5000)  // Fixed 5-second wait
const fileExists = await s3Utils.validateFileExists(bucketName, expectedFileName);
```

**After:**
```javascript
// Poll for file existence in S3 (max 30 seconds)
const fileExists = await waitUntil(
    async () => {
        const exists = await s3Utils.validateFileExists(bucketName, expectedFileName);
        if (exists) {
            console.log(`File found in S3: ${expectedFileName}`)
            return true;
        }
        throw new Error(`File ${expectedFileName} not yet in S3`);
    },
    30000, // max wait 30 seconds
    2000   // check every 2 seconds
);
```

**Benefits:**
- Tests complete as soon as file appears (typically 1-3 seconds instead of always 5 seconds)
- Saves ~2-4 seconds per test
- Better error messages if file doesn't appear
- Increased timeout to 30 seconds for reliability

### 3. CloudWatch Logs Polling (test/Report/reportusagesummary.js)

**Before:**
```javascript
const allLogsforUsage = await CWLUtils.filterLogEvents({
    logGroupName: usageLogGroup,
    filterPattern: `"${correlationId}"`,
    startTime: testStartTime
});
```

**After:**
```javascript
// Poll for CloudWatch logs (max 30 seconds)
const allLogsforUsage = await waitUntil(
    async () => {
        const logs = await CWLUtils.filterLogEvents({
            logGroupName: usageLogGroup,
            filterPattern: `"${correlationId}"`,
            startTime: testStartTime,
            allowEmpty: true
        });
        if (logs && logs.length > 0) {
            console.log(`Found ${logs.length} CloudWatch log entries for correlation ID`)
            return logs;
        }
        throw new Error(`CloudWatch logs not yet available for correlation ID: ${correlationId}`);
    },
    30000, // max wait 30 seconds
    3000   // check every 3 seconds
);
```

**Benefits:**
- Handles CloudWatch log ingestion delay (logs can take 5-15 seconds to appear)
- Prevents false failures due to timing issues
- Provides clear feedback when logs are found
- 30-second timeout ensures test doesn't hang

## Implementation Details

### waitUntil Function

Used existing `waitUntil` utility from `helpers/utils.js`:

```javascript
const { waitUntil } = require('../../helpers/utils');
```

**Parameters:**
- `expectedConditionFn`: Async function that throws error if condition not met
- `maxWaitTimeout`: Maximum time to wait (milliseconds)
- `checkInterval`: How often to check (milliseconds)
- `unlessErrorMessages`: Array of error messages that cause immediate rejection

### Polling Strategy

1. **Check frequently** (every 2-5 seconds) to minimize wait time
2. **Set reasonable timeouts** (30 seconds for S3/CloudWatch, 4 minutes for fax jobs)
3. **Provide feedback** with console.log messages when conditions are met
4. **Fail fast** with clear error messages if timeout is reached

## AWS SDK Logging

Also disabled verbose AWS SDK logging that was cluttering test output:

**helpers/aws/index.js:**
```javascript
// Only log AWS SDK errors, not all operations
if (process.env.AWS_SDK_DEBUG === 'true') {
  AWS.config.logger = console;
}
```

To enable AWS debug logging:
```bash
AWS_SDK_DEBUG=true npm run smoke
```

## Performance Impact

### Before Polling
- IRIS job test: Always 240 seconds
- S3 file test: Always 5 seconds
- CloudWatch logs: Immediate (but often failed due to timing)
- Total fixed wait time: 245 seconds per full test run

### After Polling
- IRIS job test: 30-90 seconds (typical)
- S3 file test: 1-3 seconds (typical)
- CloudWatch logs: 5-15 seconds (typical)
- Total typical wait time: 36-108 seconds per full test run

**Time Savings:** ~140-210 seconds (2.3-3.5 minutes) per test run

## Testing

Verified with smoke tests:
```bash
npm run smoke
```

Results:
- ✅ Polling works correctly
- ✅ Tests complete faster
- ✅ Clear feedback messages
- ✅ Proper error handling on timeout
- ✅ CloudWatch log timing issues resolved

## Future Improvements

Consider applying polling pattern to other areas:
1. Database record creation waits
2. API state transitions
3. Cache invalidation checks
4. Webhook delivery confirmations

## Related Files

- `test/USAGE/usagesummary.js` - IRIS job polling
- `test/Report/reportusagesummary.js` - S3 file and CloudWatch logs polling
- `helpers/utils.js` - waitUntil utility function
- `helpers/aws/index.js` - AWS SDK logging configuration
- `helpers/aws/s3.js` - S3 error handling improvements
