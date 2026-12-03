const { config } = require('../../common_libs');
const { request } = require('../../http');

const URL = config.get('apis.iris_usage.baseUrl');

class IrisUsageAPI {

  static getToken () {
    return config.get('jwt');
  }

  static authHeader () {
    return {
      Authorization: `Bearer ${IrisUsageAPI.getToken()}`
    };
  };

  static getUsageSummary ({ serviceKey, allowErrors = false, logs } = {}) {
    return request({
      method: 'GET',
      url: `${URL}/usage/summary`,
      parameters: {
        servicekey: serviceKey
      },
      headers: IrisUsageAPI.authHeader(),
      allowErrors,
      logs
    });
  }

  static getStatus ({ allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: `${URL}/status`,
      allowErrors
    });
  }

  static getStatusHealth ({ allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: `${URL}/status/health`,
      allowErrors
    });
  }

  static getStatusInfo ({ allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: `${URL}/status/info`,
      allowErrors
    });
  }

  static getStatusValidation ({ allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: `${URL}/status/validation`,
      allowErrors
    });
  }
}

module.exports = IrisUsageAPI;
