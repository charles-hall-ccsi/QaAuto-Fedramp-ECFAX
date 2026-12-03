# Timeout Standardization Update

## Date: 2026-02-27

## Issue
Multiple tests had inconsistent timeout values - some were set to 40 seconds (40000ms) instead of the standard 400 seconds (400000ms).

## Solution
Updated all 40-second timeouts to 400 seconds for consistency and to allow sufficient time for fax operations to complete.

## Changes Made

### File: test/IRIS/IRISSEND.js
Updated 22 instances of 40000ms → 400000ms:

1. 21 `waitForJobCompletion()` calls
2. 1 `metadata()` call

### Command Used
```powershell
(Get-Content test/IRIS/IRISSEND.js -Raw) -replace ', 40000\)', ', 400000)' | Set-Content test/IRIS/IRISSEND.js
```

## Verification
- ✅ No instances of `, 40000)` remain in test/IRIS/IRISSEND.js
- ✅ All tests now use consistent 400-second timeout (6.6 minutes)
- ✅ No syntax errors or linting issues

## Timeout Standards

| Timeout | Duration | Use Case |
|---------|----------|----------|
| 400000ms | 6.6 min | Standard fax operations |
| 600000ms | 10 min | Comprehensive workflow tests (e.g., C60726) |

## Impact
- More consistent test behavior
- Reduced false timeout failures
- Better alignment with actual fax processing times

## Related Files
- `test/IRIS/IRISSEND.js` - Test file with updated timeouts
- `docs/TIMEOUT_GUIDE.md` - Timeout configuration guide
- `HOTFIX_TIMEOUT.md` - Previous timeout fix documentation
- `FINAL_STATUS.md` - Updated with this change
