const { config } = require('../common_libs');
const { requestToken, requestEAPIToken } = require('../http');
const endpoint = require('../endpoint');
const CONFIG = require('../../config/constants');

const URL = config.get(CONFIG.API.ACS_IDENTITY_BASE_URL);
const URL_EAPI = config.get(CONFIG.API.ENTERPRISE_API_BASE_URL);

const authentication = require('../authentication');

class TokenAPI {
  static async getToken (principalID) {
    return requestToken({
      method: 'POST',
      url: URL + endpoint.identity.mintToken,
      payload: {
        principal_id: principalID
      },
      headers: { Authorization: `Bearer ${config.get(CONFIG.API.ACS_IDENTITY_ACCESS_TOKEN)}`}
    });
  }

  static async getTokenEAPI ({ principalId, pkPrincipalID, tokenIssuer, tenantId, algorithm, keyId, expiration, loginAsEmail, loginAs, token, allowErrors = false } = {}) {
    return requestEAPIToken({
      method: 'POST',
      url: `${URL_EAPI  }/tokens`,
      payload: token || await authentication.eapiAuthentication({ principalId, pkPrincipalID, tokenIssuer, tenantId, algorithm, keyId, expiration, loginAsEmail, loginAs }),
      allowErrors
    });
  }
}

module.exports = TokenAPI;