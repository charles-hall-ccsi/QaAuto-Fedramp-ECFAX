const { createHttp } = require('../../shared/http');
const { logObject } = require('./utils');

const { request, requestToken, requestEAPIToken } = createHttp({
  logObject,
  defaultTimeout: 120000,
  multipartStyle: 'files',
  logsFlag: false,
  errorStrategy: 'eapi',
  tokens: { requestToken: 'headersFirst', requestEAPIToken: true }
});

module.exports = {
  request,
  requestToken,
  requestEAPIToken
};

