const path = require('path');
const { config, format, lodash: { isEmpty } } = require('../common_libs');
const { request } = require('../http');
const endpoint = require('../endpoint');
const TokenAPI = require('./tokenAPI');
const CONFIG = require('../../config/constants');

const URL = config.get(CONFIG.API.ENTERPRISE_API_BASE_URL);

const templateDefaultFile = {
  name: 'file',
  path: path.resolve('helpers/test_files/TemplateFile.rtf')
}

class CoverPageApi {
  constructor() {
    this.authorizationHeader = {};
  }

  static authHeaderA() {
    const token = config.get(CONFIG.API.JWT_ACCESS_TOKEN);
    return { Authorization: `Bearer ${token}` };
  }

 // async getAuthToken() {
 //    this.authorizationHeader = await CoverPageApi.getMyAccountToken();
 //   return this.authorizationHeader;
 // }

 // async getAuthTokenV2(tokenType) {
 //   this.authorizationHeader = await CoverPageApi.getMyAccountTokenV2(tokenType);
 //   return this.authorizationHeader;
 // }

  // static async getMyAccountToken() {
  //  let token
  //  if (config.get('env').includes('prod')) {
  //    token = config.get('account_details.jwt');
  //  } else if (config.get('coverpage.myaccount_token') !== '') {
  //      token = config.get('coverpage.myaccount_token')
  //    } else {
  //    const principalId = config.get('coverpage.principle_template_owner_id')
  //    token = await TokenAPI.getToken(principalId);
  //    token = token.text
  //  }
  //  return { Authorization: `Bearer ${token}` };
  // }

   async authHeader () {
    if (isEmpty(this.authorizationHeader)) {
      this.authorizationHeader = await CoverPageApi.authHeaderA();
    }
    return this.authorizationHeader;
   };

  // static async getMyAccountTokenV2(tokenType) {
  //  let envToken;
  //  if (tokenType === 'accountadmin1') {
  //    envToken = config.get('account_details.eapi_token_account_1');
  //  }
  //  else if (tokenType === 'accountadmin2') {
  //    envToken = config.get('account_details.eapi_token_account_2');
  //  }
  //  else if (tokenType === 'principal1') {
  //    envToken = config.get('account_details.eapi_token_principal_1');
  //  }
  //  else if (tokenType === 'principal2') {
  //    envToken = config.get('account_details.eapi_token_principal_2');
  //  }
  //  else {
  //    envToken = process.env.EAPI_TOKEN;
  //  }
  //  return { Authorization: `Bearer ${envToken}` };
  // }

  async createTemplate({ payload, files = [templateDefaultFile], headers = { 'content-type': 'multipart/form-data' }, additionalHeaders = {}, authorized = true, allowErrors = false, requestTimeout } = {}) {
    return request({
      method: 'POST',
      url: URL + endpoint.coverpage.createTemplate,
      type: 'multipart',
      payload: {
        metadata: payload
      },
      files,
      headers: authorized ? { ...(await this.authHeader()), ...headers, ...additionalHeaders } : { ...headers, ...additionalHeaders },
      allowErrors,
      requestTimeout
    })
  }

  async createTemplateV2({ payload, files = [templateDefaultFile], headers = { 'content-type': 'multipart/form-data' }, tokenType, allowErrors = false, requestTimeout } = {}) {
    return request({
      method: 'POST',
      url: URL + endpoint.coverpage.createTemplate,
      type: 'multipart',
      payload: {
        metadata: payload
      },
      files,
      headers: { ...(await this.getAuthTokenV2(tokenType)), ...headers },
      allowErrors,
      requestTimeout
    })
  }

