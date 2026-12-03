# QaAuto-Fedramp-ACS

> Integration test framework for ACS (Account Configuration Service) and Identity APIs

[![Node.js Version](https://img.shields.io/badge/node-%3E%3D20.11.0-brightgreen)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-ISC-blue.svg)](LICENSE)

## 📋 Table of Contents

- [Overview](#overview)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running Tests](#running-tests)
- [Docker Support](#docker-support)
- [Project Structure](#project-structure)
- [Writing Tests](#writing-tests)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)

## 🎯 Overview

This repository contains comprehensive integration tests for the ACS API and Identity services. The tests are written in JavaScript using Node.js and Mocha test framework.

### Key Features

- ✅ Comprehensive API integration tests
- ✅ Automated test data cleanup
- ✅ TestRail integration for test management
- ✅ Mochawesome HTML reports
- ✅ Docker support for containerized testing
- ✅ AWS SSM integration for secure credential management
- ✅ Multiple environment support (dev, test, preprod, prod)

## 📦 Prerequisites

- **Node.js**: >= 20.11.0 (use [nvm](https://github.com/nvm-sh/nvm) for version management)
- **npm**: >= 9.0.0
- **Docker**: (optional) For containerized test execution
- **AWS CLI**: (optional) For SSM parameter access

## 🚀 Installation

### 1. Clone the Repository

```bash
git clone git@github.com:J2Global-Fax/QaAuto-Fedramp-ACS.git
cd QaAuto-Fedramp-ACS
```

### 2. Install Node.js Version

If using nvm:

```bash
nvm install
nvm use
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment

Create a local `.env` file from the sample:

```bash
cp .env-sample .env
```

Edit `.env` and fill in the required values:

```env
NODE_ENV=gcdev                    # Environment: gcdev, gctest, gcpreprod, gcprod
GET_FROM_ENV=true                 # Use environment variables for config
JWT='<your-jwt-token-here>'       # Your JWT authentication token
AWS_PROFILE=OL_GC                 # AWS profile for SSM access
```

## ⚙️ Configuration

### Environment Variables

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `NODE_ENV` | Yes | Target environment | `local` |
| `JWT` | Yes | JWT authentication token | - |
| `GET_FROM_ENV` | No | Use env vars for config | `false` |
| `AWS_PROFILE` | No | AWS profile name | - |
| `TESTRAIL_CREDENTIALS_USR` | No | TestRail username | - |
| `TESTRAIL_CREDENTIALS_PSW` | No | TestRail password | - |
| `TESTRAIL_RUN_ID` | No | TestRail run ID | - |

### Configuration Files

Environment-specific configurations are located in the `config/` directory:

- `config/default.js` - Default configuration
- `config/gcdev.js` - Development environment
- `config/gctest.js` - Test environment
- `config/gcpreprod.js` - Pre-production environment
- `config/gcprod.js` - Production environment

## 🧪 Running Tests

### Run All Smoke Tests

```bash
npm run smoke
```

### Run Regression Tests

```bash
npm run regression
```

### Run Specific Test Suites

```bash
# ACS API smoke tests
npm run acs_smoke

# Identity API smoke tests
npm run identity_smoke

# Audit logs tests
npm run audit_smoke

# SCIM tests
npm run scim
```

### Run Tests with Filters

```bash
# Run tests matching a specific pattern
npx mocha -f "C55703"

# Run tests with specific tag
npx mocha -f "@smoke"
```

### Run Tests for Production

```bash
npm run prod
```

## 🐳 Docker Support

### Build Docker Image

```bash
docker build -t acstestimage .
```

### Run Tests in Docker

```bash
docker run --env-file=.env \
  -v $HOME/test-reports:/QaAutomation-ACS/reports \
  --rm acstestimage
```

**Note:** Replace `$HOME/test-reports` with your desired report output directory.

### Custom Test Command

```bash
docker run --env-file=.env \
  -v $HOME/test-reports:/QaAutomation-ACS/reports \
  --rm acstestimage \
  npm run regression
```

## 📁 Project Structure

```
QaAuto-Fedramp-ACS/
├── config/                 # Environment configurations
│   ├── default.js
│   ├── gcdev.js
│   └── ...
├── helpers/               # Helper utilities
│   ├── apis/             # API wrapper classes
│   │   ├── ACS/
│   │   ├── Identity/
│   │   └── SCIM/
│   ├── aws/              # AWS utilities (SSM, CloudWatch)
│   ├── authentication.js # JWT authentication
│   ├── db.js            # Database utilities
│   ├── http.js          # HTTP request wrapper
│   ├── logger.js        # Logging configuration
│   ├── utils.js         # Common utilities
│   └── constants.js     # Application constants
├── test/                 # Test files
│   ├── ACS/
│   ├── Identity/
│   ├── SCIM/
│   ├── AUDIT_LOGS/
│   └── globalHooks.js   # Global test hooks
├── reports/              # Test execution reports
├── .env-sample          # Environment variables template
├── .nvmrc              # Node version specification
├── Dockerfile          # Docker configuration
└── package.json        # Project dependencies
```

## ✍️ Writing Tests

### Test Structure

```javascript
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const { expect, addContext } = require('../../../../helpers/common_libs');

describe('Feature Name', () => {
  const acsAPI = new AcsAPI();

  after('cleanup', async () => {
    // Cleanup test data
    await acsAPI.cleanup();
  });

  describe('Endpoint: POST /resource', () => {
    it('C12345: should create resource successfully (@smoke, @regression)', async function() {
      // GIVEN
      const payload = { name: 'Test Resource' };

      // WHEN
      const response = await acsAPI.postResource({ payload });

      // THEN
      addContext(this, { title: 'Response', value: response });
      expect(response.status).to.equal(201);
      expect(response.body).to.have.property('id');
    });
  });
});
```

### Test Naming Convention

- Include TestRail case ID: `C12345:`
- Use descriptive names: `should create account with valid data`
- Add tags: `(@smoke, @regression)`

### Using API Helpers

```javascript
const acsAPI = new AcsAPI();

// Create account
const { body: account } = await acsAPI.postAccount({
  payload: { name: 'Test Account' }
});

// Get account
const response = await acsAPI.getAccount({
  accountId: account.account_id
});

// Update account
await acsAPI.patchAccount({
  accountId: account.account_id,
  payload: [{ op: 'replace', path: '/status', value: 'INACTIVE' }]
});
```

## 🔍 Troubleshooting

### Common Issues

#### 1. JWT Token Expired

**Error:** `The security token included in the request is expired`

**Solution:** Update your JWT token in the `.env` file or AWS SSM parameter.

#### 2. Database Connection Failed

**Error:** `Unexpected database pool error`

**Solution:** 
- Check database credentials in config
- Verify SSL certificate path
- Ensure database is accessible from your network

#### 3. Tests Failing with 401 Unauthorized

**Solution:**
- Verify JWT token is valid
- Check token has required permissions
- Ensure `GET_FROM_ENV` is set correctly

#### 4. Docker Build Fails

**Solution:**
- Ensure Docker is running
- Check Node.js version compatibility
- Clear Docker cache: `docker system prune -a`

### Debug Mode

Enable verbose logging:

```bash
DEBUG=* npm run smoke
```

### View Test Reports

After test execution, reports are available in the `reports/` directory:

- `reports/mochawesome/mochawesome.html` - HTML report
- `reports/testrail.json` - TestRail results
- `reports/file.xml` - JUnit XML report

## 🤝 Contributing

### Code Style

This project uses ESLint and Prettier for code formatting:

```bash
# Check for lint issues
npm run lint

# Auto-fix lint issues
npm run lint-repair
```

### Commit Guidelines

- Write clear, descriptive commit messages
- Reference issue numbers when applicable
- Keep commits focused and atomic

### Pull Request Process

1. Create a feature branch from `main`
2. Make your changes
3. Run tests: `npm run smoke`
4. Run linter: `npm run lint`
5. Submit pull request with description

## 📊 Test Reports

### Mochawesome Reports

HTML reports with screenshots and test details are generated in `reports/mochawesome/`.

### TestRail Integration

Tests can automatically upload results to TestRail:

```bash
TESTRAIL_RUN_ID=12345 npm run smoke
```

## 🔐 Security

- Never commit `.env` files
- Use AWS SSM for sensitive credentials
- Rotate JWT tokens regularly
- Review security advisories: `npm audit`

## 📝 License

ISC © Ivalice Automation

## 📞 Support

For issues and questions:
- Create an issue in the repository
- Contact the QA Automation team

---

**Last Updated:** January 27, 2026
