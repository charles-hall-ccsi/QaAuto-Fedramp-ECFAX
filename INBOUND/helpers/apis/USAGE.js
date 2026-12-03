const { config } = require('../common_libs');
const { request } = require('../http');

const endpoints = require('./endpoints');

const URL = config.get('apis.iris_usage.baseUrl');
const usageSummaryEndpoint = endpoints.usage.summary;
const usageAttemptLogsEndpoint = endpoints.usage.attemptlogs;

class IRISUSAGE {
  constructor () {
    this.URL = URL;
  }

  static authHeader () {
    const token = config.get('apis.jwt.access_token');
    return { authorization: `Bearer ${token}` };
  }

  async getUsageSummary ({ queryParams, authorized = true }) {
    return request({
      method: 'GET',
      url: this.URL + usageSummaryEndpoint,
      headers: authorized ? { ...IRISUSAGE.authHeader() } : {},
      parameters: queryParams,
      allowErrors: false
    });
  }

  async getUsageAttemptLogs ({ usageId, authorized = true }) {
    const endpoint = usageAttemptLogsEndpoint.replace(`{usage_id}`, usageId);
    return request({
      method: 'GET',
      url: this.URL + endpoint,
      headers: authorized ? { ...IRISUSAGE.authHeader() } : {},
      allowErrors: false
    });
  }
}

module.exports = IRISUSAGE;
