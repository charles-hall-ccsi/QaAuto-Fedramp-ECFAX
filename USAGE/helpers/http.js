const { createHttp } = require('../../shared/http');
const HttpAgentManager = require('../../shared/http/agent-manager');
const { logObject } = require('./utils');

const { request, requestToken } = createHttp({
  logObject,
  getAgent: () => HttpAgentManager.getInstance().getAgent(),
  defaultTimeout: 240000,
  multipartStyle: 'files',
  logsFlag: false,
  errorStrategy: 'usage',
  metrics: true,
  tokens: { requestToken: 'typeFirst' }
});

module.exports = {
  request,
  requestToken,
  HttpAgentManager
};

