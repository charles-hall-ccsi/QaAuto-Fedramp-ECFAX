const { config, lodash: { isEmpty } } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints').eapi;
const logger = require('../logger');

const URL = config.get('apis.enterprise_api.baseUrl')
const notifyApiEndpoint = endpoints.notifications
const sentFaxesEndpoint = endpoints.sendfaxes
const receivedFaxesEndpoint = endpoints.receivedfaxes

class EAPI {
    constructor () {    
      this.authorizationHeader = {};
      
      if (!URL) {
        throw new Error('Enterprise API base URL not configured');
      }
    } 

    /**
     * Get authorization header with JWT token
     * @returns {Promise<Object>} Authorization header object
     * @throws {Error} If JWT token is not configured
     */
    static async getAuthHeader () {
      try {
        const token = config.get('apis.jwt.access_token');
        if (!token) {
          throw new Error('JWT access token not configured');
        }
        return { Authorization: `Bearer ${token}`}
      } catch (error) {
        logger.error('Failed to get auth header', { error: error.message });
        throw error;
      }
    }

    /**
     * Get cached authorization header
     * @returns {Promise<Object>} Authorization header object
     */
    async authHeader () {
      try {
        if (isEmpty(this.authorizationHeader)) {
          this.authorizationHeader = await EAPI.getAuthHeader()
        }
        return this.authorizationHeader;
      } catch (error) {
        logger.error('Failed to get cached auth header', { error: error.message });
        throw error;
      }
    }

    /**
     * Get notifications from EAPI
     * @param {Object} options - Request options
     * @param {Object} options.additionalHeaders - Additional HTTP headers
     * @param {Object} options.queryParams - Query parameters
     * @param {boolean} [options.authorized=true] - Include auth header
     * @returns {Promise<Object>} API response
     */
    async getNotifications ({additionalHeaders = {}, queryParams = {}, authorized = true}) {
      try {
        return await request({
          method: 'GET',
          url: URL + notifyApiEndpoint,
          parameters: queryParams,
          headers: authorized ? { ...(await this.authHeader()), ...additionalHeaders } : additionalHeaders,
          allowErrors: true
        });
      } catch (error) {
        logger.error('Failed to get notifications', { error: error.message, queryParams });
        throw new Error(`Failed to get notifications: ${error.message}`);
      }
    }

    /**
     * Send a fax via EAPI
     * @param {Object} options - Request options
     * @param {Object} options.additionalHeaders - Additional HTTP headers
     * @param {Object} options.reqPayload - Fax payload
     * @param {boolean} [options.authorized=true] - Include auth header
     * @returns {Promise<Object>} API response
     * @throws {Error} If payload is invalid or request fails
     */
    async postFax ({additionalHeaders = {}, reqPayload, authorized = true}) {
      try {
        if (!reqPayload) {
          throw new Error('reqPayload is required');
        }
        
        return await request({
          method: 'POST',
          url: URL + sentFaxesEndpoint,
          headers: authorized ? { ...(await this.authHeader()), ...additionalHeaders } : additionalHeaders,
          payload: reqPayload,
          allowErrors: false
        });
      } catch (error) {
        logger.error('Failed to send fax', { error: error.message });
        throw new Error(`Failed to send fax: ${error.message}`);
      }
    }

  /**
   * Send a fax with file attachments via EAPI
   * @param {Object} options - Request options
   * @param {Object} options.additionalHeaders - Additional HTTP headers
   * @param {Object} options.payload - Fax metadata
   * @param {Array} [options.files=[]] - File attachments
   * @param {boolean} [options.authorized=true] - Include auth header
   * @returns {Promise<Object>} API response
   * @throws {Error} If payload is invalid or request fails
   */
  async postFaxMultipart ({additionalHeaders = {}, payload, files = [], authorized = true}) {
    try {
      if (!payload) {
        throw new Error('payload is required');
      }
      
      return await request({
        method: 'POST',
        url: URL + sentFaxesEndpoint,
        type: 'multipart',
        headers: authorized ? { ...(await this.authHeader()), ...additionalHeaders } : additionalHeaders,
        payload: {
          metadata: payload
        },
        files,
        allowErrors: true
      });
    } catch (error) {
      logger.error('Failed to send multipart fax', { error: error.message, fileCount: files.length });
      throw new Error(`Failed to send multipart fax: ${error.message}`);
    }
  }

  /**
   * Get received faxes from EAPI
   * @param {Object} options - Request options
   * @param {Object} [options.parameters={}] - Query parameters
   * @param {Object} [options.additionalHeaders={}] - Additional HTTP headers
   * @param {boolean} [options.authorized=true] - Include auth header
   * @param {boolean} [options.allowErrors=false] - Allow error responses
   * @returns {Promise<Object>} API response
   */
  async getReceivedFaxes ({ parameters = {}, additionalHeaders = {}, authorized = true, allowErrors = false } = {}) {
    try {
      return await request({
        method: 'GET',
        url: URL + receivedFaxesEndpoint,
        headers: authorized ? { ...(await this.authHeader()), ...additionalHeaders } : additionalHeaders,
        parameters,
        allowErrors
      });
    } catch (error) {
      logger.error('Failed to get received faxes', { error: error.message, parameters });
      throw new Error(`Failed to get received faxes: ${error.message}`);
    }
  }
}

module.exports = EAPI;