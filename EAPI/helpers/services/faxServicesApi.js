const path = require('path');
const { config, format, lodash: { isEmpty } } = require('../common_libs');
const { request } = require('../http');
const endpoint = require('../endpoint');
const { createFaxBody } = require('../data/faxServicesPayloadGenerator');
const { createFaxBodyMultipart } = require('../data/faxServicesPayloadGeneratorMultipart');
const CONFIG = require('../../config/constants');

const URL = config.get(CONFIG.API.ENTERPRISE_API_BASE_URL);

const defaultFile = {
  name: 'file',
  path: path.resolve('helpers/test_files/sample.pdf')
};

class FaxServicesAPI {
  constructor () {
    this.authorizationHeader = {};
  }

  static async getAuthHeader () {
      const token = config.get(CONFIG.API.JWT_ACCESS_TOKEN);
      return { Authorization: `Bearer ${token}`}
  }

  async authHeader () {
    if (isEmpty(this.authorizationHeader)) {
      this.authorizationHeader = await FaxServicesAPI.getAuthHeader();
    }
    return this.authorizationHeader;
  };

  static async getHealth ({ headers = {}, parameters = {} } = {}) {
    return request({
      method: 'GET',
      url: URL + endpoint.faxServices.health,
      headers,
      parameters
    });
  }

  static async getStatus ({ headers = {}, parameters = {} } = {}) {
    return request({
      method: 'GET',
      url: URL + endpoint.faxServices.status,
      headers,
      parameters
    });
  }
  

  async sendFax ({ payload, payloadOptions, headers = { 'service-key': config.account_details.outbound_servicekey }, authorized = true, allowErrors = false, requestTimeout } = {}) {
    return request({
      method: 'POST',
      url: URL + endpoint.faxServices.faxes,
      payload: payload || createFaxBody(payloadOptions),
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors,
      requestTimeout
    });
  }

  async sendFaxMultipart ({ payload, files = [defaultFile], payloadOptions, headers = { 'service-key': config.account_details.outbound_servicekey }, additionalHeaders = {}, authorized = true, allowErrors = false, requestTimeout } = {}) {
    return request({
      method: 'POST',
      url: URL + endpoint.faxServices.faxes,
      type: 'multipart',
      payload: {
        metadata: payload || JSON.stringify(createFaxBodyMultipart(payloadOptions))
      },
      files,
      headers: authorized ? { ...(await this.authHeader()), ...headers, ...additionalHeaders } : { ...headers, ...additionalHeaders },
      allowErrors,
      requestTimeout
    });
  }

  async getReceivedFaxes ({ parameters = {}, headers = { 'service-key': config.account_details.inbound_servicekey }, additionalHeaders, authorized = true, allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: URL + endpoint.faxServices.faxesReceived,
      headers: authorized ? { ...(await this.authHeader()), ...headers, ...additionalHeaders } : headers,
      parameters,
      allowErrors
    });
  }

  async getSentFaxes ({ parameters = {}, headers = { 'service-key': config.account_details.outbound_servicekey }, additionalHeaders, authorized = true, allowErrors = false } = {}) {
      return request({
      method: 'GET',
      url: URL + endpoint.faxServices.faxesSent,
      headers: authorized ? { ...(await this.authHeader()), ...headers, ...additionalHeaders } : headers,
      parameters,
      allowErrors
    });
  }

  async getFaxMetadata ({ faxId, headers = { 'service-key': config.account_details.outbound_servicekey }, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(URL + endpoint.faxServices.faxesFaxIdMetadata, { faxId }),
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async getFaxesMetadata ({ faxIds, headers = { 'service-key': config.account_details.outbound_servicekey }, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: URL + endpoint.faxServices.faxesMetadata,
      payload: { fax_ids: faxIds },
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async patchFaxMetadata ({ faxId, payload, headers = { 'service-key': config.account_details.outbound_servicekey }, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(URL + endpoint.faxServices.faxesFaxIdMetadata, { faxId }),
      payload,
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async getFaxImage ({ faxId, parameters = {}, headers = { 'service-key': config.account_details.outbound_servicekey }, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(URL + endpoint.faxServices.faxesFaxIdImage, { faxId }),
      parameters,
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async postNotifyPing ({ headers = { 'service-key': config.account_details.outbound_servicekey }, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: URL + endpoint.faxServices.notifyPing,
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async deleteFax ({ faxId, headers = { 'service-key': config.account_details.outbound_servicekey }, authorized = true, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(URL + endpoint.faxServices.faxesFaxId, { faxId }),
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async deleteFaxImage ({ faxId, parameters = {}, headers = { 'service-key': config.account_details.outbound_servicekey }, authorized = true, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(URL + endpoint.faxServices.faxesFaxIdImage, { faxId }),
      parameters,
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async deleteFaxMetadata ({ faxId, parameters = {}, headers = { 'service-key': config.account_details.outbound_servicekey }, authorized = true, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(URL + endpoint.faxServices.faxesFaxIdMetadata, { faxId }),
      parameters,
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async getNotifications ({ parameters = {}, headers = {'service-key': config.account_details.outbound_servicekey }, type, authorized = true, allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: URL + endpoint.faxServices.notify,
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      parameters,
      type,
      allowErrors
    });
  }

  async getAttributesadata ({ faxIds, headers , authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: URL + endpoint.faxServices.attributes,      
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async patchAttributesdata ({ faxId, payload, headers, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: URL + endpoint.faxServices.attributes,
      payload,
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }

  async getFullAuthToken ({ headers , authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: URL + endpoint.faxServices.fullauthtoken,      
      headers: authorized ? { ...(await this.authHeader()), ...headers } : headers,
      allowErrors
    });
  }
  
}

module.exports = FaxServicesAPI;