# Quick Start: Polling Implementation

## What Changed?

Hard-coded delays replaced with intelligent polling for IRIS job status checks.

## Before vs After

### Before (Slow):
```javascript
console.log("***** Wait 4 minutes for IRIS send-fs to complete... *****")
await delay(240000)  // Always waits 4 minutes
const result = await iris.getJob({jobId})
```

### After (Fast):
```javascript
console.log("***** Polling for IRIS send-fs to complete... *****")
const result = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)
// Returns as soon as job completes (checks every 10 seconds)
```

## How It Works

1. **Checks every 10 seconds** instead of waiting full timeout
2. **Returns immediately** when job status is "COMPLETE"
3. **Logs progress** so you can see what's happening
4. **Times out after 5 minutes** (configurable) if job doesn't complete

## Import Required

Add to your test file imports:
```javascript
const { pollJobStatus } = require('../../helpers/utils')
```

## Important: Log Propagation Delay

After a job completes, logs take time to propagate to OpenSearch (typically 30-60 seconds). If your test queries OpenSearch immediately after polling completes, you need to add a delay:

```javascript
// Poll for job completion
const result = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)

// Wait for logs to propagate to OpenSearch
console.log("***** Waiting for logs to propagate to OpenSearch... *****")
await delay(60000)

// Now query OpenSearch
const logs = await opensearch.getMessagesDashboard({queryBody: payload})
```

**When to add this delay:**
- ✅ Add delay if test queries OpenSearch immediately after polling
- ✅ Add delay if test validates notification logs
- ❌ No delay needed if test uses `waitUntil` to poll for data
- ❌ No delay needed if test doesn't query logs

## Usage Examples

### Basic Usage (Default: 5 min timeout, 10 sec interval):
```javascript
const result = await pollJobStatus(() => iris.getJob({jobId}))
```

### Custom Timeout (10 minutes):
```javascript
const result = await pollJobStatus(() => iris.getJob({jobId}), 600000, 10000)
```

### Faster Polling (5 second interval):
```javascript
const result = await pollJobStatus(() => iris.getJob({jobId}), 300000, 5000)
```

## What You'll See in Logs

```
[2026-02-25 12:00:00] DEBUG: Job status check attempt 1: PROCESSING (elapsed: 10s)
[2026-02-25 12:00:10] DEBUG: Job status check attempt 2: PROCESSING (elapsed: 20s)
[2026-02-25 12:00:20] DEBUG: Job status check attempt 3: COMPLETE (elapsed: 30s)
[2026-02-25 12:00:20] INFO: Job completed successfully after 30s (3 attempts)
```

## Performance Gains

| Job Duration | Old Wait Time | New Wait Time | Speedup |
|--------------|---------------|---------------|---------|
| 30 seconds   | 180 seconds   | 30 seconds    | 6x      |
| 60 seconds   | 180 seconds   | 60 seconds    | 3x      |
| 90 seconds   | 240 seconds   | 90 seconds    | 2.7x    |
| 120 seconds  | 240 seconds   | 120 seconds   | 2x      |

## Error Handling

The function handles these scenarios:
- **Job fails:** Throws error with status
- **Timeout:** Throws error after max timeout
- **Network errors:** Retries until timeout
- **Invalid response:** Retries until timeout

## Files Updated

17 test files updated with 21 total replacements:
- `01_IRIS_INBOUND_OUTBOUND.js`
- `eapi_inbound_outbound.js`
- `EMAIL0_WEBHOOK0.js`
- `EMAIL1_WEBHOOK0.js`
- `EXTERNAL_EMAIL_ADDRESS.js`
- `FAILED_FAXES.js` (2x)
- `FAILED_FAX_E07.js`
- `HMAC.js` (2x)
- `MULTI_FILEATTACH.js`
- `multiple_dids_at_once.js`
- `principals_different_timezone.js`
- `principals_multiple_subscription_one.js`
- `principal_notification_disabled.js`
- `principal_single_subscriptions_many.js`
- `principal_user_service_same_subscription.js`
- `send_empty_faxes.js` (4x)

## Run Tests

```bash
npm run smoke
```

## Troubleshooting

### Tests timing out?
Increase the timeout:
```javascript
await pollJobStatus(() => iris.getJob({jobId}), 600000, 10000)  // 10 minutes
```

### Want more frequent checks?
Decrease the interval:
```javascript
await pollJobStatus(() => iris.getJob({jobId}), 300000, 5000)  // Check every 5 seconds
```

### Need to see more logs?
Set log level to DEBUG in your config.

## Questions?

See full documentation in `POLLING_IMPLEMENTATION.md`
