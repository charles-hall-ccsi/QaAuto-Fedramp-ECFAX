const superagent = require('superagent');
const https = require('https');
const globalAgent = require('global-agent');

globalAgent.bootstrap();

const myAgent = new https.Agent({ family: 4 });
const { parseString } = require('xml2js');
const { logObject } = require('./utils');

const processError = ({ error, allowErrors, logs }) => {
  if (logs) logObject('Request error', error);
  if(error.rawResponse){
    return error.rawResponse;
  }
  if (allowErrors) {
    return error;
  }
  throw error;
};

function requestToken ({ method, url, payload, allowErrors = false, headers, type = 'json', responseType }) {
  logObject('Request', { method, url, headers, responseType, allowErrors });

  const req = superagent(method, url)
    .agent(myAgent);

    req.type(type);
    req.set(headers)
    req.send(payload);

  return submit(req, allowErrors);
}


function request ({ method, url, parameters, payload, files = [], allowErrors, headers, type = 'json', requestTimeout = 240000, responseType }) {
  logObject('Request', { method, url, parameters, payload, headers, responseType, allowErrors });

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
    return processError({ error, allowErrors });
  }
}

module.exports = {
  request,
  requestToken
};
