const superagent = require('superagent');
const https = require('https');
const globalAgent = require('global-agent');

globalAgent.bootstrap();

const { parseString } = require('xml2js');
const { logObject } = require('./utils');

const myAgent = new https.Agent({ family: 4 });

const processError = ({ error, allowErrors, logs }) => {
  if (logs) logObject('Request error', error);
  if (allowErrors) {
    return error;
  }
  throw error;
};

function request ({ method, url, parameters, payload, attach, allowErrors, headers, type = 'json', requestTimeout = 120000, responseType, logs = true }) {
  if (logs) logObject('Request', { method, url, parameters, payload, headers, responseType, allowErrors, attach });

  const req = superagent(method, url)
    .agent(myAgent)
    // .retry(2)
    // Retries next status codes: 408, 413, 429, 500, 502, 503, 504, 521, 522, 524
    // and next errors: 'ETIMEDOUT', 'ECONNRESET', 'EADDRINUSE', 'ECONNREFUSED', 'EPIPE', 'ENOTFOUND', 'ENETUNREACH', 'EAI_AGAIN',
    .timeout({
      deadline: requestTimeout // Aborts request after N ms, 2 minutes by default
    });

  if (headers) req.set(headers);

  if (parameters) req.query(parameters);

  if (type === 'multipart') {
    Object.keys(payload).forEach((key) => {
      req.field(key, (typeof payload[key] === 'object') ? JSON.stringify(payload[key]) : payload[key]);
    });
    if (attach) {
      Object.keys(attach).forEach((key) => {
        req.attach(key, attach[key]);
      });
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

async function submit (req, allowErrors, logs) {
  const requestStartTime = new Date();
  try {
    const response = await req;
    if (typeof response === 'object' && logs) {
      logObject('Response', {
        status: response.status,
        headers: response.headers,
        body: response.body
      });
    }
    response.time = (new Date() - requestStartTime).toString();
    return response;
  } catch (error) {
    return processError({ error, allowErrors, logs });
  }
}

module.exports = {
  request
};
