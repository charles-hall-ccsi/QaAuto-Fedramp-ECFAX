# Migration Guide: waitForAPIResponse → waitForJobCompletion

## Overview
The new `waitForJobCompletion()` function replaces the old `waitForAPIResponse()` with smart polling that:
- Polls every 15 seconds instead of fixed 400-second waits
- Completes immediately when job finishes
- Provides real-time logging of job status
- Detects failures early
- Reduces test execution time significantly

## Before (Old Way)
```javascript
const { waitForAPIResponse } = require('../../helpers/utils')

// Fixed 400-second wait (6.67 minutes) regardless of actual completion time
await waitForAPIResponse(400000)

// Manual validation after wait
await validateSendfsSuccess(jobId)
```

## After (New Way)
```javascript
const { waitForJobCompletion } = require('../../helpers/utils')
const iris = new IRIS()

// Smart polling - completes as soon as job finishes
await waitForJobCompletion(iris, jobId)

// No need for separate validation - function handles it
```

## Advanced Usage

### Custom Configuration
```javascript
await waitForJobCompletion(iris, jobId, {
  activity: 'send-fs',           // Activity to monitor
  source: 'send-fs',             // Source to check
  pollInterval: 15000,           // Poll every 15 seconds
  maxWaitTime: 600000            // Timeout after 10 minutes
})
```

### Different Activity
```javascript
// Monitor a different activity
await waitForJobCompletion(iris, jobId, {
  activity: 'process-fax',
  source: 'inbound-processor'
})
```

### Faster Polling
```javascript
// Poll more frequently for time-sensitive operations
await waitForJobCompletion(iris, jobId, {
  pollInterval: 5000  // Poll every 5 seconds
})
```

### Error Handling
```javascript
try {
  await waitForJobCompletion(iris, jobId)
  console.log('Job completed successfully')
} catch (error) {
  console.error('Job failed:', error.message)
  // Handle failure appropriately
}
```

## Benefits

1. **Faster Tests**: Jobs that complete in 30 seconds don't wait 400 seconds
2. **Real-time Feedback**: See job status updates every 15 seconds
3. **Early Failure Detection**: Know immediately if job fails
4. **Better Logging**: Detailed status information in logs
5. **Configurable**: Adjust polling interval and timeout as needed

## Migration Steps

1. Import the new function:
   ```javascript
   const { waitForJobCompletion } = require('../../helpers/utils')
   ```

2. Replace `waitForAPIResponse()` calls:
   ```javascript
   // OLD
   await waitForAPIResponse(400000)
   await validateSendfsSuccess(jobId)
   
   // NEW
   await waitForJobCompletion(iris, jobId)
   ```

3. Remove manual validation if using `validateSendfsSuccess()` pattern

4. Test your changes

## Deprecation Notice

`waitForAPIResponse()` is now deprecated and will log warnings when used. It will be removed in a future version. Please migrate to `waitForJobCompletion()` as soon as possible.
