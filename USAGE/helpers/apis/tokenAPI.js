const endpoints = require('./endpoints').acs;
const { config } = require('../common_libs');
const { request, requestToken } = require('../http');

const URL = config.get('apis.acs_identity.baseUrl');
const tokenEndpoint = endpoints.tokens
const principalRolesEndpoint = '/api/crud/db_principal_roles';
const PLATFORM_ADMIN_ROLE_ID = '38d50ef8-32f4-42b6-8c51-c66a330e0911';

class TokenAPI {
  static async getToken (principalID) {
    return requestToken({
      method: 'POST',
      url: URL + tokenEndpoint,
      payload: {
        principal_id: principalID
      },
      headers: { Authorization: `Bearer ${config.get('apis.acs_identity.access_token')}`}
    });
  }

  // Returns true/false when the lookup succeeds, null when it fails (unknown).
  // Assumption: the body is either a bare array or an object wrapping the list (data/items/results/rows).
  static async principalHasRole (principalID, roleId) {
    const response = await request({
      method: 'GET',
      url: URL + principalRolesEndpoint,
      parameters: { principal: principalID },
      // The identity CRUD API requires the user JWT, not the ACS service token
      headers: { Authorization: `Bearer ${config.get('apis.jwt.access_token')}` },
      allowErrors: true
    });
    const status = response && response.status;
    if (!response || response instanceof Error || status < 200 || status >= 300) {
      console.warn(`WARNING: principal roles lookup failed (status ${status})`);
      return null;
    }
    const { body } = response;
    // Identity CRUD API returns a HAL body: { _embedded: { db_principal_roles: [...] }, page: {...} }
    // eslint-disable-next-line no-underscore-dangle
    const list = Array.isArray(body) ? body : ((body && ((body._embedded && body._embedded.db_principal_roles) || body.data || body.items || body.results || body.rows)) || null);
    if (!Array.isArray(list)) {
      console.warn('WARNING: unexpected principal roles response shape');
      return null;
    }
    return list.some((entry) => entry.role_id === roleId);
  }
}
TokenAPI.PLATFORM_ADMIN_ROLE_ID = PLATFORM_ADMIN_ROLE_ID;

module.exports = TokenAPI;