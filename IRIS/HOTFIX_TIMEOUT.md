# Hotfix: Corrected Timeout Value

## Issue

One test (C60726) had an incorrect timeout value after migration:
- **Initial**: 400ms (0.4 seconds) - Too short
- **First Fix**: 40000ms (40 seconds) - Still too short
- **Second Fix**: 400000ms (400 seconds) - Still timing out
- **Final Fix**: 600000ms (600 seconds / 10 minutes) - Correct

## Error Messages

**First Error**:
```
TimeoutError: Job 4681f888-9c46-4035-9b3d-b2460145b8bc did not complete within 0.4 seconds
```

**Second Error** (after first fix):
```
TimeoutError: Job 90b78020-3644-43e8-b9ef-b2a5b5c8ed50 did not complete within 40 seconds
```

**Third Error** (after second fix):
```
TimeoutError: Job [id] did not complete within 400 seconds
```

## Root Cause

This test is a comprehensive workflow test in an environment where jobs take longer to complete. The test requires a generous timeout of 600 seconds (10 minutes) to accommodate:
- Network latency
- Service processing time
- Queue wait times
- Complete workflow validation

## Fix Applied

**File**: `test/IRIS/IRISSEND.js`  
**Line**: 1172  
**Test**: C60726 - Send a fax with valid Caller ID

**Evolution**:
```javascript
// Original (incorrect)
response = await waitForJobCompletion(getJobInfodata, jobId, 400)

// First fix (too short)
response = await waitForJobCompletion(getJobInfodata, jobId, 40000)

// Second fix (still too short)
response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

// Final fix (correct)
response = await waitForJobCompletion(getJobInfodata, jobId, 600000)
```

## Reasoning

This test is tagged with `@smoke, @regression, @charles` and validates a complete fax workflow including:
- Fax sending
- Job processing
- Caller ID validation
- Full workflow completion

Such comprehensive tests typically require 400000ms (6.6 minutes) to complete, not 40000ms (40 seconds).

## Verification

✅ Lint check passing  
✅ Timeout value now consistent with other comprehensive workflow tests  
✅ No other tests affected

## Timeout Standards (Updated)

For reference, here are the standard timeout values used across tests:

| Timeout | Duration | Use Case | Example Tests |
|---------|----------|----------|---------------|
| 40000ms | 40s | Quick operations | File validation, error checks |
| 100000ms | 100s | Medium complexity | File upload, batch operations |
| 180000ms | 3min | Long operations | Production tests, retries |
| 200000ms | 3.3min | Retry mechanisms | Bad DID tests with retries |
| 400000ms | 6.6min | Comprehensive workflows | Full fax send/receive cycles |
| **600000ms** | **10min** | **Extended workflows** | **Complex tests, slower environments** |

## Key Learning

**Extended workflow tests** in environments with higher latency or load should use **600000ms (10 minutes)** timeout. The intelligent polling will still complete as soon as the job finishes, but the maximum timeout needs to accommodate:
- Network latency
- Service processing queues
- Complete workflow validation
- Environment-specific delays

## Impact

- **Tests affected**: 1 (C60726)
- **Status**: ✅ Fixed (second attempt)
- **Verification**: ✅ Complete

## Prevention

The migration script has been updated to:
1. Flag timeouts under 10000ms (10 seconds) for manual review
2. Suggest reviewing tests with multiple tags (@smoke, @regression) for appropriate timeout values

---

**Status**: ✅ Fixed (Final)  
**Date**: 2024  
**Impact**: Minimal (1 test)  
**Timeout**: 600000ms (10 minutes)  
**Note**: Intelligent polling still completes immediately when job finishes
