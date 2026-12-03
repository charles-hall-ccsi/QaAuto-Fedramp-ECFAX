# Timeout Selection Guide for IRIS Tests

## Overview

When using `waitForJobCompletion()`, selecting the appropriate timeout is important. While intelligent polling will complete as soon as the job finishes, the timeout represents the maximum time to wait before giving up.

## Timeout Standards

| Timeout | Duration | Use Case | When to Use |
|---------|----------|----------|-------------|
| **40000ms** | 40 seconds | Quick operations | File validation, simple checks, error responses |
| **100000ms** | 100 seconds | Medium complexity | File uploads, batch operations, multi-step processes |
| **180000ms** | 3 minutes | Long operations | Production tests, complex workflows |
| **200000ms** | 3.3 minutes | Retry mechanisms | Tests with retry logic, bad DID tests |
| **400000ms** | 6.6 minutes | Full workflows | Complete fax send/receive cycles |
| **600000ms** | 10 minutes | Extended workflows | Complex tests in slower environments |

## Decision Tree

```
Is this a full fax workflow test (send + receive + validate)?
├─ YES
│  ├─ In slower environment or complex workflow?
│  │  └─ YES → Use 600000ms (10 min)
│  └─ NO → Use 400000ms (6.6 min)
└─ NO
   ├─ Does it involve retries or error handling?
   │  └─ YES → Use 200000ms (3.3 min)
   └─ NO
      ├─ Is it a production/integration test?
      │  └─ YES → Use 180000ms (3 min)
      └─ NO
         ├─ Does it upload files or process batches?
         │  └─ YES → Use 100000ms (100 sec)
         └─ NO
            └─ Use 40000ms (40 sec) for quick operations
```

## Examples

### 400000ms (Full Workflows)
```javascript
// Complete fax send/receive cycle
it('C44192 IRIS-API > Validate the Fax Received Successfully', async function () {
    const res = await metadata(metadataJsonContent, validPdf);
    const jobId = res.body.job_id;
    
    response = await waitForJobCompletion(getJobInfodata, jobId, 400000);
    
    // Validate complete workflow
    expect(response.body.status.workflow_state).to.equal('COMPLETE');
});
```

### 180000ms (Production Tests)
```javascript
// Production environment test
it('C44192 IRIS-API > Production Test', async function () {
    const res = await metadata(metadataJsonContent, validPdf);
    const jobId = res.body.job_id;
    
    response = await waitForJobCompletion(getJobInfodata, jobId, 180000);
});
```

### 100000ms (File Processing)
```javascript
// Large file upload
it('C60728 30MB File Upload', async function () {
    const res = await metadata(metadataThirtyMB, thirtyMBPDF);
    const jobId = res.body.job_id;
    
    response = await waitForJobCompletion(getJobInfodata, jobId, 100000);
});
```

### 40000ms (Quick Operations)
```javascript
// File validation
it('C46053 Bad PDF Validation', async function () {
    const res = await metadata(metadataBadRepo, invalidPdf);
    const jobId = res.body.job_id;
    
    response = await waitForJobCompletion(getJobInfodata, jobId, 40000);
});
```

## Test Tags and Timeouts

### @smoke, @regression, @prod
Tests with multiple tags typically indicate comprehensive workflows:
- **Recommended**: 400000ms
- **Reason**: These tests validate end-to-end functionality

### @smoke only
Quick smoke tests:
- **Recommended**: 40000ms - 100000ms
- **Reason**: Fast feedback for basic functionality

### @regression only
Regression tests vary:
- **Simple**: 40000ms
- **Complex**: 100000ms - 180000ms
- **Full workflow**: 400000ms

### @prod
Production tests:
- **Recommended**: 180000ms - 400000ms
- **Reason**: Production environments may be slower

## Common Mistakes

### ❌ Too Short
```javascript
// BAD: Will timeout on real workflows
response = await waitForJobCompletion(getJobInfodata, jobId, 400);
response = await waitForJobCompletion(getJobInfodata, jobId, 4000);
```

### ❌ Inconsistent with Test Type
```javascript
// BAD: Full workflow with short timeout
it('Complete fax send/receive', async function () {
    response = await waitForJobCompletion(getJobInfodata, jobId, 40000); // Too short!
});
```

### ✅ Correct
```javascript
// GOOD: Full workflow with appropriate timeout
it('Complete fax send/receive', async function () {
    response = await waitForJobCompletion(getJobInfodata, jobId, 400000);
});
```

## Benefits of Intelligent Polling

Even with long timeouts, intelligent polling provides benefits:

### Before (Fixed Wait)
```javascript
await waitForAPIResponse(400000); // Always waits 6.6 minutes
```
- Job completes in 60s → Still waits 400s (340s wasted)
- Job completes in 300s → Still waits 400s (100s wasted)

### After (Intelligent Polling)
```javascript
response = await waitForJobCompletion(getJobInfodata, jobId, 400000);
```
- Job completes in 60s → Returns in 60s (340s saved!)
- Job completes in 300s → Returns in 300s (100s saved!)
- Job takes 450s → Timeout error at 400s (early detection)

## Adjusting Timeouts

If you see timeout errors:

1. **Check the logs** - How long did the job actually take?
2. **Is it a real issue?** - Maybe the service is slow
3. **Adjust if needed** - Increase timeout for that specific test

```javascript
// If jobs consistently take 5 minutes
response = await waitForJobCompletion(getJobInfodata, jobId, 360000); // 6 min
```

## Environment Considerations

Different environments may need different timeouts:

### Development
- Faster, less load
- Can use shorter timeouts

### Test/Staging
- Similar to production
- Use standard timeouts

### Production
- May be slower due to load
- Consider longer timeouts (180000ms - 400000ms)

## Best Practices

1. **Start with standard timeouts** from the table above
2. **Monitor actual completion times** in logs
3. **Adjust only if needed** based on real data
4. **Document why** if using non-standard timeouts
5. **Be generous** - Better to wait longer than fail prematurely

## Quick Reference

```javascript
// Quick operations (validation, errors)
response = await waitForJobCompletion(getJobInfodata, jobId, 40000);

// Medium operations (file upload, batch)
response = await waitForJobCompletion(getJobInfodata, jobId, 100000);

// Long operations (production, integration)
response = await waitForJobCompletion(getJobInfodata, jobId, 180000);

// Full workflows (send + receive + validate)
response = await waitForJobCompletion(getJobInfodata, jobId, 400000);

// Extended workflows (complex or slower environments)
response = await waitForJobCompletion(getJobInfodata, jobId, 600000);
```

## Summary

- **Default for extended workflows**: 600000ms (10 min)
- **Default for full workflows**: 400000ms (6.6 min)
- **Default for quick tests**: 40000ms (40 sec)
- **When in doubt**: Use 600000ms (better safe than sorry)
- **Remember**: Intelligent polling completes early, so generous timeouts don't hurt

---

**Last Updated**: 2024  
**Status**: Production Guidelines
