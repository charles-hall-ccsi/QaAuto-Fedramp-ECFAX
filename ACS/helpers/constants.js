/**
 * Application-wide constants
 */

module.exports = {
  // Subscription Types
  SUBSCRIPTION_TYPES: {
    FAX_INBOUND: 'FAX_INBOUND',
    FAX_OUTBOUND: 'FAX_OUTBOUND'
  },

  // Account Status
  ACCOUNT_STATUS: {
    ACTIVE: 'ACTIVE',
    INACTIVE: 'INACTIVE',
    SUSPENDED: 'SUSPENDED',
    CLOSED: 'CLOSED'
  },

  // TestRail Status IDs
  TESTRAIL_STATUS: {
    PASSED: 1,
    SKIPPED: 2,
    BLOCKED: 3,
    RETEST: 4,
    FAILED: 5
  },

  // HTTP Methods
  HTTP_METHODS: {
    GET: 'GET',
    POST: 'POST',
    PUT: 'PUT',
    PATCH: 'PATCH',
    DELETE: 'DELETE'
  },

  // Default Timeouts (in milliseconds)
  TIMEOUTS: {
    HTTP_REQUEST: 120000, // 2 minutes
    WAIT_UNTIL: 10000, // 10 seconds
    CHECK_INTERVAL: 5000 // 5 seconds
  },

  // Password Algorithm
  PASSWORD_ALGORITHM: {
    TYPE: 'PBKDF2',
    SALT_LENGTH: '8',
    ITERATIONS: '400000',
    HASH_WIDTH: '256'
  },

  // Default Values
  DEFAULTS: {
    CALLER_ID: '14809071910'
  }
};
