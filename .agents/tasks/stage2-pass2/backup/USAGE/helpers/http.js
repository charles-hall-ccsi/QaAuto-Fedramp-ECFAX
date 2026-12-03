const superagent = require('superagent');
const https = require('https');
const globalAgent = require('global-agent');

globalAgent.bootstrap();

const { parseString } = require('xml2js');
const { logObject } = require('./utils');
const { ApiError } = require('./errors');
const logger = require('./logger');
const ErrorMetrics = require('./metrics');

// Singleton HTTP agent with connection pooling
class HttpAgentManager {
  constructor() {
    if (HttpAgentManager.instance) {
      // eslint-disable-next-line no-constructor-return
      return HttpAgentManager.instance;
    }

    this.agent = new https.Agent({
      family: 4,
      keepAlive: true,
      keepAliveMsecs: 30000,
      maxSockets: 50,
      maxFreeSockets: 10,
      timeout: 60000,
      scheduling: 'lifo'
    });

    HttpAgentManager.instance = this;
  }

  getAgent() {
    return this.agent;
  }

  destroy() {
    if (this.agent) {
      this.agent.destroy();
      this.agent = null;
    }
  }

  static getInstance() {
    if (!HttpAgentManager.instance) {
      // eslint-disable-next-line no-new
      new HttpAgentManager();
    }
    return HttpAgentManager.instance;
  }

  static destroyInstance() {
    if (HttpAgentManager.instance) {
      HttpAgentManager.instance.destroy();
      HttpAgentManager.instance = null;
    }
  }
}

// Get the singleton agent
const getHttpAgent = () => HttpAgentManager.getInstance().getAgent();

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
  const apiError = new ApiError(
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
  
  throw apiError;
};

function requestToken ({ method, url, payload, allowErrors = false, headers, type = 'json', responseType }) {
  logObject('Request', { method, url, headers, responseType, allowErrors });

  const req = superagent(method, url)
    .agent(getHttpAgent());

    req.type(type);
    req.set(headers)
    req.send(payload);

  return submit(req, allowErrors);
}


function request ({ method, url, parameters, payload, files = [], allowErrors, headers, type = 'json', requestTimeout = 240000, responseType }) {
  logObject('Request', { method, url, parameters, payload, headers, responseType, allowErrors });

  const req = superagent(method, url)
    .agent(getHttpAgent())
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
  const metrics = ErrorMetrics.getInstance();
  let method; let url;
  
  try {
    // Extract request details for metrics
    method = req.method;
    url = req.url;
    
    const response = await req;
    const duration = new Date() - requestStartTime;
    
    if (typeof response === 'object') {
      logObject('Response', {
        status: response.status,
        headers: response.headers,
        body: response.body
      });
    }
    
    response.time = duration.toString();
    
    // Record successful API call
    metrics.recordApiCall({
      method,
      url,
      statusCode: response.status,
      duration,
      success: true
    });
    
    return response;
  } catch (error) {
    const duration = new Date() - requestStartTime;
    
    // Log error details
    logger.error('HTTP request failed', {
      error: error.message,
      status: error.status,
      url: error.response?.req?.url || url,
      method: error.response?.req?.method || method,
      duration
    });
    
    // Record failed API call
    metrics.recordApiCall({
      method: error.response?.req?.method || method,
      url: error.response?.req?.url || url,
      statusCode: error.status || 500,
      duration,
      success: false,
      error
    });
    
    return processError({ error, allowErrors, logs: true });
  }
}

module.exports = {
  request,
  requestToken,
  HttpAgentManager
};
