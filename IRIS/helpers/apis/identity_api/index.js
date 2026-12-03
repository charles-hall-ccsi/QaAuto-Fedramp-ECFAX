const { config } = require('../../common_libs');
const { request } = require('../../http');

const URL = config.get('apis.identity.baseUrl');

class identityAPI {
  static getToken () {
    return config.get('apis.identity.token.value');
  }

  static authHeader () {
    return {
      Authorization: `Bearer ${identityAPI.getToken()}`
    };
  };

  static async mintUserToken ({ principalId, emailAddress, issueLiteToken = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: `${URL}/services/mint_user_token`,
      payload: {
        ...(principalId ? { principal_id: principalId } : {}),
        ...(emailAddress ? { principal_id: principalId } : {}),
        issue_lite_token: issueLiteToken
      },
      headers: identityAPI.authHeader(),
      allowErrors
    });
  }
}

module.exports = identityAPI;
