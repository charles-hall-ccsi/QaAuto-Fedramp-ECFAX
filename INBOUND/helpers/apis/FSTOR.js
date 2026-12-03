/**
 * Import required packages
 */

const { config, lodash: { isEmpty } } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints').fstor;
  
const URL = config.get('apis.fstor_api.baseUrl')
 
const getFaxesEndpoint = endpoints.faxes
 
class FSTOR {
  constructor () {    
    this.authorizationHeader = {};
  } 

  static async getAuthHeader () {
    const ACCESSTOKEN = await config.get('apis.fstor_api.access_token')
    return { Authorization: `Bearer ${ACCESSTOKEN}` };
  }

  async authHeader () {
    if (isEmpty(this.authorizationHeader)) {
      this.authorizationHeader = await FSTOR.getAuthHeader()
    }
    return this.authorizationHeader;
  }

  async getFaxesFaxId ({ faxId, authorized = true }) {
    const getFaxesFaxIdEndpoint = `${getFaxesEndpoint}/${faxId}`
    return request({
      method: 'GET',
      url: URL + getFaxesFaxIdEndpoint,
      headers:  authorized ? { ...(await this.authHeader()) }: {},
      allowErrors: false
    });
  } 
  
  async getFaxesFaxIdImage ({ faxId, queryParams, authorized = true }) {
    const getFaxesFaxIdImagesEndpoint = `${getFaxesEndpoint}/${faxId}/images`
    return request({
      method: 'GET',
      url: URL + getFaxesFaxIdImagesEndpoint,
      headers:  authorized ? { ...(await this.authHeader()) }: {},
      parameters: queryParams,
      allowErrors: false
    });
  }
}
 
module.exports = FSTOR;