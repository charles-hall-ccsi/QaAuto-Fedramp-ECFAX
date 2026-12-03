/**
 * Import required packages
 */
 const { config } = require('../common_libs');
 const { request } = require('../http');
 const endpoints = require('./endpoints').iris;
  
 const URL = config.get('apis.iris_api.baseUrl')
 
 const getJobEndpoint = endpoints.job
 const postJobEndpoint = endpoints.jobs
 const mintjwtEndpoint = endpoints.token
 
 class IRIS {
    constructor () {    
      this.URL = URL;
    } 

    static authHeader() {
      const token = config.get('apis.jwt.access_token')
      return { Authorization: `Bearer ${token}` };
    }

    async postFax ({ reqPayload, attachFiles}) {
      return request({
        method: 'POST',
        url: this.URL + postJobEndpoint,
        headers:  { ...IRIS.authHeader() },
        payload: { metadata: JSON.stringify(reqPayload) },
        files: attachFiles,
        type: 'multipart',
        allowErrors: false
      });
    }

    async postJWTcreate ({ uno, duo }) {
      return request({
        method: 'POST',
        url: this.URL + mintjwtEndpoint,
        payload: {principal_id: uno},
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${ duo }` }
    })
    }

    async getJob ({ jobId}) {
      const jobIdEndpoint = getJobEndpoint.replace('{job_id}', jobId)
      return request({
        method: 'GET',
        url: this.URL + jobIdEndpoint,
        headers:  { ...IRIS.authHeader() },
        allowErrors: false
      });
    }
 }
 
 module.exports = IRIS;