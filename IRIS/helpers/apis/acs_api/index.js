const { config } = require('../../common_libs');
const { request } = require('../../http');

const URL = config.get('apis.acs.baseUrl');

class acsAPI {
  
  static authHeader () {
    const token = config.get('apis.jwt.access_token');
    return { authorization: `Bearer ${token}` };
  }

  static async getSubscription ({ subscriptionId, allowErrors = false }) {
    return request({
      method: 'GET',
      url: `${URL}/subscriptions/${subscriptionId}`,
      headers: acsAPI.authHeader(),
      allowErrors
    });
  }

  static async getSubscriptionByFaxNumber ({ faxNumber, allowErrors = false }) {
    return request({
      method: 'GET',
      url: `${URL}/subscriptions/fax_inbound/${faxNumber}`,
      headers: acsAPI.authHeader(),
      allowErrors
    });
  }

  static async getSubscriptionPrincipals ({ subscriptionId, allowErrors = false }) {
    return request({
      method: 'GET',
      url: `${URL}/subscriptions/${subscriptionId}/principals`,
      headers: acsAPI.authHeader(),
      allowErrors
    });
  }

  static async getPrincipalById ({ principalId, allowErrors = false }) {
    return request({
      method: 'GET',
      url: `${URL}/principals/byid/${principalId}`,
      headers: acsAPI.authHeader(),
      allowErrors
    });
  }
}

module.exports = acsAPI;
