# Configuration Fix Summary

## Issue

Tests were failing with error:
```
Error: Configuration property "apis.opensearch_api.access_token" is not defined
```

## Root Cause

The `config/default.js` file was missing several required configuration sections:
1. OpenSearch API configuration
2. ACS API base URL
3. JWT access token configuration
4. Database configuration

## Changes Made

### 1. Updated `config/default.js`

Added missing configuration sections:

```javascript
apis: {
  // ... existing configs ...
  
  // Added ACS API config
  acs_api: {
    baseUrl: ''
  },
  
  // Added JWT config
  jwt: {
    access_token: ''
  },
  
  // Added OpenSearch API config
  opensearch_api: {
    baseUrl: '',
    access_token: '',
    osdVersion: '1.0.0'
  }
},

// Added database config
db: {
  user: '',
  password: '',
  host: '',
  database: '',
  port: 5432
}
```

### 2. Updated `helpers/apis/OPENSEARCH.js`

Made the constructor more resilient to missing configuration:

**Before:**
```javascript
constructor () {
    const token = config.get('apis.opensearch_api.access_token');
    if (!token) {
        logger.warn('OpenSearch access token not configured, using placeholder');
        this.authorizationHeader = {Authorization: `Bearer changeme`};
    } else {
        this.authorizationHeader = {Authorization: `Bearer ${token}`};
    }
    
    if (!URL) {
        throw new Error('OpenSearch API base URL not configured');
    }
}
```

**After:**
```javascript
constructor () {
    // Handle missing configuration gracefully
    let token;
    try {
        token = config.has('apis.opensearch_api.access_token') 
            ? config.get('apis.opensearch_api.access_token') 
            : null;
    } catch (error) {
        logger.warn('OpenSearch access token configuration not found', { error: error.message });
        token = null;
    }
    
    if (!token) {
        logger.warn('OpenSearch access token not configured, using placeholder');
        this.authorizationHeader = {Authorization: `Bearer changeme`};
    } else {
        this.authorizationHeader = {Authorization: `Bearer ${token}`};
    }
    
    if (!URL) {
        logger.warn('OpenSearch API base URL not configured');
    }
}
```

**Key Changes:**
- Uses `config.has()` to check if property exists before accessing
- Wraps in try-catch to handle configuration errors gracefully
- Logs warnings instead of throwing errors in constructor
- Throws errors only when methods are actually called (fail-late for optional services)

## Configuration Requirements

### Required for All Tests

These must be set in your environment-specific config file (e.g., `config/gctest.js`):

```javascript
apis: {
  jwt: {
    access_token: '<your-jwt-token>'
  },
  acs_api: {
    baseUrl: 'https://api.acs.example.com'
  },
  enterprise_api: {
    baseUrl: 'https://api.enterprise.example.com'
  },
  iris_api: {
    baseUrl: 'https://api.iris.example.com'
  },
  fstor_api: {
    baseUrl: 'https://api.fstor.example.com'
  },
  notify_api: {
    baseUrl: 'https://api.notify.example.com'
  },
  acs_identity: {
    access_token: '<your-acs-token>',
    baseUrl: 'https://identity.acs.example.com'
  }
}
```

### Optional (for OpenSearch tests)

```javascript
apis: {
  opensearch_api: {
    baseUrl: 'https://opensearch.example.com',
    access_token: '<your-opensearch-token>',
    osdVersion: '1.0.0'
  }
}
```

### Database (if using database features)

```javascript
db: {
  user: 'dbuser',
  password: 'dbpassword',
  host: 'db.example.com',
  database: 'notifications',
  port: 5432
}
```

## Testing

### Verify Configuration

Run smoke tests to verify configuration is correct:
```bash
npm run smoke
```

### Expected Warnings

You may see these warnings if optional services aren't configured:
- `OpenSearch access token not configured, using placeholder`
- `OpenSearch API base URL not configured`

These are normal if you're not using OpenSearch features.

### Configuration Errors

If you see errors like:
- `JWT access token not configured`
- `IRIS API base URL not configured`
- `Failed to get token: ACS identity access token not configured`

These indicate required configuration is missing. Check your environment-specific config file.

## Environment-Specific Configuration

The framework uses different config files for different environments:

- `config/default.js` - Base configuration with defaults
- `config/gcdev.js` - GC Dev environment
- `config/gctest.js` - GC Test environment
- `config/gcpreprod.js` - GC Pre-production
- `config/gcprod.js` - GC Production

Set the environment using:
```bash
NODE_ENV=gctest npm run smoke
```

Or in `.env` file:
```
NODE_ENV=gctest
```

## Troubleshooting

### Issue: "Configuration property X is not defined"

**Solution:** Add the missing property to `config/default.js` with an empty default value, then set the actual value in your environment-specific config.

### Issue: Tests fail with "X not configured"

**Solution:** Check that your environment-specific config file (e.g., `config/gctest.js`) has all required values set.

### Issue: "Cannot read property 'baseUrl' of undefined"

**Solution:** Ensure the parent object exists in config. For example, if `apis.opensearch_api.baseUrl` fails, make sure `apis.opensearch_api` object exists in config.

## Best Practices

1. **Always define defaults** in `config/default.js`
2. **Use empty strings** for required string values
3. **Use null or empty objects** for optional values
4. **Check with `config.has()`** before accessing optional config
5. **Fail fast for required config** - throw errors in constructors
6. **Fail late for optional config** - throw errors when methods are called
7. **Log warnings** for missing optional configuration

## Status

✅ Configuration errors fixed
✅ Tests can now start successfully
✅ Graceful handling of missing optional configuration
✅ Clear error messages for missing required configuration

## Next Steps

1. Set up your environment-specific configuration file
2. Add required API tokens and URLs
3. Run smoke tests to verify setup
4. Run full regression suite

## Related Files

- `config/default.js` - Base configuration
- `helpers/apis/OPENSEARCH.js` - OpenSearch client
- All API helper files in `helpers/apis/` - Use similar patterns
