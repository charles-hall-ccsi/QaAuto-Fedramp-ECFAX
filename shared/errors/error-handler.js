/* eslint-disable max-classes-per-file */
/**
 * Centralized error handling for IRIS test framework
 */

const logger = require('../logger');

class TestError extends Error {
  constructor(message, context = {}) {
    super(message);
    this.name = this.constructor.name;
    this.context = context;
    this.timestamp = new Date().toISOString();
    Error.captureStackTrace(this, this.constructor);
  }
}

class APIError extends TestError {
  constructor(message, response, context = {}) {
    super(message, context);
    this.response = {
      status: response?.status,
      statusText: response?.statusText,
      body: response?.body,
      headers: response?.headers
    };
  }
}

class ValidationError extends TestError {
  constructor(message, expected, actual, context = {}) {
    super(message, context);
    this.expected = expected;
    this.actual = actual;
  }
}

class TimeoutError extends TestError {
  constructor(message, duration, context = {}) {
    super(message, context);
    this.duration = duration;
  }
}

class ConfigurationError extends TestError {
  constructor(message, missingConfig, context = {}) {
    super(message, context);
    this.missingConfig = missingConfig;
  }
}

/**
 * Wraps an async function with error handling
 * @param {Function} fn - Async function to wrap
 * @param {Object} context - Additional context for error logging
 * @returns {Function} Wrapped function
 */
function withErrorHandling(fn, context = {}) {
  return async function (...args) {
    try {
      return await fn.apply(this, args);
    } catch (error) {
      handleError(error, context);
      throw error;
    }
  };
}

/**
 * Handles and logs errors with context
 * @param {Error} error - The error to handle
 * @param {Object} context - Additional context
 */
function handleError(error, context = {}) {
  const errorInfo = {
    name: error.name,
    message: error.message,
    context: error.context || context,
    timestamp: error.timestamp || new Date().toISOString(),
    stack: error.stack
  };

  if (error instanceof APIError) {
    errorInfo.response = error.response;
    logger.error('API Error:', errorInfo);
  } else if (error instanceof ValidationError) {
    errorInfo.expected = error.expected;
    errorInfo.actual = error.actual;
    logger.error('Validation Error:', errorInfo);
  } else if (error instanceof TimeoutError) {
    errorInfo.duration = error.duration;
    logger.error('Timeout Error:', errorInfo);
  } else if (error instanceof ConfigurationError) {
    errorInfo.missingConfig = error.missingConfig;
    logger.error('Configuration Error:', errorInfo);
  } else {
    logger.error('Unexpected Error:', errorInfo);
  }
}

/**
 * Retries an async function with exponential backoff
 * @param {Function} fn - Async function to retry
 * @param {Object} options - Retry options
 * @returns {Promise} Result of the function
 */
async function retryWithBackoff(fn, options = {}) {
  const {
    maxRetries = 3,
    initialDelay = 1000,
    maxDelay = 10000,
    backoffMultiplier = 2,
    shouldRetry = () => true,
    onRetry = () => {}
  } = options;

  let lastError;
  let currentDelay = initialDelay;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      return await fn();
    } catch (error) {
      lastError = error;

      if (attempt === maxRetries || !shouldRetry(error, attempt)) {
        throw error;
      }

      logger.warn(`Attempt ${attempt + 1} failed, retrying in ${currentDelay}ms...`, {
        error: error.message,
        attempt: attempt + 1,
        maxRetries
      });

      onRetry(error, attempt);

      const delayMs = currentDelay;
      // eslint-disable-next-line no-await-in-loop
      await new Promise(resolve => {
        setTimeout(resolve, delayMs);
      });

      currentDelay = Math.min(currentDelay * backoffMultiplier, maxDelay);
    }
  }

  throw lastError;
}

/**
 * Validates required configuration
 * @param {Object} config - Configuration object
 * @param {Array<string>} requiredKeys - Required configuration keys
 * @throws {ConfigurationError} If required keys are missing
 */
function validateConfig(config, requiredKeys) {
  const missing = [];

  for (const key of requiredKeys) {
    const keys = key.split('.');
    let value = config;

    for (const k of keys) {
      value = value?.[k];
      if (value === undefined || value === null || value === '') {
        missing.push(key);
        break;
      }
    }
  }

  if (missing.length > 0) {
    throw new ConfigurationError(
      `Missing required configuration: ${missing.join(', ')}`,
      missing
    );
  }
}

/**
 * Safely executes a function and returns a result object
 * @param {Function} fn - Function to execute
 * @returns {Promise<{success: boolean, data?: any, error?: Error}>}
 */
async function safeExecute(fn) {
  try {
    const data = await fn();
    return { success: true, data };
  } catch (error) {
    handleError(error);
    return { success: false, error };
  }
}

/**
 * Creates a timeout promise that rejects after specified duration
 * @param {number} ms - Timeout in milliseconds
 * @param {string} message - Error message
 * @returns {Promise}
 */
function createTimeout(ms, message = 'Operation timed out') {
  return new Promise((_, reject) => {
    setTimeout(() => {
      reject(new TimeoutError(message, ms));
    }, ms);
  });
}

/**
 * Races a promise against a timeout
 * @param {Promise} promise - Promise to race
 * @param {number} timeout - Timeout in milliseconds
 * @param {string} message - Timeout error message
 * @returns {Promise}
 */
async function withTimeout(promise, timeout, message) {
  return Promise.race([
    promise,
    createTimeout(timeout, message)
  ]);
}

module.exports = {
  TestError,
  APIError,
  ValidationError,
  TimeoutError,
  ConfigurationError,
  withErrorHandling,
  handleError,
  retryWithBackoff,
  validateConfig,
  safeExecute,
  createTimeout,
  withTimeout
};
