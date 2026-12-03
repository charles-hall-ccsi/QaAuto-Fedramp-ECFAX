const { createHttp } = require('../../shared/http');
const { logObject } = require('./utils');

const { request, requestToken } = createHttp({
  logObject,
  defaultTimeout: 240000,
  multipartStyle: 'files',
  logsFlag: false,
  errorStrategy: 'rawResponse',
  tokens: { requestToken: 'typeFirst' }
});

module.exports = {
  request,
  requestToken
};

