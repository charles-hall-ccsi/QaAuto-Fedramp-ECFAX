const { format, config } = require('../../../common_libs');
const { request } = require('../../../http');

// Select how SCIM is going to try Identity / Web / Proxy
// const URL = config.get('apis.acs_identity.baseUrl');
// const URL = config.get('apis.web.baseUrl');
// const URL = config.get('apis.proxy.baseUrl');

// const URL2 = config.get('apis.acs_identity.baseUrl');
// const URL2 = config.get('apis.web.baseUrl');
 const URL = config.get('apis.web.baseUrl');
// const URL = config.get('apis.proxy.baseUrl');

// const URL2 = config.get('apis.acs_identity.baseUrl');
//  const URL2 = config.get('apis.web.baseUrl');
// const URL2 = config.get('apis.proxy.baseUrl');

class SCIM {
  constructor ({ URL2 }) {
    this.url = URL;
    this.url2 = URL2;
    this.accounURItPath ="/scim/v2/Accounts";
    this.created_principal_ids = [];
    this.created_account_ids = [];
  }

  async getV2Accounts ({ filter, sessionToken,  additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: `${this.url2}${this.accounURItPath}`,
      parameters: {        
        ...(filter ? { filter } : {})
      },
      headers: authorized ? { ...({ authorization: `Bearer ${sessionToken}` }), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postV2Accounts ({ payload, sessionToken,  additionalHeaders, authorized = true, allowErrors = false }) {
    const response = await request({
      method: 'POST',
      url: `${this.url2}${this.accounURItPath}`,
      payload,
      headers: authorized ? { ...({ authorization: `Bearer ${sessionToken}` }), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.id) {
      this.created_account_ids.push(response.body.id);
    }    
    return response;
  }

  async patchV2AccountByID ({ id, operations, sessionToken,  additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(`${this.url2}${this.accounURItPath}/{id}`, { id }),
      payload: {
        "schemas": [
          "urn:ietf:params:scim:api:messages:2.0:PatchOp"
        ],
        "Operations": operations
      },
      headers: authorized ? { ...({ authorization: `Bearer ${sessionToken}` }), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getV2AccountByID ({ id, sessionToken,  additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(`${this.url2}${this.accounURItPath}/{id}`, { id }),
      headers: authorized ? { ...({ authorization: `Bearer ${sessionToken}` }), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async deleteV2AccountByID ({ id, sessionToken,  additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url2}${this.accounURItPath}/{id}`, { id }),
      headers: authorized ? { ...({ authorization: `Bearer ${sessionToken}` }), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postV2Users ({ payload, sessionToken,  additionalHeaders, authorized = true, allowErrors = false }) {
    const response = await request({
      method: 'POST',
      url: `${this.url2}/scim/v2/Users`,
      payload,
      headers: authorized ? { ...({ authorization: `Bearer ${sessionToken}` }), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.id) {
      this.created_principal_ids.push(response.body.id);
    }
    if (
      response.body &&
      response.body['urn:ccsi:params:scim:schemas:extension:custom:2.0:User'] &&
      response.body['urn:ccsi:params:scim:schemas:extension:custom:2.0:User'].attributes &&
      response.body['urn:ccsi:params:scim:schemas:extension:custom:2.0:User'].attributes.primaryAccount &&
      response.body['urn:ccsi:params:scim:schemas:extension:custom:2.0:User'].attributes.primaryAccount !== ''
    ) {
      this.created_account_ids.push(response.body['urn:ccsi:params:scim:schemas:extension:custom:2.0:User'].attributes.primaryAccount);
    }
    return response;
  }

  async getV2UserByID ({ id, sessionToken,  additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(`${this.url2}/scim/v2/Users/{id}`, { id }),
      headers: authorized ? { ...({ authorization: `Bearer ${sessionToken}` }), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getV2Users ({ attributes, filter, sessionToken,  additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: `${this.url2}/scim/v2/Users`,
      parameters: {
        ...(attributes ? { attributes } : {}),
        ...(filter ? { filter } : {})
      },
      headers: authorized ? { ...({ authorization: `Bearer ${sessionToken}` }), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async patchV2UserByID ({ id, operations, sessionToken,  additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(`${this.url2}/scim/v2/Users/{id}`, { id }),
      payload: {
        "schemas": [
          "urn:ietf:params:scim:api:messages:2.0:PatchOp"
        ],
        "Operations": operations
      },
      headers: authorized ? { ...({ authorization: `Bearer ${sessionToken}` }), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async putV2UserByID ({ id, payload, sessionToken,  additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PUT',
      url: format(`${this.url2}/scim/v2/Users/{id}`, { id }),
      payload,
      headers: authorized ? { ...({ authorization: `Bearer ${sessionToken}` }), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async deleteV2UserByID ({ id, sessionToken,  additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url2}/scim/v2/Users/{id}`, { id }),
      headers: authorized ? { ...({ authorization: `Bearer ${sessionToken}` }), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }
}

module.exports = SCIM;
