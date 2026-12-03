// Error strategies for shared/http. Each strategy keeps one module's previous behavior.
// The two error families in shared/errors are not merged: IRIS uses errorHandler.APIError,
// USAGE uses frameworkErrors.ApiError.
// errorLogs: value passed as `logs` when the module has no `logs` flag (undefined = never logs).
const { errorHandler, frameworkErrors } = require('../errors');

// ACS, INBOUND: log the whole error, return it when allowed, otherwise throw it
const raw = ({ logObject }) => {
  const processError = ({ error, allowErrors, logs }) => {
    if (logs) logObject('Request error', error);
    if (allowErrors) {
      return error;
    }
    throw error;
  };
  return processError;
};

// NOTIFICATION: like raw, but a rawResponse is returned first
const rawResponse = ({ logObject }) => {
  const processError = ({ error, allowErrors, logs }) => {
    if (logs) logObject('Request error', error);
    if (error.rawResponse) {
      return error.rawResponse;
    }
    if (allowErrors) {
      return error;
    }
    throw error;
  };
  return processError;
};
rawResponse.errorLogs = false;

// EAPI: always log the error details, return rawResponse with timing, then raw error
const eapi = ({ logObject }) => {
  const processError = ({ error, allowErrors, requestStartTime }) => {
    // Always log errors for debugging
    const errorDetails = {
      message: error.message,
      status: error.status,
      code: error.code,
      method: error.method,
      url: error.url
    };
    // Add timing information if available
    if (requestStartTime) {
      errorDetails.time = (new Date() - requestStartTime).toString();
    }
    logObject('Request error', errorDetails);
    // If error has a rawResponse, return it (for specific error handling)
    if (error.rawResponse) {
      const response = error.rawResponse;
      if (requestStartTime) {
        response.time = (new Date() - requestStartTime).toString();
      }
      return response;
    }
    // If errors are allowed, return the error object
    if (allowErrors) {
      return error;
    }
    // Otherwise, throw the error
    throw error;
  };
  return processError;
};

// IRIS: always wrap in APIError (returned when errors are allowed, otherwise thrown)
const apiError = ({ logObject }) => {
  const { APIError } = errorHandler;
  const processError = ({ error, allowErrors, logs }) => {
    if (logs) logObject('Request error', error);
    const wrapped = new APIError(
      error.message || 'HTTP request failed',
      error.response,
      {
        method: error.method,
        url: error.url,
        status: error.status
      }
    );
    if (allowErrors) {
      return wrapped;
    }
    throw wrapped;
  };
  return processError;
};

// USAGE: rawResponse, raw error when allowed, otherwise a structured ApiError
const usage = ({ logObject }) => {
  const { ApiError } = frameworkErrors;
  const processError = ({ error, allowErrors, logs }) => {
    if (logs) logObject('Request error', error);
    // If raw response exists, return it
    if (error.rawResponse) {
      return error.rawResponse;
    }
    // If errors are allowed, return the error object
    if (allowErrors) {
      return error;
    }
    // Extract meaningful error information
    const statusCode = error.status || error.statusCode || 500;
    const errorMessage = error.message || 'Unknown error occurred';
    const responseBody = error.response?.body || error.response?.text || null;
    // Create structured API error
    const structured = new ApiError(
      errorMessage,
      statusCode,
      error,
      {
        url: error.response?.req?.url,
        method: error.response?.req?.method,
        responseBody,
        headers: error.response?.headers
      }
    );
    throw structured;
  };
  return processError;
};
usage.errorLogs = true;

module.exports = { raw, rawResponse, eapi, apiError, usage };
