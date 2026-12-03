/**
 * Import required packages
 */
const { config } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints').fstor;
const logger = require('../logger');
 
const URL = config.get('apis.fstor_api.baseUrl')

const receivedfaxesEndpoint = endpoints.receivedfaxes
const sentfaxesEndpoint = endpoints.sentfaxes

class FSTOR {
    constructor () {
      this.URL = URL;
      
      if (!this.URL) {
        throw new Error('FSTOR API base URL not configured');
      }
    } 

    /**
     * Get authorization header with JWT token
     * @returns {Object} Authorization header object
     * @throws {Error} If JWT token is not configured
     */
    static authHeader() {
      const token = config.get('apis.jwt.access_token')
      if (!token) {
        throw new Error('JWT access token not configured for FSTOR');
      }
      return { Authorization: `Bearer ${token}` };
    }

    /**
     * Post received faxes to FSTOR API
     * @param {Object} options - Request options
     * @param {Object} options.reqPayload - Fax payload
     * @returns {Promise<Object>} API response
     * @throws {Error} If payload is invalid or request fails
     */
    async postReceivedFaxes ({ reqPayload }) {
      try {
        if (!reqPayload) {
          throw new Error('reqPayload is required');
        }
        
        return await request({
          method: 'POST',
          url: this.URL + receivedfaxesEndpoint,
          headers:  { ...FSTOR.authHeader() },
          payload: reqPayload,
          allowErrors: false
        });
      } catch (error) {
        // Surface the server's response status/body so 400s from FSTOR are diagnosable
        const status = error.status || error.response?.status;
        const body = error.response?.body || error.response?.text;
        const detail = body ? ` - ${typeof body === 'string' ? body : JSON.stringify(body)}` : '';
        logger.error('Failed to post received faxes', { error: error.message, status, body });
        throw new Error(`Failed to post received faxes: ${error.message}${status ? ` (status ${status})` : ''}${detail}`);
      }
    }

    /**
     * Post sent faxes to FSTOR API
     * @param {Object} options - Request options
     * @param {Object} options.reqPayload - Fax payload
     * @returns {Promise<Object>} API response
     * @throws {Error} If payload is invalid or request fails
     */
    async postSentFaxes ({ reqPayload }) {
      try {
        if (!reqPayload) {
          throw new Error('reqPayload is required');
        }
        
        return await request({
          method: 'POST',
          url: this.URL + sentfaxesEndpoint,
          headers:  { ...FSTOR.authHeader() },
          payload: reqPayload,
          allowErrors: false
        });
      } catch (error) {
        logger.error('Failed to post sent faxes', { error: error.message });
        throw new Error(`Failed to post sent faxes: ${error.message}`);
      }
    } 
}

module.exports = FSTOR;