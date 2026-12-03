/**
 * Custom error classes for the test framework
 * Provides consistent error handling across the application
 */

const ErrorMetrics = require('./metrics');

/**
 * Base error class for all framework errors
 */
class TestFrameworkError extends Error {
  constructor(message, code, originalError = null, context = {}) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.originalError = originalError;
    this.context = context;
    this.timestamp = new Date().toISOString();
    
    // Maintains proper stack trace for where our error was thrown
    Error.captureStackTrace(this, this.constructor);
    
    // Record error in metrics
    try {
      const metrics = ErrorMetrics.getInstance();
      metrics.recordError(this, context);
    } catch (e) {
      // Silently fail if metrics recording fails
    }
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      context: this.context,
      timestamp: this.timestamp,
      stack: this.stack,
      originalError: this.originalError ? {
        message: this.originalError.message,
        stack: this.originalError.stack
      } : null
    };
  }
}

/**
 * HTTP/API related errors
 */
class ApiError extends TestFrameworkError {
  constructor(message, statusCode, originalError = null, context = {}) {
    super(message, `API_ERROR_${statusCode}`, originalError, context);
    this.statusCode = statusCode;
  }
}

/**
 * Configuration errors
 */
class ConfigurationError extends TestFrameworkError {
  constructor(message, originalError = null, context = {}) {
    super(message, 'CONFIGURATION_ERROR', originalError, context);
  }
}

/**
 * AWS service errors
 */
class AwsServiceError extends TestFrameworkError {
  constructor(message, service, originalError = null, context = {}) {
    super(message, `AWS_${service.toUpperCase()}_ERROR`, originalError, context);
    this.service = service;
  }
}

/**
 * File system errors
 */
class FileSystemError extends TestFrameworkError {
  constructor(message, operation, originalError = null, context = {}) {
    super(message, `FS_${operation.toUpperCase()}_ERROR`, originalError, context);
    this.operation = operation;
  }
}

/**
 * Authentication/Authorization errors
 */
class AuthenticationError extends TestFrameworkError {
  constructor(message, originalError = null, context = {}) {
    super(message, 'AUTHENTICATION_ERROR', originalError, context);
  }
}

/**
 * Validation errors
 */
class ValidationError extends TestFrameworkError {
  constructor(message, field, originalError = null, context = {}) {
    super(message, 'VALIDATION_ERROR', originalError, context);
    this.field = field;
  }
}

/**
 * Timeout errors
 */
class TimeoutError extends TestFrameworkError {
  constructor(message, timeoutMs, originalError = null, context = {}) {
    super(message, 'TIMEOUT_ERROR', originalError, context);
    this.timeoutMs = timeoutMs;
  }
}

/**
 * Test data errors
 */
class TestDataError extends TestFrameworkError {
  constructor(message, originalError = null, context = {}) {
    super(message, 'TEST_DATA_ERROR', originalError, context);
  }
}

/**
 * Error handler utility functions
 */
class ErrorHandler {
  /**
   * Wraps async functions with consistent error handling
   * @param {Function} fn - Async function to wrap
   * @param {Object} context - Additional context for error
   * @returns {Function} Wrapped function
   */
  static wrapAsync(fn, context = {}) {
    return async (...args) => {
      try {
        return await fn(...args);
      } catch (error) {
        if (error instanceof TestFrameworkError) {
          throw error;
        }
        throw new TestFrameworkError(
          `Error in ${fn.name || 'anonymous function'}: ${error.message}`,
          'WRAPPED_ERROR',
          error,
          context
        );
      }
    };
  }

  /**
   * Handles file system operations with proper error handling
   * @param {Function} operation - File system operation
   * @param {string} operationName - Name of the operation
   * @param {Object} context - Additional context
   * @returns {Promise<any>}
   */
  static async handleFileOperation(operation, operationName, context = {}) {
    try {
      return await operation();
    } catch (error) {
      // Ignore if directory already exists
      if (operationName === 'mkdir' && error.code === 'EEXIST') {
        return null;
      }
      
      throw new FileSystemError(
        `Failed to ${operationName}: ${error.message}`,
        operationName,
        error,
        context
      );
    }
  }

  /**
   * Handles AWS operations with proper error handling
   * @param {Function} operation - AWS operation
   * @param {string} serviceName - AWS service name
   * @param {Object} context - Additional context
   * @returns {Promise<any>}
   */
  static async handleAwsOperation(operation, serviceName, context = {}) {
    const ErrorMetrics = require('./metrics');
    const metrics = ErrorMetrics.getInstance();
    const startTime = Date.now();
    
    try {
      const result = await operation();
      const duration = Date.now() - startTime;
      
      // Record successful AWS operation
      metrics.recordAwsOperation({
        service: serviceName,
        operation: context.operation,
        success: true,
        duration
      });
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      
      // Record failed AWS operation
      metrics.recordAwsOperation({
        service: serviceName,
        operation: context.operation,
        success: false,
        duration,
        error
      });
      
      throw new AwsServiceError(
        `AWS ${serviceName} operation failed: ${error.message}`,
        serviceName,
        error,
        context
      );
    }
  }

  /**
   * Handles API requests with proper error handling
   * @param {Function} request - API request function
   * @param {Object} context - Additional context
   * @returns {Promise<any>}
   */
  static async handleApiRequest(request, context = {}) {
    try {
      return await request();
    } catch (error) {
      const statusCode = error.status || error.statusCode || 500;
      throw new ApiError(
        `API request failed: ${error.message}`,
        statusCode,
        error,
        context
      );
    }
  }

  /**
   * Safely executes a function and logs errors without throwing
   * @param {Function} fn - Function to execute
   * @param {Object} logger - Logger instance
   * @param {string} errorMessage - Error message prefix
   * @returns {Promise<any>}
   */
  static async safeExecute(fn, logger, errorMessage = 'Operation failed') {
    try {
      return await fn();
    } catch (error) {
      if (logger) {
        logger.error(`${errorMessage}: ${error.message}`, {
          error: error instanceof TestFrameworkError ? error.toJSON() : error
        });
      }
      return null;
    }
  }

  /**
   * Retries an operation with exponential backoff
   * @param {Function} operation - Operation to retry
   * @param {number} maxRetries - Maximum number of retries
   * @param {number} initialDelay - Initial delay in ms
   * @param {Array<string>} retryableErrors - Error codes to retry
   * @returns {Promise<any>}
   */
  static async retryWithBackoff(
    operation,
    maxRetries = 3,
    initialDelay = 1000,
    retryableErrors = ['ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED']
  ) {
    const ErrorMetrics = require('./metrics');
    const metrics = ErrorMetrics.getInstance();
    let lastError;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await operation();
        
        // Record successful retry if this wasn't the first attempt
        if (attempt > 0) {
          metrics.recordRetry(true);
        }
        
        return result;
      } catch (error) {
        lastError = error;
        
        // Don't retry if it's not a retryable error
        const isRetryable = retryableErrors.some(code => 
          error.code === code || 
          error.message?.includes(code) ||
          (error.originalError?.code === code)
        );
        
        if (!isRetryable || attempt === maxRetries) {
          // Record failed retry
          if (attempt > 0) {
            metrics.recordRetry(false);
          }
          throw error;
        }
        
        // Exponential backoff
        const delay = initialDelay * 2**attempt;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    throw lastError;
  }
}

module.exports = {
  TestFrameworkError,
  ApiError,
  ConfigurationError,
  AwsServiceError,
  FileSystemError,
  AuthenticationError,
  ValidationError,
  TimeoutError,
  TestDataError,
  ErrorHandler
};
