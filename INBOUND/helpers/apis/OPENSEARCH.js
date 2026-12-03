/**
 * Import required packages
 */

const { config } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints').openSearch;
  
const URL = config.get('apis.opensearch_api.baseUrl')

const endpoint1 = endpoints.search
const endpoint2 = endpoints.dashboardSearch
 
class OPENSEARCH {
 
  constructor () {
    this.authorizationHeader = {Authorization: `Bearer changeme`};
  }
 
  async getMessagesDashboard ({ queryBody, authorized = false }) {
    const additionalHeaders = {
      'osd-name': "ip-172-16-35-67.us-gov-west-1.compute.internal",
      'osd-version': config.get('apis.opensearch_api.osdVersion')
    }
    return request({
      method: 'POST',
      url: URL + endpoint2,
      headers:  authorized ? { ...this.authorizationHeader, ...additionalHeaders }: additionalHeaders,
      payload: queryBody,
      allowErrors: false,
      requestTimeout: 180000 // 3 minutes timeout for OpenSearch queries (log searches can be slow)
    });
  }
     
  async getMessagesSearch ({ queryBody, authorized = false }) {
    return request({
      method: 'GET',
      url: URL + endpoint1,
      headers:  authorized ? { ...this.authorizationHeader}: {},
      payload: queryBody,
      allowErrors: false
    });
  } 
}
 
module.exports = OPENSEARCH;