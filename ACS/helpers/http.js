const { createHttp } = require('../../shared/http');
const { logObject } = require('./utils');

const { request } = createHttp({
  logObject,
  defaultTimeout: 120000,
  multipartStyle: 'attach',
  logsFlag: true,
  requestLogExtras: ['attach'],
  errorStrategy: 'raw'
});

module.exports = {
  request
};

