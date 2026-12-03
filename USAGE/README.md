# QaAuto-FedRamp-Usage

Test automation framework for validating usage and usage collection in the ecfax FedRamp Platform.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Environment Configuration](#environment-configuration)
- [Running Tests](#running-tests)
- [Available Test Suites](#available-test-suites)
- [Test Reports](#test-reports)
- [Project Structure](#project-structure)
- [Linting](#linting)
- [TestRail Integration](#testrail-integration)
- [Troubleshooting](#troubleshooting)

## Prerequisites

Before setting up the project, ensure you have the following installed:

- **Node.js**: Version 14.x or higher
- **npm**: Version 6.x or higher
- **AWS CLI**: Configured with appropriate credentials
- **AWS Profile**: `OL_GC` profile configured in `~/.aws/credentials`
- **Git**: For cloning the repository

### Required AWS Permissions

Your AWS profile must have access to:
- SSM Parameter Store (for retrieving tokens)
- S3 (for report validation)
- CloudWatch Logs (for log validation)
- SQS (for event validation)

## Installation

1. Clone the repository:
```bash
git clone https://github.com/J2Global-Fax/QaAuto-Fedramp-Usage.git
cd QaAuto-Fedramp-Usage
```

2. Install dependencies:
```bash
npm install
```

## Environment Configuration

### 1. Create Environment File

Copy the sample environment file and configure it:

```bash
copy .env_sample .env
```

### 2. Configure `.env` File

Edit the `.env` file with your environment-specific values:

```properties
NODE_TLS_REJECT_UNAUTHORIZED=0

# Uncomment for preprod/prod environments
#GLOBAL_AGENT_HTTP_PROXY=http://127.0.0.1:1080

# AWS Profile name
AWS_PROFILE=OL_GC

# Target environment: gcdev, gctest, preprod, prod
NODE_ENV=gcdev

# Token source: false = AWS SSM, true = manual JWT
GET_FROM_ENV=false

# Optional: Provide JWT tokens manually (when GET_FROM_ENV=true)
#JWT=''
#JWT2=''
```

### 3. Environment Options

The framework supports multiple environments:
- `gcdev` - Development environment
- `gctest` - Test environment
- `preprod` - Pre-production environment (requires proxy)
- `prod` - Production environment (requires proxy)

### 4. Token Configuration

**Option A: Automatic (Recommended)**
- Set `GET_FROM_ENV=false`
- Tokens will be retrieved from AWS SSM Parameter Store automatically

**Option B: Manual**
- Set `GET_FROM_ENV=true`
- Provide JWT tokens in `JWT` and `JWT2` fields
- Ensure the principal has valid inbound/outbound subscriptions with webhooks enabled

### 5. TestMail Configuration (Optional)

For email validation tests, configure TestMail credentials:

```bash
set TESTMAIL_API_KEY=your_api_key
set TESTMAIL_NAMESPACE=your_namespace
```

### 6. TestRail Configuration (Optional)

For TestRail integration, set the following environment variables:

```bash
set TESTRAIL_CREDENTIALS_USR=your_username
set TESTRAIL_CREDENTIALS_PSW=your_password
set TESTRAIL_PLAN_ID=plan_id
set TESTRAIL_RUN_ID=run_id
set TESTRAIL_SUITE_ID=suite_id
set TESTRAIL_CREATE_TESTRUN=false
```

## Running Tests

### Run All Tests

```bash
npm run all
```

### Run Specific Test Suites

The framework provides several predefined test suites:

```bash
# Smoke tests - Quick validation of critical functionality
npm run smoke

# Regression tests - Comprehensive test coverage
npm run regression

# Production tests - Tests safe to run in production
npm run prod

# Custom filter (example: run tests tagged with @charles)
npm run charles
```

### Run Specific Test Files

```bash
# Run usage summary tests
npx mocha test/USAGE/usagesummary.js

# Run report tests
npx mocha test/Report/reportusagesummary.js
```

### Run Tests with Custom Filters

Use Mocha's `-f` flag to filter tests by name or tag:

```bash
# Run tests matching a specific pattern
npx mocha -f "usage summary"

# Run tests with specific tags
npx mocha -f "@smoke"
```

## Available Test Suites

### Test Tags

Tests are organized using the following tags:

- `@smoke` - Critical path tests for quick validation
- `@regression` - Full regression test suite
- `@prod` - Tests safe for production environment
- `@charles` - Custom test subset for development

### Test Categories

1. **Usage Summary Tests** (`test/USAGE/usagesummary.js`)
   - Retrieve usage summary with service keys
   - Date range filtering
   - Pagination and sorting
   - Usage details by ID and message ID
   - Error handling and validation

2. **Report Tests** (`test/Report/reportusagesummary.js`)
   - Generate usage reports
   - Export reports to S3
   - Retrieve reports in CSV format
   - Delete reports
   - Error handling

## Test Reports

The framework generates multiple report formats:

### 1. Mochawesome HTML Report

Location: `reports/mochawesome/mochawesome.html`

Open in browser for interactive test results with:
- Test execution summary
- Detailed test results with context
- Response times and payloads
- Screenshots and logs

### 2. JUnit XML Report

Location: `reports/file.xml`

Compatible with CI/CD systems like Jenkins, GitLab CI, etc.

### 3. TestRail JSON Report

Location: `reports/testrail.json`

Contains test results for TestRail integration.

### 4. Error Metrics Report (NEW)

Location: `reports/metrics.json`

Comprehensive metrics including:
- Error tracking by type and code
- API call success/failure rates
- AWS operation monitoring
- Retry statistics
- Performance metrics

**View Metrics Summary:**
Metrics are automatically printed to console after test execution with:
- Total errors and success rates
- Top failing endpoints
- AWS service statistics
- Retry effectiveness

**Example Output:**
```
================================================================================
ERROR METRICS & MONITORING SUMMARY
================================================================================

📊 Overview:
┌─────────────────────┬──────────┐
│ totalErrors         │ 5        │
│ totalApiCalls       │ 150      │
│ apiSuccessRate      │ 96.67%   │
│ executionDuration   │ 125.45s  │
└─────────────────────┴──────────┘
```

For detailed metrics documentation, see `.kiro/specs/metrics-monitoring-implementation.md`

### View Reports

```bash
# Open HTML report (Windows)
start reports\mochawesome\mochawesome.html

# View metrics JSON
type reports\metrics.json
```

## Project Structure

```
QaAuto-Fedramp-Usage/
├── config/                    # Environment-specific configurations
│   ├── default.js            # Default configuration template
│   ├── gcdev.js              # Development environment
│   ├── gctest.js             # Test environment
│   ├── gcpreprod.js          # Pre-production environment
│   └── gcprod.js             # Production environment
├── helpers/                   # Helper modules and utilities
│   ├── apis/                 # API client implementations
│   │   ├── ACS.js           # Account Control Service API
│   │   ├── IRIS.js          # IRIS API for fax operations
│   │   ├── USAGE.js         # Usage API client
│   │   └── tokenAPI.js      # Token management
│   ├── aws/                  # AWS service utilities
│   │   ├── s3.js            # S3 operations
│   │   ├── sqs.js           # SQS operations
│   │   ├── cwl.js           # CloudWatch Logs
│   │   └── ssm.js           # Parameter Store
│   ├── validation_schema/    # JSON schema validators
│   ├── authentication.js     # Authentication helpers
│   ├── db.js                # Database utilities
│   ├── logger.js            # Logging configuration
│   ├── testrail.js          # TestRail integration
│   └── utils.js             # Common utilities
├── test/                      # Test suites
│   ├── globalHooks.js        # Global test hooks and setup
│   ├── USAGE/               # Usage API tests
│   └── Report/              # Report API tests
├── reports/                   # Generated test reports
├── .env                      # Environment variables (not in git)
├── .env_sample              # Environment template
├── .mocharc.js              # Mocha configuration
├── package.json             # Project dependencies
└── README.md                # This file
```

### Key Files

- **`.mocharc.js`** - Mocha test runner configuration
- **`reporterConfigFile.json`** - Test reporter settings
- **`test/globalHooks.js`** - Global setup/teardown logic
- **`config/default.js`** - Configuration template with all available options

## Linting

The project uses ESLint with Airbnb and Prettier configurations.

### Run Linter

```bash
# Check for linting issues
npm run lint

# Check for linting issues (quiet mode - errors only)
npm run lint-quite

# Auto-fix linting issues
npm run lint-repair
```

### Linting Rules

- ESLint with Airbnb base configuration
- Prettier for code formatting
- Pre-commit hooks via Husky (auto-formats staged files)

## TestRail Integration

### Automatic Test Run Creation

Set `TESTRAIL_CREATE_TESTRUN=true` to automatically create test runs.

### Manual Test Run

Provide `TESTRAIL_RUN_ID` to update an existing test run.

### Test Case Mapping

Tests are mapped to TestRail cases using the `testRailIds` property:

```javascript
it('C113911: Test description', async function () {
  this.test.testRailIds = ['113911'];
  // test code
});
```

## Troubleshooting

### Common Issues

**1. AWS Credentials Not Found**
```
Error: Missing credentials in config
```
Solution: Ensure AWS CLI is configured with the `OL_GC` profile:
```bash
aws configure --profile OL_GC
```

**2. SSM Parameter Access Denied**
```
Error: User is not authorized to perform: ssm:GetParameters
```
Solution: Verify your AWS IAM role has SSM read permissions.

**3. JWT Token Invalid**
```
Error: Provided JWT token is missing FAX_OUTBOUND subscription
```
Solution: Ensure the principal has both inbound and outbound subscriptions configured.

**4. Tests Timing Out**
```
Error: Timeout of 1200000ms exceeded
```
Solution: Check network connectivity and API availability. Increase timeout in `.mocharc.js` if needed.

**5. Proxy Issues (preprod/prod)**
```
Error: connect ETIMEDOUT
```
Solution: Uncomment and configure `GLOBAL_AGENT_HTTP_PROXY` in `.env` file.

### Debug Mode

Enable detailed logging:

```bash
# Set log level to debug
set DEBUG=*
npm run smoke
```

### Verify Configuration

Check that your configuration is loaded correctly:

```bash
node -e "const config = require('config'); console.log(config)"
```

## Additional Notes

### Test Execution Time

- Smoke tests: ~5-10 minutes
- Regression tests: ~30-60 minutes
- Individual test files: ~5-15 minutes

### Test Data

- Tests use faker.js for generating random test data
- Sample PDF files are located in `helpers/datasources/`
- Test metadata templates are in `helpers/datasources/*.json`

### Parallel Execution

Currently, tests run sequentially. Parallel execution is not recommended due to:
- Shared test data dependencies
- API rate limiting
- AWS resource constraints

### CI/CD Integration

The framework is designed for CI/CD integration:
- JUnit XML reports for test result parsing
- Exit codes reflect test success/failure
- Environment-based configuration
- No interactive prompts

## Support

For issues or questions:
- Check the [GitHub Issues](https://github.com/J2Global-Fax/QaAuto-Fedramp-Usage.git/issues)
- Review CloudWatch Logs for API errors
- Contact the QA automation team

## License

ISC
