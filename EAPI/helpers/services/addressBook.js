const { config, format } = require('../common_libs');
const { request } = require('../http');
const endpoint = require('../endpoint');
const { createContactBody, updateContactInfo } = require("../data/randomContactGenerator");
const CONFIG = require('../../config/constants');

const URL = config.get(CONFIG.API.ENTERPRISE_API_BASE_URL);

class AddressBookAPI {
  constructor () {
    this.authorizationHeader = {};
  }

  async authHeader () {
      const token = config.get(CONFIG.API.JWT_ACCESS_TOKEN);
      return { Authorization: `Bearer ${token}`}
  }

  async createContact ({ payload, payloadOptions, accessToken, allowErrors = false, headers, authorized = true } = {}) {
    return request({
      method: 'POST',
      url: URL + endpoint.faxServices.contacts,
      payload: payload || createContactBody(payloadOptions),
      headers: authorized ? { ...(await this.authHeader()),...headers } : accessToken,
      allowErrors
    });
  }

  async getContact ({ parameters = {}, headers, allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: URL + endpoint.faxServices.contacts,
      headers: { ...(await this.authHeader()),...headers },
      allowErrors,
      parameters
    });
}

  async getContactId ({ singleContactId, accessToken, parameters = {},headers, allowErrors = false } = {}) {
    return request({
      method: 'GET',      
      url: format(URL + endpoint.faxServices.contactId, { contactId: singleContactId }),
      headers: accessToken || { ...(await this.authHeader()),...headers },
      allowErrors,
      parameters
    });
  }

  async getContactCount ({accessToken, parameters = {},headers, allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: URL + endpoint.faxServices.contactsCount,
      headers: accessToken || { ...(await this.authHeader()),...headers },
      allowErrors,
      parameters
    });
}

  async deleteContact ({ singleContactId,accessToken, parameters = {},headers, allowErrors = false } = {}) {
    return request({
      method: 'DELETE',
      url: format(URL + endpoint.faxServices.contactId, { contactId: singleContactId }),
      headers: accessToken || { ...(await this.authHeader()),...headers },
      allowErrors,
      parameters
    });
  }

  async updateContact ({ singleContactId, payload, payloadOptions,headers, allowErrors = false, authorized = true, accessToken } = {}) {
    return request({
      method: 'PUT',
      url: format(URL + endpoint.faxServices.contactId, { contactId: singleContactId }),
      payload: payload || updateContactInfo(payloadOptions),
      headers: authorized ? { ...(await this.authHeader()),...headers } : accessToken,
      allowErrors
    });
  }

  async deleteAddressBook ({ addressBookId, urlPath, accessToken, parameters = {}, headers, allowErrors = false } = {}) {
    return request({
      method: 'DELETE',
      url: urlPath || format(URL + endpoint.faxServices.addressbook, { addressBookId }),
      headers: accessToken || { ...(await this.authHeader()),...headers },
      allowErrors,
      parameters
    });
  }
}

module.exports = AddressBookAPI;
