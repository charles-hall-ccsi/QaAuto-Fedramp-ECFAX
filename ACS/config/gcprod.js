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
  env: 'gcprod',
  pure_env: 'prod',
  QAAUTO_PRINCIPAL: '',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,
  ALLOW_CONFIG_MUTATIONS: "y",
  ssm_path:{
    acs_account_token_ssm_path: `${ssmPath}`
  },  
  apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.prod.ecfax-fedramp.ccs.biz',
      area_codes: ['205']
    },

    iris_api:{
      baseUrl: 'https://iris-api.iris.prod.ecfax-fedramp.ccs.biz'
    },

    enterprise_api:{
      baseUrl: 'https://api.enterpriseapi.prod.ecfax-fedramp.ccs.biz'
    },

    fstor_api:{
      baseUrl: 'https://api.fstor.prod.ecfax-fedramp.ccs.biz',
      access_token: ''
    },

    notify_api:{
      baseUrl: 'https://api.notify.prod.ecfax-fedramp.ccs.biz/'
    },

    acs_identity:{
      baseUrl: 'https://api.identity.prod.ecfax-fedramp.ccs.biz',
      registration_id : '',
      external_system: '',
      service: '5c13a36f-f9d8-461e-a10a-1cb8d57df3b1'

    },

    opensearch_api: {
      baseUrl: 'https://opensearch.infraops.prod.ecfax-fedramp.ccs.biz',
      osdVersion: '2.19.0'
    },
    web:{
      baseUrl: 'https://webui.myaccount.prod.ecfax-fedramp.ccs.biz'
    },
     proxy:{
      baseUrl: 'https://portal.ecfax.com'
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
    account_id: '' ,
    inbound_subscription_id: '' ,
    outbound_subscription_id: '' ,
    inbound_service_id : '',
    outbound_service_id : '',
    tenant_id: '',
    caller_id: '',
    areacode: '',
    service_principal_id: '48196312-4afb-4ae4-bc2a-5adee8f93fbb'
  },
  aws: {
    env:'gcprod',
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
