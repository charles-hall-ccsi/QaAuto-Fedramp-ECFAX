/**
 * Import required packages
 */
const { config } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints').openSearch;
const logger = require('../logger');
  
const URL = config.get('apis.opensearch_api.baseUrl')
const OSD_VERSION = config.has('apis.opensearch_api.osdVersion') ? config.get('apis.opensearch_api.osdVersion') : '1.0.0'
const endpoint1 = endpoints.search
const endpoint2 = endpoints.dashboardSearch
 
class OPENSEARCH {
 
    constructor () {
        // SECURITY FIX: Use configured token instead of hardcoded value
        // Handle missing configuration gracefully
        let token;
        try {
            token = config.has('apis.opensearch_api.access_token') ? config.get('apis.opensearch_api.access_token') : null;
        } catch (error) {
            logger.warn('OpenSearch access token configuration not found', { error: error.message });
            token = null;
        }
        
        if (!token) {
            logger.warn('OpenSearch access token not configured, using placeholder');
            this.authorizationHeader = {Authorization: `Bearer changeme`};
        } else {
            this.authorizationHeader = {Authorization: `Bearer ${token}`};
        }
        
        if (!URL) {
            logger.warn('OpenSearch API base URL not configured');
        }
    }
 
    /**
     * Get messages from OpenSearch dashboard
     * @param {Object} options - Request options
     * @param {Object} options.queryBody - Query body
     * @param {boolean} [options.authorized=false] - Include auth header
     * @param {string} [options.osdVersion] - OpenSearch dashboard version
     * @returns {Promise<Object>} API response
     * @throws {Error} If query fails
     */
    async getMessagesDashboard ({ queryBody, authorized = false, osdVersion = OSD_VERSION }) {
        try {
            if (!queryBody) {
                throw new Error('queryBody is required');
            }
            
            if (!URL) {
                throw new Error('OpenSearch API base URL not configured');
            }
            
            const additionalHeaders = {
                'osd-name': "ip-172-16-35-67.us-gov-west-1.compute.internal",
                'osd-version': osdVersion
            }
            return await request({
                method: 'POST',
                url: URL + endpoint2,
                headers:  authorized ? { ...this.authorizationHeader, ...additionalHeaders }: additionalHeaders,
                payload: queryBody,
                allowErrors: false
            });
        } catch (error) {
            logger.error('Failed to get messages from OpenSearch dashboard', { error: error.message });
            throw new Error(`Failed to get messages from OpenSearch dashboard: ${error.message}`);
        }
    }
     
    /**
     * Search messages in OpenSearch
     * @param {Object} options - Request options
     * @param {Object} options.queryBody - Query body
     * @param {boolean} [options.authorized=false] - Include auth header
     * @returns {Promise<Object>} API response
     * @throws {Error} If search fails
     */
    async getMessagesSearch ({ queryBody, authorized = false }) {
        try {
            if (!queryBody) {
                throw new Error('queryBody is required');
            }
            
            if (!URL) {
                throw new Error('OpenSearch API base URL not configured');
            }
            
            return await request({
                method: 'GET',
                url: URL + endpoint1,
                headers:  authorized ? { ...this.authorizationHeader}: {},
                payload: queryBody,
                allowErrors: false
            });
        } catch (error) {
            logger.error('Failed to search messages in OpenSearch', { error: error.message });
            throw new Error(`Failed to search messages in OpenSearch: ${error.message}`);
        }
    } 
}
 
module.exports = OPENSEARCH;