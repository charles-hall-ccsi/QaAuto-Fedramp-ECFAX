/* eslint-disable no-undef */

const { config, format } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints');

const URL = config.get('apis.iris_usage.baseUrl');

class IRISUSAGE {
  constructor() {
    this.URL = URL;
  }
  
  static authHeader() {    
    const token = config.get('apis.jwt.access_token');
    return { authorization: `Bearer ${token}` };
  }

  async getStatusInfo({allowErrors = false }){
    return request({
      method: 'GET',
      url: format(this.URL + endpoints.irisusage.health),
      headers: { ...IRISUSAGE.authHeader() },
      allowErrors,
    })
  }
 
  async getValidationInfo({allowErrors = false }){
    return request({
      method: 'GET',
      url: format(this.URL + endpoints.irisusage.validation),
      headers: { ...IRISUSAGE.authHeader() },
      allowErrors,
    })
  }

  async getHealthInfo({allowErrors = false }){
    return request({
      method: 'GET',
      url: format(this.URL + endpoints.irisusage.health),
      headers: { ...IRISUSAGE.authHeader() },
      allowErrors,
    })
  }

  async getIrisInfo({allowErrors = false }){
    return request({
      method: 'GET',
      url: format(this.URL + endpoints.irisusage.info),
      headers: { ...IRISUSAGE.authHeader() },
      allowErrors,
    })
  }

  async getUsageInfoData({servicekey, allowErrors = false }){
    return request({
      method: 'GET',
      url: format(this.URL + endpoints.irisusage.data, {service_key:servicekey}),
      headers: { ...IRISUSAGE.authHeader() },
      allowErrors,
    })
  }
 // url: format(this.URL + endpoints.iris.jobs, { job_id : jobId }),

}

module.exports = IRISUSAGE;
