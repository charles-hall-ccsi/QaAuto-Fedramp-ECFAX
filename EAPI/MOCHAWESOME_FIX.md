# Mochawesome Report Fix

## Problem
The mochawesome HTML report was showing stale data (132 tests from Feb 5th) instead of the current test run results (496 tests from Feb 6th).

## Root Cause
Mochawesome was configured to write all test results to a single file (`mochawesome.json`), which meant each test file was overwriting the previous results instead of aggregating them.

## Solution
Changed the mochawesome configuration to:
1. Generate separate JSON files for each test file during the test run
2. Merge all JSON files into a single consolidated report after tests complete
3. Generate the final HTML report from the merged JSON

## Changes Made

### 1. Updated `reporterConfigFile.json`
```json
{
    "mochawesomeReporterOptions": {
      "reportDir": "reports/mochawesome",
      "reportFilename": "[status]_[datetime]-[name]-report",
      "html": false,
      "json": true,
      "consoleReporter": "none",
      "quiet": true,
      "overwrite": false,
      "timestamp": "longDate"
    }
}
```

Key changes:
- `reportFilename`: Changed from static "mochawesome" to dynamic pattern with timestamp and test name
- `html`: Set to `false` (HTML will be generated after merge)
- `overwrite`: Set to `false` to prevent overwriting previous test results

### 2. Installed Required Packages
```bash
npm install --save-dev mochawesome-merge mochawesome-report-generator
```

### 3. Updated `package.json` Scripts
Added a `merge-reports` script and updated the `regression` script:

```json
"regression": "npx mocha -f @regression; npm run merge-reports",
"merge-reports": "npx mochawesome-merge reports/mochawesome/*.json -o reports/mochawesome/mochawesome.json && npx marge reports/mochawesome/mochawesome.json -f mochawesome -o reports/mochawesome"
```

The `merge-reports` script:
1. Merges all JSON files in `reports/mochawesome/` into a single `mochawesome.json`
2. Generates the HTML report from the merged JSON using `marge` (mochawesome-report-generator)

Note: Using `;` instead of `&&` ensures the merge runs even if some tests fail.

## How It Works

1. **During Test Run**: Each test file generates its own JSON report with a unique filename
2. **After Test Run**: The `merge-reports` script:
   - Collects all `*.json` files from `reports/mochawesome/`
   - Merges them into a single `mochawesome.json` with all 496 tests
   - Generates `mochawesome.html` from the merged data

## Testing
To test the fix, you need to:
1. Connect to VPN (tests require network access to the test environment)
2. Run: `npm run regression`
3. Check `reports/mochawesome/mochawesome.html` - it should now show all 496 tests with the correct timestamp

## Cleanup
If you want to clean old reports before running tests:
```bash
del reports\mochawesome\*.json
del reports\mochawesome\*.html
```
