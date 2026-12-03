/**
 * Import required packages
 */
const { config, lodash: { isEmpty } } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints');
  
const URL = config.get('apis.acs_api.baseUrl')

const susbcriptionCoreAttributesEndpoint = endpoints.psrv.susbscriptioncoreattributes
const susbcriptionGenericAttributesEndpoint = endpoints.psrv.patchSubscriptionGenerciAttributes

class ACS {
  constructor () {    
    this.authorizationHeader = {};
  } 

  static async getAuthHeader () {
    const ACCESSTOKEN = await config.get('apis.psrv.access_token')
    return { Authorization: `Bearer ${ACCESSTOKEN}` };
  }

  async authHeader () {
    if (isEmpty(this.authorizationHeader)) {
      this.authorizationHeader = await ACS.getAuthHeader()
    }
    return this.authorizationHeader;
  }

  async patchSubscriptionGenerciAttributes ({ subscriptionId,  reqPayload, authorized = true }) {
    const endpoint = susbcriptionGenericAttributesEndpoint.replace('{sub}', subscriptionId)
    return request({
      method: 'PATCH',
      url: URL + endpoint,
      headers:  authorized ? { ...(await this.authHeader()) }: {},
      payload: reqPayload,
      allowErrors: false
    });
  }

  async patchSubscriptionCoreAttributes ({ subscriptionId,  reqPayload, authorized = true }) {
    const endpoint = susbcriptionCoreAttributesEndpoint.replace('{subscription_id}', subscriptionId)
    return request({
      method: 'PATCH',
      url: URL + endpoint,
      headers:  authorized ? { ...(await this.authHeader()) }: {},
      payload: reqPayload,
      allowErrors: false
    });
  }
}
 
module.exports = ACS;