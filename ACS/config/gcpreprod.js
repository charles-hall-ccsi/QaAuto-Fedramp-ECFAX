function getExecutionPlace(jenkinsUrl) {
  if (!jenkinsUrl) {
    return 'locally';
  } if (jenkinsUrl.includes('ci_master.test')) {
    return 'jenkins-test';
  } if (jenkinsUrl.includes('10.11.220.141:8080')) {
    return 'jenkins-dev-old';
  } if (jenkinsUrl.includes('devjk')) {
    return 'jenkins-dev';
  } if (jenkinsUrl.includes('prodjk')) {
    return 'jenkins-prod';
  }
  return undefined;
}



const ssmPath = '';

module.exports = {
  env: 'gcpreprod',
  pure_env: 'preprod',
  QAAUTO_PRINCIPAL: '',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,
  ALLOW_CONFIG_MUTATIONS: "y",
  ssm_path:{
    acs_account_token_ssm_path: `${ssmPath}`
  },  
  apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.preprod.ecfax-fedramp.ccs.biz',
      area_codes: ['206']
    },

    iris_api:{
      baseUrl: 'https://iris-api.iris.preprod.ecfax-fedramp.ccs.biz'
    },

    enterprise_api:{
      baseUrl: 'https://api.enterpriseapi.preprod.ecfax-fedramp.ccs.biz'
    },

    fstor_api:{
      baseUrl: 'https://api.fstor.preprod.ecfax-fedramp.ccs.biz',
      access_token: ''
    },

    notify_api:{
      baseUrl: 'https://api.notify.preprod.ecfax-fedramp.ccs.biz/'
    },

    acs_identity:{
      baseUrl: 'https://api.identity.preprod.ecfax-fedramp.ccs.biz',
      access_token: '' ,
      registration_id : '',
      external_system: '',
      service: ''
    },

    opensearch_api: {
      baseUrl: 'https://opensearch.infraops.preprod.ecfax-fedramp.ccs.biz',
      osdVersion: '2.19.0'
    },
    web:{
      baseUrl: 'https://webui.myaccount.preprod.ecfax-fedramp.ccs.biz'
    },
     proxy:{
      baseUrl: 'https://portal.ecfaxpreprod.com'
    },
    jwt: {
      access_token: process.env.JWT || ''
    }
  },
  account_details: {   
    did: '' ,
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' ,
    principal_id: '', 
    service_principal_id: 'ab1df265-02b9-45f6-9cab-6146ff03e2ed',
    account_id: '' ,
    inbound_subscription_id: '' ,
    outbound_subscription_id: '' ,
    inbound_service_id : '',
    outbound_service_id : '',
    tenant_id: '',
    caller_id: '',
    areacode: ''
  },
  aws: {
    // No AWS access in preprod — CloudWatch/S3/SQS resources are not reachable, so
    // AWS-dependent suites (e.g. AUDIT_LOGS) are skipped in this environment.
    available: false,
    env:'gcpreprod',
    account_id: '698778039139',
    profile: 'SSO-GCQARole',
    region: 'us-gov-west-1',
    s3: {
      inbound_fir_images: 'test-fstor-fir-images-usgw1'
    },
    sqs: {
      usage: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/test-usage-usage-collector.fifo'
    }
  },
  executionPlace: getExecutionPlace('')
};

  
