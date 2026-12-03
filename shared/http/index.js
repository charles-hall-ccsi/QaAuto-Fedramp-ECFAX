// Shared HTTP helper. Each module's helpers/http.js calls createHttp() with the profile that
// preserves that module's previous behavior and re-exports the names it exported before.
const superagent = require('superagent');
const https = require('https');
const globalAgent = require('global-agent');
const { parseString } = require('xml2js');
const logger = require('../logger');
const strategies = require('./error-strategies');
const { ErrorMetrics } = require('../errors');

globalAgent.bootstrap();

const createHttp = ({
  logObject, // module utils logObject
  getAgent, // () => agent; default is one https.Agent({ family: 4 }) per factory call
  defaultTimeout = 120000,
  multipartStyle = 'attach', // 'attach' (attach object) | 'files' (files[] of { name, path })
  logsFlag = true, // true: honor the `logs` parameter; false: always log
  requestLogExtras = [], // request log text only: ['attach'] (trailing) | ['type', 'attach'] (leading)
  errorStrategy = 'raw', // raw | rawResponse | eapi | apiError | usage
  metrics, // true: ErrorMetrics + logger.error around each request (USAGE)
  tokens = {} // { requestToken: 'headersFirst' | 'typeFirst', requestEAPIToken: true }
}) => {
  const myAgent = getAgent ? null : new https.Agent({ family: 4 });
  const agentOf = getAgent || (() => myAgent);
  const strategyFactory = strategies[errorStrategy];
  const processError = strategyFactory({ logObject });

  async function submit(req, allowErrors, logs) {
    const requestStartTime = new Date();
    const errorLogs = logsFlag ? logs : strategyFactory.errorLogs;
    const responseLogs = logsFlag ? logs : true;
    const recorder = metrics ? ErrorMetrics.getInstance() : null;
    let method; let url;
    try {
      if (metrics) {
        // Extract request details for metrics
        method = req.method;
        url = req.url;
      }
      const response = await req;
      const duration = new Date() - requestStartTime;
      if (typeof response === 'object' && responseLogs) {
        logObject('Response', {
          status: response.status,
          headers: response.headers,
          body: response.body
        });
      }
      response.time = (metrics ? duration : (new Date() - requestStartTime)).toString();
      if (metrics) {
        // Record successful API call
        recorder.recordApiCall({
          method,
          url,
          statusCode: response.status,
          duration,
          success: true
        });
      }
      return response;
    } catch (error) {
      if (metrics) {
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
        recorder.recordApiCall({
          method: error.response?.req?.method || method,
          url: error.response?.req?.url || url,
          statusCode: error.status || 500,
          duration,
          success: false,
          error
        });
      }
      return processError({ error, allowErrors, logs: errorLogs, requestStartTime });
    }
  }

  function request({ method, url, parameters, payload, files = [], attach, allowErrors, headers, type = 'json', requestTimeout = defaultTimeout, responseType, logs = true }) {
    if (!logsFlag || logs) {
      const base = { method, url, parameters, payload, headers, responseType, allowErrors };
      if (requestLogExtras.includes('type')) {
        logObject('Request', { type, attach, ...base });
      } else if (requestLogExtras.includes('attach')) {
        logObject('Request', { ...base, attach });
      } else {
        logObject('Request', base);
      }
    }
    const req = superagent(method, url)
      .agent(agentOf())
      // .retry(2)
      // Retries next status codes: 408, 413, 429, 500, 502, 503, 504, 521, 522, 524
      // and next errors: 'ETIMEDOUT', 'ECONNRESET', 'EADDRINUSE', 'ECONNREFUSED', 'EPIPE', 'ENOTFOUND', 'ENETUNREACH', 'EAI_AGAIN',
      .timeout({
        deadline: requestTimeout // Aborts request after N ms
      });
    if (headers) req.set(headers);
    if (parameters) req.query(parameters);
    if (type === 'multipart') {
      if (multipartStyle === 'attach') {
        Object.keys(payload).forEach((key) => {
          req.field(key, (typeof payload[key] === 'object') ? JSON.stringify(payload[key]) : payload[key]);
        });
        if (attach) {
          Object.keys(attach).forEach((key) => {
            req.attach(key, attach[key]);
          });
        }
      } else {
        Object.keys(payload).forEach((key) => {
          req.field(key, payload[key]);
        });
        if (files.length) {
          files.forEach(file => req.attach(file.name, file.path));
        }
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
    return submit(req, allowErrors, logs);
  }

  const api = { request };

  if (tokens.requestToken) {
    api.requestToken = function requestToken({ method, url, payload, allowErrors = false, headers, type = 'json', responseType }) {
      logObject('Request', { method, url, headers, responseType, allowErrors });
      const req = superagent(method, url)
        .agent(agentOf());
      if (tokens.requestToken === 'headersFirst') {
        req.set(headers);
        req.type(type);
      } else {
        req.type(type);
        req.set(headers);
      }
      req.send(payload);
      return submit(req, allowErrors);
    };
  }

  if (tokens.requestEAPIToken) {
    api.requestEAPIToken = function requestEAPIToken({ method, url, payload, allowErrors = true, type = 'text/plain', responseType }) {
      logObject('Request', { method, url, responseType, allowErrors });
      const req = superagent(method, url)
        .agent(agentOf());
      req.type(type);
      req.send(payload);
      return submit(req, allowErrors);
    };
  }

  return api;
};

module.exports = { createHttp };
