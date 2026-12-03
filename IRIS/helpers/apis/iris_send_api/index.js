const { config, expect } = require('../../common_libs');
const { waitUntil } = require('../../utils');
const { request } = require('../../http');
const irisApiPayloadGenerator = require('./payload_generator');

const URL = config.get('apis.iris_send.baseUrl');

const DEFAULT_DIR_PATH = 'helpers/datasource/irisAPI';
const DEFAULT_FILENAME = 'validPdf.pdf';

class IrisSendAPI {

  static getToken () {
    return config.get('jwt');
  }

  static authHeader () {
    return {
      Authorization: `Bearer ${IrisSendAPI.getToken()}`
    };
  };

  static async submitJob ({ payload, workflowName, fileNames = [DEFAULT_FILENAME], serviceKey, tsid, email, callerId, recipientName, recipientCompany, faxNumbers = [], coverPageSubject, coverPageMessage, suppressCoverPage, intervalSec, maxRetry, maxRetryConnect, maxRetryNoconnect, retryPagePolicy, transactionId, repositoryId, dirPath = DEFAULT_DIR_PATH, allowErrors = false, logs } = {}) {
    if (!serviceKey && !email) throw new Error('Either service_key or email_address is required to send a fax');
    if (!faxNumbers.length) throw new Error('You must provide at least one fax number to submit a job');
    if (!Array.isArray(faxNumbers)) throw new Error('"faxNumbers" parameter must be type of array');
    if (!Array.isArray(fileNames)) throw new Error('"fileNames" parameter must be type of array');
    return request({
      method: 'POST',
      url: faxNumbers.length === 1 ? `${URL}/jobs` : `${URL}/jobs/batch`,
      type: 'multipart',
      payload: payload || { metadata: irisApiPayloadGenerator.generateMetadataObject({ workflowName, fileNames, serviceKey, email, tsid, callerId, recipientName, recipientCompany, faxNumbers, coverPageSubject, coverPageMessage, suppressCoverPage, intervalSec, maxRetry, maxRetryConnect, maxRetryNoconnect, retryPagePolicy, transactionId, repositoryId }) },
      attach: fileNames.reduce((acc, fileName) => {
        acc.file = `${dirPath}/${fileName}`;
        return acc;
      }, {}),
      headers: IrisSendAPI.authHeader(),
      allowErrors,
      logs
    });
  }

  static getJobStatus ({ jobId, allowErrors = false, logs } = {}) {
    return waitUntil(async () => request({
      method: 'GET',
      url: `${URL}/jobs/${jobId}`,
      headers: IrisSendAPI.authHeader(),
      allowErrors,
      logs
    }), 20000, 1000);
  }

  static waitForIrisJobToComplete ({ jobId, waitTimeout = 420000, checkInterval = 10000 }) {
    return waitUntil(async () => {
      const response = await IrisSendAPI.getJobStatus({ jobId })
      expect(response.body.status).to.include({
        event_id: 'LATEST_VERSION',
        activity_state: 'COMPLETE',
        workflow_state: 'COMPLETE',
        source: 'iris-router'
      });
      return response;
    }, waitTimeout, checkInterval);
  }

  static waitForRastToComplete ({ jobId, waitTimeout = 180000, checkInterval = 10000 }) {
    return waitUntil(async () => {
      const response = await IrisSendAPI.getJobStatus({ jobId });
      // eslint-disable-next-line no-unused-expressions
      expect(response.body.metadata.rast_document.final_document, `job_id: ${jobId}: rasterization not yet complete`).to.not.be.undefined;
      return response;
    }, waitTimeout, checkInterval);
  }

  static getStatus ({ allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: `${URL}/status`,
      allowErrors
    });
  }

  static getStatusHealth ({ allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: `${URL}/status/health`,
      allowErrors
    });
  }

  static getStatusInfo ({ allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: `${URL}/status/info`,
      allowErrors
    });
  }

  static getStatusValidation ({ allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: `${URL}/status/validation`,
      allowErrors
    });
  }

  static getActivities ({ allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: `${URL}/report/activities`,
      headers: IrisSendAPI.authHeader(),
      allowErrors
    });
  }

  static getWorkflowActivities ({ workflowName, allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: `${URL}/report/activities/workflow/${workflowName}`,
      headers: IrisSendAPI.authHeader(),
      allowErrors
    });
  }
}

module.exports = IrisSendAPI;
