---
title: Error Metrics & Monitoring Implementation
date: 2026-01-23
status: completed
---

# Error Metrics & Monitoring Implementation

## Overview

Implemented comprehensive error metrics and monitoring system to track errors, API failures, AWS operations, and test execution metrics across the framework.

## Features

### 1. Error Tracking
- Records all errors with full context
- Tracks errors by type and code
- Maintains error history with timestamps
- Includes stack traces and original errors

### 2. API Call Monitoring
- Tracks total, successful, and failed API calls
- Records response times and durations
- Groups metrics by endpoint
- Tracks status code distribution
- Calculates success rates

### 3. AWS Operations Monitoring
- Tracks AWS service operations
- Groups by service (S3, SSM, CloudWatch, SQS)
- Records operation success/failure
- Tracks operation durations
- Identifies problematic services

### 4. Retry Tracking
- Monitors retry attempts
- Tracks successful vs failed retries
- Helps identify flaky operations

### 5. Test Execution Metrics
- Records test start/end times
- Calculates total execution duration
- Provides execution timeline

## Implementation Details

### Created Files

**`helpers/metrics.js`** - ErrorMetrics class
- Singleton pattern for global metrics collection
- Methods for recording different metric types
- Export and reporting capabilities

### Modified Files

**`helpers/errors.js`**
- Integrated metrics recording in error constructors
- Updated ErrorHandler methods to record metrics
- Added metrics to AWS operations and retries

**`helpers/http.js`**
- Records API call metrics on success/failure
- Tracks request duration
- Captures status codes and endpoints

**`test/globalHooks.js`**
- Initializes metrics in beforeAll
- Exports metrics in afterAll
- Prints metrics summary
- Cleans up metrics instance

## Usage

### Automatic Tracking

Metrics are automatically recorded when using the framework's error handling:

```javascript
// Errors are automatically tracked
throw new ApiError('Request failed', 500);

// API calls are automatically tracked
const response = await request({ method: 'GET', url: '/api/endpoint' });

// AWS operations are automatically tracked
await ErrorHandler.handleAwsOperation(
  () => s3.getObject().promise(),
  's3',
  { operation: 'getObject' }
);

// Retries are automatically tracked
await ErrorHandler.retryWithBackoff(() => operation());
```

### Manual Metrics Recording

```javascript
const ErrorMetrics = require('./helpers/metrics');
const metrics = ErrorMetrics.getInstance();

// Record custom error
metrics.recordError(error, { customContext: 'value' });

// Record API call
metrics.recordApiCall({
  method: 'POST',
  url: 'https://api.example.com/endpoint',
  statusCode: 201,
  duration: 1500,
  success: true
});

// Record AWS operation
metrics.recordAwsOperation({
  service: 's3',
  operation: 'putObject',
  success: true,
  duration: 2000
});

// Record retry
metrics.recordRetry(true); // or false for failed retry
```

### Getting Metrics

```javascript
const metrics = ErrorMetrics.getInstance();

// Get summary
const summary = metrics.getSummary();
console.log(summary);

// Get detailed report
const report = metrics.getDetailedReport();

// Export to file
await metrics.exportToFile('reports/metrics.json');

// Print to console
metrics.printSummary();
```

## Metrics Output

### Console Output

After test execution, metrics are printed to console:

```
================================================================================
ERROR METRICS & MONITORING SUMMARY
================================================================================

📊 Overview:
┌─────────────────────┬──────────┐
│ totalErrors         │ 5        │
│ totalApiCalls       │ 150      │
│ totalAwsOperations  │ 25       │
│ apiSuccessRate      │ 96.67%   │
│ awsSuccessRate      │ 100.00%  │
│ executionDuration   │ 125.45s  │
└─────────────────────┴──────────┘

❌ Errors by Type:
┌──────────────────┬───────┐
│ ApiError         │ 3     │
│ ValidationError  │ 2     │
└──────────────────┴───────┘

🌐 Top Failing API Endpoints:
┌────────────────────────────┬────────┬───────┬─────────────┐
│ endpoint                   │ failed │ total │ failureRate │
├────────────────────────────┼────────┼───────┼─────────────┤
│ /usage/summary             │ 2      │ 50    │ 4.00%       │
│ /reports/v1/usageSummary   │ 1      │ 30    │ 3.33%       │
└────────────────────────────┴────────┴───────┴─────────────┘

🔄 Retry Statistics:
┌────────────┬───────┐
│ total      │ 3     │
│ successful │ 2     │
│ failed     │ 1     │
└────────────┴───────┘
================================================================================
```

### JSON Export

Metrics are exported to `reports/metrics.json`:

```json
{
  "errors": [
    {
      "timestamp": "2026-01-23T10:30:00.000Z",
      "name": "ApiError",
      "message": "Request failed",
      "code": "API_ERROR_400",
      "statusCode": 400,
      "context": {
        "url": "/api/endpoint",
        "method": "GET"
      }
    }
  ],
  "apiCalls": {
    "total": 150,
    "successful": 145,
    "failed": 5,
    "byStatusCode": {
      "200": 120,
      "201": 25,
      "400": 3,
      "404": 2
    },
    "byEndpoint": {
      "/usage/summary": {
        "total": 50,
        "successful": 48,
        "failed": 2,
        "avgDuration": 1250.5
      }
    }
  },
  "awsOperations": {
    "total": 25,
    "successful": 25,
    "failed": 0,
    "byService": {
      "s3": {
        "total": 15,
        "successful": 15,
        "failed": 0,
        "operations": {
          "getObject": { "total": 10, "successful": 10, "failed": 0 },
          "putObject": { "total": 5, "successful": 5, "failed": 0 }
        }
      },
      "ssm": {
        "total": 10,
        "successful": 10,
        "failed": 0
      }
    }
  },
  "testExecution": {
    "startTime": 1706006400000,
    "endTime": 1706006525450,
    "duration": 125450
  },
  "errorsByType": {
    "ApiError": 3,
    "ValidationError": 2
  },
  "errorsByCode": {
    "API_ERROR_400": 3,
    "VALIDATION_ERROR": 2
  },
  "retries": {
    "total": 3,
    "successful": 2,
    "failed": 1
  }
}
```

