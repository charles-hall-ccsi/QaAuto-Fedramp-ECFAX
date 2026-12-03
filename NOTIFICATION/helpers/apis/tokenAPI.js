const endpoints = require('./endpoints').acs;
const { config } = require('../common_libs');
const { requestToken } = require('../http');
const logger = require('../logger');

const URL = config.get('apis.acs_identity.baseUrl');
const tokenEndpoint = endpoints.tokens

class TokenAPI {
  /**
   * Get authentication token for a principal
   * @param {string} principalID - Principal ID to get token for
   * @returns {Promise<Object>} API response with token
   * @throws {Error} If principalID is invalid or request fails
   */
  static async getToken (principalID) {
    try {
      if (!principalID) {
        throw new Error('principalID is required');
      }
      
      if (!URL) {
        throw new Error('ACS identity base URL not configured');
      }
      
      const accessToken = config.get('apis.acs_identity.access_token');
      if (!accessToken) {
        throw new Error('ACS identity access token not configured');
      }
      
      return await requestToken({
        method: 'POST',
        url: URL + tokenEndpoint,
        payload: {
          principal_id: principalID
        },
        headers: { Authorization: `Bearer ${accessToken}`}
      });
    } catch (error) {
      logger.error('Failed to get token', { error: error.message, principalID });
      throw new Error(`Failed to get token: ${error.message}`);
    }
  }
}

module.exports = TokenAPI;