  async getCoverPageTemplate({ templateId, parameters = {}, headers = {}, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(URL + endpoint.coverpage.getCoverPageTemplateFile, { templateId }),
      parameters,
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async getCoverPageTemplateV2({ templateId, parameters = {}, headers = {}, tokenType, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(URL + endpoint.coverpage.getCoverPageTemplateFile, { templateId }),
      parameters,
      headers: { ...(await this.getAuthTokenV2(tokenType)), ...headers },
      allowErrors
    });
  }

  async updateCoverpageTemplate({ inputTemplateId, payload, files = [templateDefaultFile], headers = { 'content-type': 'multipart/form-data' }, authorized = true, allowErrors = false } = {}) {
    return request({
      method: 'PUT',
      url: format(URL + endpoint.coverpage.updateCoverPage, { templateId: inputTemplateId }),
      type: 'multipart',
      payload: { metadata: payload },
      files,
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async updateCoverpageTemplateV2({ inputTemplateId, payload, files = [templateDefaultFile], parameters = {}, headers = { 'content-type': 'multipart/form-data' }, tokenType, allowErrors = false } = {}) {
    return request({
      method: 'PUT',
      url: format(URL + endpoint.coverpage.updateCoverPage, { templateId: inputTemplateId }),
      type: 'multipart',
      payload: { metadata: payload },
      files,
      headers: { ...(await this.getAuthTokenV2(tokenType)), ...headers },
      parameters,
      allowErrors
    });
  }

  async deleteCoverPageTemplate({ inputTemplateId, headers = { 'content-type': 'multipart/form-data' }, authorized = true, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(URL + endpoint.coverpage.deleteCoverPage, { templateId: inputTemplateId }),
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async deleteCoverPageTemplateV2({ inputTemplateId, headers = { 'content-type': 'multipart/form-data' }, tokenType, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(URL + endpoint.coverpage.deleteCoverPage, { templateId: inputTemplateId }),
      headers: { ...(await this.getAuthTokenV2(tokenType)), ...headers },
      allowErrors
    });
  }


  async assignTemplateToUser({ inputTemplateId, inputPrincipleId, headers = {}, authorized = true, allowErrors = false }) {
    return request({
      method: 'PUT',
      url: `${URL}${endpoint.coverpage.assignCoverPageToPrinciple}${inputTemplateId}/assignbyprincipal/${inputPrincipleId}`,
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async assignTemplateToUserV2({ inputTemplateId, inputPrincipleId, headers = {}, tokenType, allowErrors = false }) {
    return request({
      method: 'PUT',
      url: `${URL}${endpoint.coverpage.assignCoverPageToPrinciple}${inputTemplateId}/assignbyprincipal/${inputPrincipleId}`,
      headers: { ...(await this.getAuthTokenV2(tokenType)), ...headers },
      allowErrors
    });
  }

  async getTemplateForUser({ inputprincipalId, headers = {}, authorized = true, parameters, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(URL + endpoint.coverpage.ListCoverpageByPriciple, { principalId: inputprincipalId }),
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      parameters,
      allowErrors
    });
  }

  async getTemplatesForUser({ inputprincipalId, headers = {}, authorized = true, parameters = {}, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(URL + endpoint.coverpage.ListCoverpagesByPriciple, { principalId: inputprincipalId }),
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      parameters,
      allowErrors
    });
  }

  async getAllTemplateForUserV2({ inputprincipalId, headers = {}, tokenType, allowErrors = false }) {
    return request({
      method: 'GET',
      url: `${URL}${endpoint.coverpage.ListAllCoverpageByPrinciple}${inputprincipalId}/all`,
      headers: { ...(await this.getAuthTokenV2(tokenType)), ...headers },
      allowErrors
    });
  }

  async getTemplateForUserV2({ inputprincipalId, headers = {}, tokenType, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(URL + endpoint.coverpage.ListCoverpageByPriciple, { principalId: inputprincipalId }),
      headers: { ...(await this.getAuthTokenV2(tokenType)), ...headers },
      allowErrors
    });
  }

  async assignTemplateToAccount({ inputTemplateId, inputAccountId, headers = {}, authorized = true, allowErrors = false }) {
    return request({
      method: 'PUT',
      url: `${URL}${endpoint.coverpage.assignCoverPageToPrinciple}${inputTemplateId}/assignbyaccount/${inputAccountId}`,
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async assignTemplateToAccountV2({ inputTemplateId, inputAccountId, headers = {}, tokenType, allowErrors = false }) {
    return request({
      method: 'PUT',
      url: `${URL}${endpoint.coverpage.assignCoverPageToPrinciple}${inputTemplateId}/assignbyaccount/${inputAccountId}`,
      headers: { ...(await this.getAuthTokenV2(tokenType)), ...headers },
      allowErrors
    });
  }


  async getTemplateForAccount({ inputAccountId, querystringParam, headers = {}, authorized = true, parameters = {},  allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(URL + endpoint.coverpage.ListCoverpageByAccount, { accountId: inputAccountId }),
      parameters: {
        ...(querystringParam ? { recursive: querystringParam } : parameters)
      },
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async getTemplateForAccountV2({ inputAccountId, querystringParam, headers = {}, tokenType, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(URL + endpoint.coverpage.ListCoverpageByAccount, { accountId: inputAccountId }),
      parameters: {
        ...(querystringParam ? { recursive: querystringParam } : {})
      },
      headers: { ...(await this.getAuthTokenV2(tokenType)), ...headers },
      allowErrors
    });
  }


  async assignTemplateToTenent({ inputTemplateId, headers = {}, authorized = true, allowErrors = false }) {
    return request({
      method: 'PUT',
      url: format(URL + endpoint.coverpage.assignCoverPageToTenent, { templateId: inputTemplateId }),
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async assignTemplateToTenentV2({ inputTemplateId, headers = {}, tokenType, allowErrors = false }) {
    return request({
      method: 'PUT',
      url: format(URL + endpoint.coverpage.assignCoverPageToTenent, { templateId: inputTemplateId }),
      headers: { ...(await this.getAuthTokenV2(tokenType)), ...headers },
      allowErrors
    });
  }

  async getCoverpage({ inputpayload, files = [templateDefaultFile], headers = { 'content-type': 'application/json' }, additionalHeaders = {}, authorized = true, allowErrors = false, requestTimeout } = {}) {
    return request({
      method: 'POST',
      url: URL + endpoint.coverpage.getCoverPage,
      payload: inputpayload,
      files,
      headers: authorized ? { ...(await this.authHeader()), ...headers, ...additionalHeaders } : { ...headers, ...additionalHeaders },
      allowErrors,
      requestTimeout
    })
  }

  async getCoverpageV2({ inputpayload, files = [templateDefaultFile], headers = { 'content-type': 'application/json' }, tokenType, allowErrors = false, requestTimeout } = {}) {
    return request({
      method: 'POST',
      url: URL + endpoint.coverpage.getCoverPage,
      payload: inputpayload,
      files,
      headers: { ...(await this.getAuthTokenV2(tokenType)), ...headers },
      allowErrors,
      requestTimeout
    })
  }

  async getCoverpageById({ inputpayload, inputTemplateId, files = [templateDefaultFile], headers = { 'content-type': 'application/json' }, additionalHeaders = {}, authorized = true, allowErrors = false, requestTimeout } = {}) {
    return request({
      method: 'POST',
      url: `${URL}${endpoint.coverpage.getCoverPage}/${inputTemplateId}`,
      payload: inputpayload,
      files,
      headers: authorized ? { ...(await this.authHeader()), ...headers, ...additionalHeaders } : { ...headers, ...additionalHeaders },
      allowErrors,
      requestTimeout
    })
  }

  async getCoverpageByIdV2({ inputpayload, inputTemplateId, files = [templateDefaultFile], headers = { 'content-type': 'application/json' }, tokenType, allowErrors = false, requestTimeout } = {}) {
    return request({
      method: 'POST',
      url: `${URL}${endpoint.coverpage.getCoverPage}/${inputTemplateId}`,
      payload: inputpayload,
      files,
      headers: { ...(await this.getAuthTokenV2(tokenType)), ...headers },
      allowErrors,
      requestTimeout
    })
  }

  async isOrphanPresent(jsonPayload) {
    let isOrphanPresent = false;
    for (const element of jsonPayload.templates) {
      let counter = element
      if (!Object.prototype.hasOwnProperty.call(counter,'owner_id')) {
        isOrphanPresent = true;
        break;
      }
    }
    return isOrphanPresent;
  }

};
module.exports = CoverPageApi;