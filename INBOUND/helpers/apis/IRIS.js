const { config, format } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints');

const getJobEndpoint = endpoints.iris.job
const postJobEndpoint = endpoints.iris.jobs
const subcriptionGenericAttributesEndpoint = endpoints.psrv.subscriptionGenerciAttributes
const {subcriptionCoreAttributesEndpoint} = endpoints.psrv
const patchSubscription = endpoints.psrv.PatchSubscription
const {getPrincipalSubscription} = endpoints.psrv.getPrincipalSubscription

const URL = config.get('apis.iris_api.baseUrl');
const URL2 = config.get('apis.acs_api.baseUrl');
const URL3 = config.get('apis.acs_identity.baseUrl');


class IRIS {
  constructor() {
    this.URL = URL;
    this.URL2 = URL2;
    this.URL3 = URL3;
  }

  static authHeader() {
    const jotc = config.get('apis.jwt.access_token');
    const token = jotc;
    return { authorization: `Bearer ${token}` };
  }

  async getJobInfo({ jobId, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.URL + endpoints.iris.jobs, { job_id: jobId }),
      headers: { ...IRIS.authHeader() },
      allowErrors,
    })
  }

  static authHeaderNew() {
    const token = config.get('apis.jwt.access_token');
    return { authorization: `Bearer ${token}` };
  }

  async postIRISSend({ additionalHeaders = {}, allowErrors = false, payload, type, attach }) {
    return request({
      method: 'POST',
      url: this.URL + endpoints.irissendapi.jobs,
      headers: { ...IRIS.authHeader(), ...additionalHeaders },
      allowErrors,
      payload,
      type,
      attach
    })
  }

  async getPSRVDID({ FAX_NUMBER, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.URL2 + endpoints.psrv.insubscription, { did: FAX_NUMBER }),
      headers: { ...IRIS.authHeader() },
      allowErrors,
    })
  }

  async getPSRVTSID({ outboundSub, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.URL2 + endpoints.psrv.outsubscription, { sub: outboundSub }),
      headers: { ...IRIS.authHeader() },
      allowErrors,
    })
  }

  async getPSRVPRIN({ inboundSubscription, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.URL2 + endpoints.psrv.principal, { inbound_subscription: inboundSubscription }),
      headers: { ...IRIS.authHeader() },
      allowErrors,
    })
  }

  async getPSRVRECIP({ principalId, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.URL2 + endpoints.psrv.recipient, { principal_id: principalId }),
      headers: { ...IRIS.authHeader() },
      allowErrors,
    })
  }

  async postJWTcreate ({ principalId }) {
    return request({
      method: 'POST',
      url: this.URL3 + endpoints.identity.services_mintUserToken,
      payload: {principal_id: principalId},
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.get('apis.acs_identity.access_token')}` }
  })
  }

  async postIRISSend1({ additionalHeaders = {}, allowErrors = false, payload, type, attach }) {
    return request({
      method: 'POST',
      url: this.URL + endpoints.irissendapi.batch,
      headers: { ...IRIS.authHeader(), ...additionalHeaders },
      allowErrors,
      payload,
      type,
      attach
    })
  }

  async getStatusInfo({ allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.URL + endpoints.iris.status),
      headers: { ...IRIS.authHeader() },
      allowErrors,
    })
  }

  async getStatusInfoVersionController({ allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.URL + endpoints.iris.activity),
      headers: { ...IRIS.authHeader() },
      allowErrors,
    })
  }

  async getStatusInfoVersionActivityController({ allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.URL + endpoints.iris.activities),
      headers: { ...IRIS.authHeader() },
      allowErrors,
    })
  }
  
  async getValidationInfo({ allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.URL + endpoints.iris.validation),
      headers: { ...IRIS.authHeader() },
      allowErrors,
    })
  }

  async getHealthInfo({ allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.URL + endpoints.iris.health),
      headers: { ...IRIS.authHeader() },
      allowErrors,
    })
  }

  async getIrisInfo({ allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.URL + endpoints.iris.info),
      headers: { ...IRIS.authHeader() },
      allowErrors,
    })
  }
  

  async getJob ({ jobId, authorized = true }) {
    const jobIdEndpoint = getJobEndpoint.replace('{job_id}', jobId)
    return request({
      method: 'GET',
      url: this.URL + jobIdEndpoint,
      headers:  authorized ? { ...(await IRIS.authHeader()) }: {},
      allowErrors: false
    });
  }

  async postFax ({ reqPayload, filePath, authorized = true }) {
    return request({
      method: 'POST',
      url: this.URL + postJobEndpoint,
      headers:  authorized ? { ...(await IRIS.authHeader()) }: {},
      payload: { metadata: reqPayload },
      attach: { file: filePath },
      type: 'multipart',
      allowErrors: true
    });
  } 

  async patchSubscriptionGenerciAttributes ({ subscriptionId,  reqPayload, authorized = true }) {
    const endpoint = subcriptionGenericAttributesEndpoint.replace('{sub}', subscriptionId)
    return request({
      method: 'PATCH',
      url: this.URL2 + endpoint,
      headers:  authorized ? { ...(await IRIS.authHeader()) }: {},
      payload: reqPayload,
      allowErrors: false
    });
  }

  async patchSubscriptionCoreAttributes ({ subscriptionId,  reqPayload, authorized = true }) {
    const endpoint = subcriptionCoreAttributesEndpoint.replace('{sub}', subscriptionId)
    return request({
      method: 'POST',
      url: this.URL2 + endpoint,
      headers:  authorized ? { ...(await IRIS.authHeader()) }: {},
      payload: reqPayload,
      allowErrors: false
    });
  }

  async patchSubscription ({ subscriptionId,  reqPayload, authorized = true }) {
    const endpoint = patchSubscription.replace('{sub}', subscriptionId)
     return request({
       method: 'PATCH',
      url: this.URL2 + endpoint,
      headers:  authorized ? { ...(await IRIS.authHeader()) }: {},
      payload: reqPayload,
      allowErrors: false
    });
  }

  async getPrincipalSubscription ({ subscriptionId,  authorized = true }) {
    const endpoint = getPrincipalSubscription.replace('{sub}', subscriptionId)
     return request({
       method: 'GET',
      url: this.URL2 + endpoint,
      headers:  authorized ? { ...(await IRIS.authHeader()) }: {},
      allowErrors: false
    });
  }

  async getSubscription ({ subscriptionId, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.URL2 + endpoints.psrv.subscriptions_subscriptionId, { subscription_id: subscriptionId }),
      headers: { ...IRIS.authHeader() },
      allowErrors
    });
  }

  async getFaxNumbers ({ queryParams = {}, allowErrors = false }) {
    return request({
      method: 'GET',
      url: `${this.URL2}/faxnumbers`,
      parameters: queryParams,
      headers: { ...IRIS.authHeader() },
      allowErrors
    });
  }

}








module.exports = IRIS;