# Polling Debug Guide

## Issue
The polling function continues even after the fax is complete, suggesting the workflow_state detection isn't working correctly.

## Fix Applied
Added detailed debug logging to `helpers/utils.js` in the `waitForJobCompletion()` function to diagnose the issue.

## What Changed
The polling function now logs:
- Whether `response.body.status` exists
- Whether `response.body.metadata` exists  
- The value of `response.body.status.workflow_state`
- The value of `response.body.metadata.workflow_state`
- The final `workflowState` value being checked

## How to Test
Run the test with:
```bash
npm run charles
```

## What to Look For in Logs

### If polling is working correctly:
```
[INFO] Waiting for job <job-id> to complete (max wait: 600s, poll interval: 5s)
[DEBUG] Job <job-id> response structure: { hasStatus: true, hasMetadata: true, statusWorkflowState: 'PROCESSING', ... }
[INFO] Job <job-id> status: PROCESSING - continuing to poll...
[DEBUG] Job <job-id> response structure: { hasStatus: true, hasMetadata: true, statusWorkflowState: 'COMPLETE', ... }
[INFO] Job <job-id> completed with state: COMPLETE (took 45.2s)
```

### If workflow_state is in wrong location:
```
[DEBUG] Job <job-id> response structure: { hasStatus: false, hasMetadata: true, statusWorkflowState: undefined, metadataWorkflowState: 'COMPLETE', workflowState: 'COMPLETE' }
```
This would show the state is in metadata, not status.

### If workflow_state has different value:
```
[DEBUG] Job <job-id> response structure: { hasStatus: true, statusWorkflowState: 'COMPLETED', workflowState: 'COMPLETED' }
```
This would show the state is 'COMPLETED' (with D) instead of 'COMPLETE'.

### If workflow_state is nested deeper:
```
[DEBUG] Job <job-id> response structure: { hasStatus: true, statusWorkflowState: undefined, workflowState: undefined }
```
This would indicate the state is at a different path entirely.

## Current Detection Logic
```javascript
const workflowState = response?.body?.status?.workflow_state || response?.body?.metadata?.workflow_state;
const completedStates = ['COMPLETE', 'FAILED', 'ERROR'];

if (workflowState && completedStates.includes(workflowState)) {
  // Job is done
  return response;
}
```

## Next Steps Based on Logs

1. **If hasStatus is false**: The response structure is different than expected
2. **If statusWorkflowState is undefined**: Need to check a different path
3. **If workflowState has a value but doesn't match**: Need to add that value to completedStates array
4. **If workflowState is always undefined**: The API response structure has changed

## Files Modified
- `helpers/utils.js` (lines 167-177) - Added debug logging

## Related Files
- `test/IRIS/IRISSEND.js` - Test file that uses waitForJobCompletion
- `docs/INTELLIGENT_POLLING_GUIDE.md` - Documentation on polling system
- `docs/TIMEOUT_GUIDE.md` - Timeout configuration guide
