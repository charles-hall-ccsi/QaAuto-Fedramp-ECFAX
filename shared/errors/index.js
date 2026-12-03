// Two error families exist and are NOT merged: they share class names
// (ValidationError, TimeoutError, ConfigurationError) with different constructor signatures.
//   errorHandler    - IRIS family (TestError, APIError(message, response, context), helpers)
//   frameworkErrors - USAGE family (TestFrameworkError, ApiError(message, statusCode, ...), ErrorHandler)
const errorHandler = require('./error-handler');
const frameworkErrors = require('./framework-errors');
const ErrorMetrics = require('./metrics');

module.exports = { errorHandler, frameworkErrors, ErrorMetrics };
