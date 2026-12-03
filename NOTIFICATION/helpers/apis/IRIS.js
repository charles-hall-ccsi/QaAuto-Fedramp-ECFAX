/**
 * Import required packages
 */
const { config } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints').iris;
const logger = require('../logger');
  
const URL = config.get('apis.iris_api.baseUrl')
 
const getJobEndpoint = endpoints.job
const postJobEndpoint = endpoints.jobs
const mintjwtEndpoint = endpoints.token
 
class IRIS {
    constructor () {    
      this.URL = URL;
      
      if (!this.URL) {
        throw new Error('IRIS API base URL not configured');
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
        throw new Error('JWT access token not configured for IRIS');
      }
      return { Authorization: `Bearer ${token}` };
    }

    /**
     * Send a fax via IRIS API
     * @param {Object} options - Request options
     * @param {Object} options.reqPayload - Fax metadata
     * @param {Array} options.attachFiles - File attachments
     * @returns {Promise<Object>} API response
     * @throws {Error} If payload is invalid or request fails
     */
    async postFax ({ reqPayload, attachFiles = [] }) {
      try {
        if (!reqPayload) {
          throw new Error('reqPayload is required');
        }
        
        return await request({
          method: 'POST',
          url: this.URL + postJobEndpoint,
          headers:  { ...IRIS.authHeader() },
          payload: { metadata: JSON.stringify(reqPayload) },
          files: attachFiles,
          type: 'multipart',
          allowErrors: false
        });
      } catch (error) {
        logger.error('Failed to post fax to IRIS', { error: error.message });
        throw new Error(`Failed to post fax to IRIS: ${error.message}`);
      }
    }

    /**
     * Create JWT token via IRIS API
     * @param {string} uno - Principal ID
     * @param {string} duo - Authorization token
     * @returns {Promise<Object>} API response with JWT
     * @throws {Error} If parameters are invalid or request fails
     */
    async postJWTcreate ({ uno, duo }) {
      try {
        if (!uno) {
          throw new Error('Principal ID (uno) is required');
        }
        if (!duo) {
          throw new Error('Authorization token (duo) is required');
        }
        
        return await request({
          method: 'POST',
          url: this.URL + mintjwtEndpoint,
          payload: {principal_id: uno},
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${ duo }` 
          }
        })
      } catch (error) {
        logger.error('Failed to create JWT token', { error: error.message });
        throw new Error(`Failed to create JWT token: ${error.message}`);
      }
    }

    /**
     * Get job details from IRIS API
     * @param {Object} options - Request options
     * @param {string} options.jobId - Job ID to retrieve
     * @returns {Promise<Object>} API response with job details
     * @throws {Error} If jobId is invalid or request fails
     */
    async getJob ({ jobId }) {
      try {
        if (!jobId) {
          throw new Error('jobId is required');
        }
        
        const jobIdEndpoint = getJobEndpoint.replace('{job_id}', jobId)
        return await request({
          method: 'GET',
          url: this.URL + jobIdEndpoint,
          headers:  { ...IRIS.authHeader() },
          allowErrors: false
        });
      } catch (error) {
        logger.error('Failed to get job from IRIS', { error: error.message, jobId });
        throw new Error(`Failed to get job from IRIS: ${error.message}`);
      }
    }
}
 
module.exports = IRIS;