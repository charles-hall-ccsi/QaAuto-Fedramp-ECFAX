const { config, lodash: { isEmpty } } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints').notify;
const logger = require('../logger');

const URL = config.get('apis.notify_api.baseUrl')

const statusInfoEndpoint = endpoints.statusinfo
const statusHealthEndpoint = endpoints.statushealth

class NOTIFY {
    constructor () {
        this.authorizationHeader = {};
        
        if (!URL) {
            throw new Error('Notify API base URL not configured');
        }
    } 
  
    /**
     * Get authorization header with access token
     * @returns {Promise<Object>} Authorization header object
     * @throws {Error} If access token is not configured
     */
    static async getAuthHeader () {
        try {
            // Try notify_api.access_token first, fall back to JWT token
            let token = null;
            if (config.has('apis.notify_api.access_token')) {
                token = config.get('apis.notify_api.access_token');
            } else if (config.has('apis.jwt.access_token')) {
                token = config.get('apis.jwt.access_token');
            }
            
            if (!token) {
                const error = new Error('Notify API access token not configured');
                error.isConfigError = true; // Mark as config error, not runtime error
                throw error;
            }
            return { Authorization: `Bearer ${token}` };
        } catch (error) {
            // Only log as error if it's not a configuration issue
            if (error.isConfigError) {
                logger.debug('Notify API access token not configured');
            } else {
                logger.error('Failed to get Notify auth header', { error: error.message });
            }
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
                this.authorizationHeader = await NOTIFY.getAuthHeader()
            }
            return this.authorizationHeader;
        } catch (error) {
            // Only log as error if it's not a configuration issue
            if (!error.isConfigError) {
                logger.error('Failed to get cached Notify auth header', { error: error.message });
            }
            throw error;
        }
    }

    /**
     * Get Notify service information
     * @param {Object} options - Request options
     * @param {string} options.statusEndpoint - Status endpoint type (STATUS_INFO or STATUS_HEALTH)
     * @param {boolean} [options.authorized=true] - Include auth header
     * @returns {Promise<Object>} API response
     * @throws {Error} If endpoint type is invalid or request fails
     */
    async getNotifyInfo ({statusEndpoint, authorized = true}) {
        try {
            if (!statusEndpoint) {
                throw new Error('statusEndpoint is required');
            }
            
            let notifyStatusEndpoint

            switch (statusEndpoint) {
                case "STATUS_INFO":
                    notifyStatusEndpoint = statusInfoEndpoint
                    break
                case "STATUS_HEALTH":
                    notifyStatusEndpoint = statusHealthEndpoint
                    break
                default:
                    throw new Error(`Invalid statusEndpoint: ${statusEndpoint}. Must be STATUS_INFO or STATUS_HEALTH`);
            }

            return await request({
                method: 'GET',
                url: URL + notifyStatusEndpoint,
                headers:  authorized ? { ...(await this.authHeader()) }: {},
                allowErrors: false
            });
        } catch (error) {
            // Only log as error if it's not a configuration issue
            if (!error.isConfigError) {
                logger.error('Failed to get Notify info', { error: error.message, statusEndpoint });
            }
            throw error;
        }
    } 
}

module.exports = NOTIFY;