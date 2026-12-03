# Configuration Constants

This directory contains configuration constants to avoid hardcoded strings throughout the codebase.

## Usage

Instead of using hardcoded strings with `config.get()`:

```javascript
// ❌ Bad - hardcoded string
const token = config.get('apis.jwt.access_token');
const accountId = config.get('account_details.account_id');
```

Use the constants from `config/constants.js`:

```javascript
// ✅ Good - using constants
const CONFIG = require('../config/constants');

const token = config.get(CONFIG.API.JWT_ACCESS_TOKEN);
const accountId = config.get(CONFIG.ACCOUNT.ACCOUNT_ID);
```

## Benefits

1. **Type Safety**: IDE autocomplete helps you discover available config paths
2. **Refactoring**: Easy to find and update all usages of a config path
3. **Documentation**: Constants are self-documenting with clear naming
4. **Error Prevention**: Typos in config paths are caught immediately
5. **Maintainability**: Centralized location for all config paths

## Available Constants

### API
- `API.ENTERPRISE_API_BASE_URL` - Enterprise API base URL
- `API.ACS_IDENTITY_BASE_URL` - ACS Identity API base URL
- `API.ACS_API_BASE_URL` - ACS API base URL
- `API.FSTOR_API_BASE_URL` - FSTOR API base URL
- `API.JWT_ACCESS_TOKEN` - JWT access token
- `API.JWT_ACCESS_TOKEN2` - JWT access token for second tenant

### ACCOUNT
- `ACCOUNT.DETAILS` - Full account details object
- `ACCOUNT.PRINCIPAL_ID` - Principal ID
- `ACCOUNT.ACCOUNT_ID` - Account ID
- `ACCOUNT.TENANT_ID` - Tenant ID
- `ACCOUNT.INBOUND_SUBSCRIPTION_ID` - Inbound subscription ID
- `ACCOUNT.OUTBOUND_SUBSCRIPTION_ID` - Outbound subscription ID
- `ACCOUNT.FAX_NUMBER` / `ACCOUNT.DID` - Fax number/DID
- And more...

### ACCOUNT_OTHER_TENANT
Similar to ACCOUNT but for the second tenant configuration.

### COVERPAGE
- `COVERPAGE.MY_ACCOUNT_TOKEN` - My account token
- `COVERPAGE.PRINCIPLE_TEMPLATE_OWNER_ID` - Principal template owner ID
- And more...

### SSM
- `SSM.ACCOUNT_ACCESS_TOKEN_PATH` - SSM path for account access token
- `SSM.EAPI_FSTOR_TOKEN_PATH` - SSM path for EAPI FSTOR token
- And more...

### TESTRAIL
- `TESTRAIL.HOST` - TestRail host URL
- `TESTRAIL.USER` - TestRail username
- `TESTRAIL.PASSWORD` - TestRail password
- `TESTRAIL.RUN_ID` - TestRail run ID
- And more...

### AWS
- `AWS.REGION` - AWS region

### GENERAL
- `GENERAL.ENV` - Environment name
- `GENERAL.GET_FROM_ENV` - Flag to get config from environment
- `GENERAL.COVERPAGE_ENH` - Coverpage enhancement flag

## Adding New Constants

When adding new configuration paths:

1. Open `config/constants.js`
2. Add the constant to the appropriate category object
3. Use SCREAMING_SNAKE_CASE for constant names
4. Export the category object at the bottom
5. Update this README with the new constant

Example:

```javascript
const API = {
  // ... existing constants
  NEW_API_ENDPOINT: 'apis.new_api.endpoint'
};
```
