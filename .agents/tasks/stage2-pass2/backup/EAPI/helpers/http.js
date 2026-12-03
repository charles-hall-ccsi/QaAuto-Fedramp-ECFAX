const superagent = require('superagent');
const https = require('https');
const globalAgent = require('global-agent');

globalAgent.bootstrap();

const myAgent = new https.Agent({ family: 4 });
const { parseString } = require('xml2js');
const { logObject } = require('./utils');

/**
 * Process HTTP request errors consistently
 * @param {Object} params - Error processing parameters
 * @param {Error} params.error - The error object from superagent
 * @param {boolean} params.allowErrors - Whether to return errors instead of throwing
 * @param {number} params.requestStartTime - Request start timestamp for timing
 * @returns {Object|Error} The error response or throws the error
 */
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

/**
 * Make an HTTP request for token retrieval
 * @param {Object} params - Request parameters
 * @param {string} params.method - HTTP method
 * @param {string} params.url - Request URL
 * @param {Object} params.payload - Request payload
 * @param {boolean} params.allowErrors - Whether to return errors instead of throwing
 * @param {Object} params.headers - Request headers
 * @param {string} params.type - Content type (default: 'json')
 * @param {string} params.responseType - Expected response type
 * @returns {Promise<Object>} Response object
 */
function requestToken ({ method, url, payload, allowErrors = false, headers, type = 'json', responseType }) {
  logObject('Request', { method, url, headers, responseType, allowErrors });

  const req = superagent(method, url)
    .agent(myAgent);
  req.set(headers);
  req.type(type);
  req.send(payload);

  return submit(req, allowErrors);
}

/**
 * Make an HTTP request for eAPI token retrieval
 * @param {Object} params - Request parameters
 * @param {string} params.method - HTTP method
 * @param {string} params.url - Request URL
 * @param {Object} params.payload - Request payload
 * @param {boolean} params.allowErrors - Whether to return errors instead of throwing (default: true)
 * @param {string} params.type - Content type (default: 'text/plain')
 * @param {string} params.responseType - Expected response type
 * @returns {Promise<Object>} Response object
 */
function requestEAPIToken ({ method, url, payload, allowErrors = true, type = 'text/plain', responseType }) {
  logObject('Request', { method, url, responseType, allowErrors });

  const req = superagent(method, url)
    .agent(myAgent);
  req.type(type);
  req.send(payload);

  return submit(req, allowErrors);
}

/**
 * Make a generic HTTP request
 * @param {Object} params - Request parameters
 * @param {string} params.method - HTTP method (GET, POST, PUT, PATCH, DELETE)
 * @param {string} params.url - Request URL
 * @param {Object} params.parameters - Query parameters
 * @param {Object} params.payload - Request payload/body
 * @param {Array} params.files - Files to upload (for multipart requests)
 * @param {boolean} params.allowErrors - Whether to return errors instead of throwing
 * @param {Object} params.headers - Request headers
 * @param {string} params.type - Content type ('json', 'multipart', 'xml')
 * @param {number} params.requestTimeout - Request timeout in milliseconds (default: 120000 = 2 minutes)
 * @param {string} params.responseType - Expected response type
 * @returns {Promise<Object>} Response object with status, headers, body, and time properties
 */
function request ({ method, url, parameters, payload, files = [], allowErrors, headers, type = 'json', requestTimeout = 120000, responseType }) {
  logObject('Request', { method, url, parameters, payload, headers, responseType, allowErrors });

  const req = superagent(method, url)
    .agent(myAgent)
    .timeout({
      deadline: requestTimeout // Aborts request after N ms, 2 minutes by default
    });

  if (headers) req.set(headers);

  if (parameters) req.query(parameters);

  if (type === 'multipart') {
    Object.keys(payload).forEach((key) => {
      req.field(key, payload[key]);
    });
    if (files.length) {
      files.forEach(file => req.attach(file.name, file.path));
    }
  } else if (type === 'xml') {
    req.send(payload);
  } else {
    req.type(type);
    req.send(payload);
  }

  if (responseType === 'xml') {
    req.buffer(true);
    req.parse((res, fn) => {
      res.text = '';
      res.on('data', (chunk) => {
        res.text += chunk;
      });
      res.on('end', () => {
        parseString(res.text, (err, result) => {
          if (err) {
            fn(null);
          } else {
            fn(null, result);
          }
        });
      });
    });
  }

  return submit(req, allowErrors);
}

async function submit (req, allowErrors) {
  const requestStartTime = new Date();
  try {
    const response = await req;
    if (typeof response === 'object') {
      logObject('Response', {
        status: response.status,
        headers: response.headers,
        body: response.body
      });
    }
    response.time = (new Date() - requestStartTime).toString();
    return response;
  } catch (error) {
    return processError({ error, allowErrors, requestStartTime });
  }
}

module.exports = {
  request,
  requestToken,
  requestEAPIToken
};
