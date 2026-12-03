# IRIS API Test Automation Framework

Comprehensive integration test suite for the IRIS fax service API, built with Mocha and Chai. This framework tests end-to-end workflows including fax sending, document processing, validation, and usage tracking.

## Table of Contents

- [Overview](#overview)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running Tests](#running-tests)
- [Project Structure](#project-structure)
- [Authentication](#authentication)
- [Test Data](#test-data)
- [CI/CD Integration](#cicd-integration)
- [Troubleshooting](#troubleshooting)

## Overview

The IRIS test framework validates:
- Fax sending and receiving workflows
- Document format conversion (PDF, TIFF, DOC, etc.)
- Error handling and retry mechanisms
- Service health and status endpoints
- Usage tracking and billing events
- Multi-DID and subscription management

## Prerequisites

- **Node.js**: v16.x or higher
- **npm**: v7.x or higher
- **AWS CLI**: Configured with appropriate profile (for SSM parameter access)
- **JWT Token** OR **Principal ID + Identity API Token**

## Installation

1. Clone the repository:
```bash
git clone https://github.com/J2Global-Fax/QaAuto-Fedramp-IRIS.git
cd QaAuto-Fedramp-IRIS
```

2. Install dependencies:
```bash
npm install
```

3. Create your environment configuration:
```bash
cp .env-sample .env
```

4. Edit `.env` with your configuration (see [Configuration](#configuration) below)

## Configuration

### Environment Variables

The framework supports two authentication modes:

#### Option 1: Direct JWT Token (Recommended for local development)

```env
NODE_ENV=gcdev
JWT=<your-jwt-token-here>
```

#### Option 2: Generate JWT from Identity API (Recommended for CI/CD)

```env
NODE_ENV=gcdev
GET_FROM_ENV=false
AWS_PROFILE=OL_GC
```

This will automatically fetch the Identity API token from AWS SSM and generate a JWT.

#### Option 3: Provide Identity Token Directly

```env
NODE_ENV=gcdev
GET_FROM_ENV=true
IDENTITY_TOKEN=<your-identity-token>
```

### Optional Configuration

```env
# TestRail Integration (optional)
TESTRAIL_CREDENTIALS_USR=your-username
TESTRAIL_CREDENTIALS_PSW=your-password
TESTRAIL_RUN_ID=12345

# Override default values (optional)
PRINCIPAL_ID=<principal-id>
IRIS_SEND_FAXNUMBER=<fax-number>

# Proxy settings (if needed)
GLOBAL_AGENT_HTTP_PROXY=http://127.0.0.1:1080

# TLS settings (use with caution)
NODE_TLS_REJECT_UNAUTHORIZED=0
```

### Environment-Specific Configs

The framework supports multiple environments via `NODE_ENV`:
- `gcdev` - Development environment
- `gctest` - Test environment
- `gcpreprod` - Pre-production environment
- `gcprod` - Production environment

Configuration files are located in `config/` directory.

## Running Tests

### Run All Tests
```bash
npm run test:all
```

### Run Smoke Tests
```bash
npm run test:smoke
```

### Run Regression Tests
```bash
npm run test:regression
```

### Run Production Tests
```bash
npm run test:prod
```

### Run Specific Test File
```bash
npx mocha test/IRIS/IRISSEND.js
```

### Run Tests with Custom Filter
```bash
npx mocha -f "@smoke"
npx mocha -f "C44192"  # Run specific test case
```

### Linting
```bash
npm run lint          # Check for issues
npm run lint:fix      # Auto-fix issues
```

## Project Structure

```
QaAuto-Fedramp-IRIS/
├── config/                    # Environment-specific configurations
│   ├── default.js
│   ├── gcdev.js
│   ├── gctest.js
│   └── gcprod.js
├── helpers/
│   ├── apis/                  # API client wrappers
│   │   ├── IRIS.js           # IRIS API client
│   │   ├── IRISUSAGE.js      # Usage API client
│   │   └── endpoints.js       # API endpoint definitions
│   ├── aws/                   # AWS utilities (SSM, SQS)
│   ├── datasource/            # Test data (JSON files)
│   ├── validation_schema/     # JSON schemas for validation
│   ├── http.js               # HTTP request wrapper
│   ├── utils.js              # Utility functions
│   └── logger.js             # Logging configuration
├── test/
│   ├── IRIS/                  # IRIS API tests
│   │   └── IRISSEND.js       # Main test suite
│   ├── FileComparisons/       # PDF/TIFF comparison tests
│   └── globalHooks.js         # Mocha global hooks
├── .mocharc.js               # Mocha configuration
├── package.json
└── README.md
```

## Authentication

### JWT Token Structure

The JWT must contain:
- `tenant_id` - Tenant identifier
- `sub` (principal_id) - Principal identifier
- `subscriptions` - Array with FAX_INBOUND and FAX_OUTBOUND subscriptions
- `accounts` - Array with account information
- `user.email` - User email address

### Getting a JWT Token

1. **From Identity API** (automated):
   - Set `GET_FROM_ENV=false` in `.env`
   - Ensure AWS CLI is configured
   - Framework will fetch token from SSM and generate JWT

2. **Manual** (for debugging):
   - Obtain JWT from your authentication service
   - Add to `.env` as `JWT=<token>`

## Test Data

Test data is stored in `helpers/datasource/` as JSON files. Each file represents a test scenario:

- `iris_send_api.json` - Standard fax send
- `iris_send_email.json` - Fax with email notification
- `iris_send_bad_repo.json` - Invalid repository test
- `iris_multi_did.json` - Multi-DID test
- And many more...

Document files for testing are in `helpers/datasource/irisAPI/`.

## Intelligent Polling

The framework uses intelligent polling instead of fixed waits:

```javascript
// Old way (deprecated)
await waitForAPIResponse(400000); // Always waits 6.6 minutes

// New way (recommended)
const response = await waitForJobCompletion(
  getJobInfodata,
  jobId,
  400000,  // max wait time
  5000     // poll interval
);
```

This dramatically reduces test execution time by completing as soon as the job finishes.

## CI/CD Integration

### Docker

Build and run tests in Docker:

```bash
docker build -t iris-tests .
docker run -e NODE_ENV=gctest iris-tests
```

### Jenkins

The framework detects Jenkins execution automatically and adjusts behavior accordingly. Set these environment variables in your Jenkins job:

```groovy
environment {
    NODE_ENV = 'gctest'
    AWS_PROFILE = 'OL_GC'
    GET_FROM_ENV = 'false'
    TESTRAIL_RUN_ID = '12345'
}
```

## TestRail Integration

Results are automatically uploaded to TestRail when configured:

1. Set TestRail credentials in `.env`
2. Provide `TESTRAIL_RUN_ID` for existing run
3. Or set `TESTRAIL_CREATE_TESTRUN=true` to create new run

Test results are also saved locally to `reports/testrail.json`.

## Troubleshooting

### Common Issues

**Issue**: `Missing credentials in config`
- **Solution**: Ensure JWT token is valid and not expired

**Issue**: `Job did not complete within timeout`
- **Solution**: Increase timeout or check IRIS service status

**Issue**: `AWS SSM parameter not found`
- **Solution**: Verify AWS CLI configuration and profile

**Issue**: `ECONNREFUSED` errors
- **Solution**: Check network connectivity and proxy settings

### Debug Mode

Enable verbose logging:
```bash
DEBUG=* npm run test:all
```

### Checking Configuration

The framework logs configuration on startup. Check console output for:
- Environment
- JWT token status (last 10 chars)
- Account details
- Subscription information

## Contributing

1. Follow existing code style (enforced by ESLint)
2. Run `npm run lint:fix` before committing
3. Add tests for new features
4. Update documentation as needed

## Support

For issues or questions:
- GitHub Issues: https://github.com/J2Global-Fax/QaAuto-Fedramp-IRIS/issues
- Internal Wiki: [Add link if available]

## License

ISC

---

**Note**: This is a test framework. There are no unit tests for the framework itself. Use `npm run test:all` to run the integration test suite.