## Benefits

### 1. Visibility
- Complete visibility into test execution
- Identify problematic endpoints and services
- Track error patterns over time

### 2. Debugging
- Detailed error context
- Timeline of failures
- Correlation between errors and operations

### 3. Performance Monitoring
- Track API response times
- Identify slow endpoints
- Monitor AWS operation durations

### 4. Reliability Tracking
- Success rates for APIs and AWS operations
- Retry effectiveness
- Failure patterns

### 5. Trend Analysis
- Export metrics for historical analysis
- Compare runs over time
- Identify regressions

## Integration with CI/CD

### Export Metrics as Artifacts

```yaml
# .gitlab-ci.yml or similar
artifacts:
  paths:
    - reports/metrics.json
  reports:
    junit: reports/file.xml
```

### Parse Metrics in Pipeline

```bash
# Check if error rate is acceptable
node -e "
  const metrics = require('./reports/metrics.json');
  const errorRate = (metrics.apiCalls.failed / metrics.apiCalls.total) * 100;
  if (errorRate > 5) {
    console.error('Error rate too high:', errorRate + '%');
    process.exit(1);
  }
"
```

### Alert on High Error Rates

```javascript
// scripts/check-metrics.js
const metrics = require('./reports/metrics.json');

const thresholds = {
  apiErrorRate: 5, // 5%
  awsErrorRate: 2, // 2%
  totalErrors: 10
};

const apiErrorRate = (metrics.apiCalls.failed / metrics.apiCalls.total) * 100;
const awsErrorRate = (metrics.awsOperations.failed / metrics.awsOperations.total) * 100;

if (apiErrorRate > thresholds.apiErrorRate) {
  console.error(`API error rate ${apiErrorRate}% exceeds threshold ${thresholds.apiErrorRate}%`);
  process.exit(1);
}

if (awsErrorRate > thresholds.awsErrorRate) {
  console.error(`AWS error rate ${awsErrorRate}% exceeds threshold ${thresholds.awsErrorRate}%`);
  process.exit(1);
}

if (metrics.errors.length > thresholds.totalErrors) {
  console.error(`Total errors ${metrics.errors.length} exceeds threshold ${thresholds.totalErrors}`);
  process.exit(1);
}

console.log('✅ All metrics within acceptable thresholds');
```

## Advanced Usage

### Custom Metrics Dashboard

Create a dashboard to visualize metrics:

```javascript
// scripts/generate-dashboard.js
const metrics = require('./reports/metrics.json');
const fs = require('fs');

const html = `
<!DOCTYPE html>
<html>
<head>
  <title>Test Metrics Dashboard</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
</head>
<body>
  <h1>Test Execution Metrics</h1>
  
  <canvas id="errorChart"></canvas>
  <canvas id="apiChart"></canvas>
  
  <script>
    const errorData = ${JSON.stringify(metrics.errorsByType)};
    const apiData = ${JSON.stringify(metrics.apiCalls.byStatusCode)};
    
    // Create charts...
  </script>
</body>
</html>
`;

fs.writeFileSync('reports/dashboard.html', html);
```

### Metrics Comparison

Compare metrics between test runs:

```javascript
// scripts/compare-metrics.js
const currentMetrics = require('./reports/metrics.json');
const previousMetrics = require('./reports/metrics-previous.json');

const comparison = {
  errorIncrease: currentMetrics.errors.length - previousMetrics.errors.length,
  apiSuccessRateChange: 
    parseFloat(currentMetrics.summary.overview.apiSuccessRate) - 
    parseFloat(previousMetrics.summary.overview.apiSuccessRate),
  durationChange: 
    currentMetrics.testExecution.duration - 
    previousMetrics.testExecution.duration
};

console.log('Metrics Comparison:', comparison);
```

## Best Practices

1. **Always export metrics** - Keep historical data for trend analysis
2. **Set thresholds** - Define acceptable error rates
3. **Monitor trends** - Track metrics over time
4. **Alert on anomalies** - Set up alerts for unusual patterns
5. **Review regularly** - Analyze metrics after each test run

## Future Enhancements

- [ ] Real-time metrics streaming
- [ ] Integration with monitoring tools (Datadog, New Relic)
- [ ] Automated anomaly detection
- [ ] Metrics visualization dashboard
- [ ] Slack/email notifications for high error rates
- [ ] Metrics aggregation across multiple test runs
- [ ] Performance regression detection

## Troubleshooting

### Metrics not recording

Check that ErrorMetrics is initialized:
```javascript
const metrics = ErrorMetrics.getInstance();
console.log('Metrics initialized:', !!metrics);
```

### Metrics file not created

Ensure reports directory exists and is writable:
```bash
mkdir -p reports
chmod 755 reports
```

### High memory usage

Metrics are stored in memory. For very long test runs, consider:
- Periodic export and reset
- Sampling instead of recording every event
- Limiting error history size

## Summary

The error metrics and monitoring system provides comprehensive visibility into test execution, helping identify issues, track performance, and improve reliability. All metrics are automatically collected and can be exported for analysis and CI/CD integration.
