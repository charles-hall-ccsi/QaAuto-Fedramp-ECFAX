# Quick Start Guide

Get up and running with the IRIS test framework in 5 minutes.

## Prerequisites Check

```bash
node --version  # Should be v16+
npm --version   # Should be v7+
aws --version   # Required for SSM access
```

## Setup (3 steps)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

```bash
cp .env-sample .env
```

Edit `.env` and add your JWT token:

```env
NODE_ENV=gcdev
JWT=<paste-your-jwt-token-here>
```

**Don't have a JWT?** Use Identity API mode instead:

```env
NODE_ENV=gcdev
GET_FROM_ENV=false
AWS_PROFILE=OL_GC
```

### 3. Run Tests

```bash
# Run smoke tests (fastest)
npm run test:smoke

# Run all tests
npm run test:all
```

## Common Commands

```bash
# Development
npm run test:smoke          # Quick smoke tests
npm run test:regression     # Full regression suite
npm run lint                # Check code quality
npm run lint:fix            # Auto-fix linting issues

# Specific tests
npx mocha test/IRIS/IRISSEND.js                    # Run one file
npx mocha -f "@smoke"                              # Filter by tag
npx mocha -f "C44192"                              # Run specific test case
```

## Verify Setup

Run this to verify everything is configured correctly:

```bash
npm run test:smoke
```

You should see:
- ✓ Tests starting
- ✓ JWT token validated
- ✓ Account details loaded
- ✓ Tests executing

## Troubleshooting

### "Missing credentials in config"
→ Check your JWT token in `.env`

### "ECONNREFUSED"
→ Check VPN/network connection

### "AWS SSM parameter not found"
→ Verify AWS CLI is configured: `aws configure list`

### Tests timing out
→ Check IRIS service status or increase timeout

## Next Steps

- Read the full [README.md](README.md) for detailed documentation
- Check [INTELLIGENT_POLLING_GUIDE.md](docs/INTELLIGENT_POLLING_GUIDE.md) to speed up your tests
- Review test examples in `test/IRIS/IRISSEND.js`

## Need Help?

- Check the [README.md](README.md) troubleshooting section
- Review existing test cases for examples
- Ask the team in Slack

## Quick Reference

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NODE_ENV` | Yes | Environment: gcdev, gctest, gcpreprod, gcprod |
| `JWT` | Yes* | JWT token for authentication |
| `GET_FROM_ENV` | No | Set to `false` to use AWS SSM |
| `AWS_PROFILE` | No** | AWS profile name |
| `TESTRAIL_RUN_ID` | No | TestRail run ID for result upload |

\* Required unless using Identity API mode  
\** Required when `GET_FROM_ENV=false`

### Test Tags

- `@smoke` - Quick smoke tests (~5 min)
- `@regression` - Full regression suite (~30 min)
- `@prod` - Production-safe tests
- `@charles` - Development tests

### Project Structure

```
├── config/           # Environment configs
├── helpers/          # Utilities and API clients
│   ├── apis/        # API wrappers
│   ├── datasource/  # Test data
│   └── utils.js     # Helper functions
├── test/            # Test suites
│   └── IRIS/        # IRIS API tests
└── docs/            # Documentation
```

That's it! You're ready to run tests. 🚀
