const https = require('https');
const globalAgent = require('global-agent');
const { parseString } = require('xml2js');

globalAgent.bootstrap();

const superagent = require('superagent');
const { APIError } = require('./error-handler');
const { logObject } = require('./utils');

const myAgent = new https.Agent({ family: 4 });

const processError = ({ error, allowErrors, logs }) => {
  if (logs) logObject('Request error', error);
  
  const apiError = new APIError(
    error.message || 'HTTP request failed',
    error.response,
    {
      method: error.method,
      url: error.url,
      status: error.status
    }
  );
  
  if (allowErrors) {
    return apiError;
  }
  throw apiError;
};

function request({ method, url, parameters, payload, allowErrors, headers, type = 'json', requestTimeout = 120000, responseType, attach, logs = true }) {
  if (logs) logObject('Request', { type, attach, method, url, parameters, payload, headers, responseType, allowErrors });

  const req = superagent(method, url)
    .agent(myAgent)
    .timeout({
      deadline: requestTimeout
    });

  if (headers) req.set(headers);

  if (parameters) req.query(parameters);

  if (type === 'multipart') {

    Object.keys(payload).forEach((key) => {
      if (typeof payload[key] === 'object') {
        req.field(key, JSON.stringify(payload[key]));
      } else {
        req.field(key, payload[key]);
      }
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

async function submit(req, allowErrors, logs) {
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
