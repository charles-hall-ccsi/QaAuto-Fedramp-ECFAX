/**
 * Import required packages
 */
 const { config } = require('../common_libs');
 const { request } = require('../http');
 const endpoints = require('./endpoints').acs;
  
const URL = config.get('apis.acs_api.baseUrl')
 
 const susbcriptionGenericAttributesEndpoint = endpoints.susbscriptiongenericattributes
 const principalAttributesEndpoint = endpoints.principalAttributes
 
 class ACS {
    constructor () {    
      this.URL = URL;
    } 

    static authHeader() {
      const token = config.get('apis.jwt.access_token')
      return { Authorization: `Bearer ${token}` };
    }

    static authHeader2() {
      const token = config.get('apis.jwt.access_token2')
      return { Authorization: `Bearer ${token}` };
    }
    
   async getSUBinfo({ boundSub, allowErrors = false }) {
      return request({
        method: 'GET',
        url: this.URL + endpoints.subscriptions + boundSub,
        headers: { ...ACS.authHeader() },
        allowErrors,
      })
    }

        async getSUBinfo2({ boundSub, allowErrors = false }) {
      return request({
        method: 'GET',
        url: this.URL + endpoints.subscriptions + boundSub,
        headers: { ...ACS.authHeader2() },
        allowErrors,
      })
    }

    async patchSubscriptionGenericAttributes ({ subscriptionId,  reqPayload }) {
      const endpoint = susbcriptionGenericAttributesEndpoint.replace('{subscription_id}', subscriptionId)
      return request({
        method: 'PATCH',
        url: this.URL + endpoint,
        headers:   { ...ACS.authHeader() },
        payload: reqPayload,
        allowErrors: false
      });
    }

    async patchPrincipalAttributes ({ principalId,  reqPayload}) {
      const endpoint = principalAttributesEndpoint.replace('{principal_id}', principalId)
      return request({
        method: 'PATCH',
        url: this.URL + endpoint,
        headers:   { ...ACS.authHeader() },
        payload: reqPayload,
        allowErrors: false
      });
    }
 }
 
 module.exports = ACS;