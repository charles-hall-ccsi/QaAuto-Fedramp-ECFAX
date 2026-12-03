const { config, lodash: { isEmpty } } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints').eapi;

const URL = config.get('apis.enterprise_api.baseUrl')
const username = "username"
const password = "this is invalid password"

const tokenEndpoint = endpoints.tokens
const sendFaxesEndpoint = endpoints.sendfaxes

class EAPI {

  constructor () {    
    this.authorizationHeader = {};
  } 

  static async postAccessToken() {
    const base64EncodedCredentials = Buffer.from(`${username}:${password}`).toString('base64')
    const result = await request({
      method: 'POST',
      url: URL + tokenEndpoint,
      payload: { grant_type: 'client_credentials' },
      type: 'form',
      headers: {
        Authorization: `Basic ${base64EncodedCredentials}`
      },
      allowErrors: false
    })
    return result.body.access_token
  }

  static async getAuthHeader () {
    const ACCESSTOKEN = await this.postAccessToken()
    return { Authorization: `Bearer ${ACCESSTOKEN}` };
  }

  async authHeader () {
    if (isEmpty(this.authorizationHeader)) {
      this.authorizationHeader = await EAPI.getAuthHeader()
    }
    return this.authorizationHeader;
  }

  async postFax ({additionalHeaders, reqPayload, authorized = true}) {
    return request({
      method: 'POST',
      url: URL + sendFaxesEndpoint,
      headers: authorized ? { ...(await this.authHeader()), ...additionalHeaders } : additionalHeaders,
      payload: reqPayload,
      allowErrors: false
    });
  }
}

module.exports = EAPI;