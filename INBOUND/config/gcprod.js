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

console.log('gcprod.js ')


module.exports = {
  env: 'gcprod',
  QAAUTO_PRINCIPAL: '',
  GET_FROM_ENV: process.env.GET_FROM_ENV || true,
  ALLOW_CONFIG_MUTATIONS: "y",
  ssm_path:{
    acs_account_token_ssm_path: ``
  },  
  apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.prod.ecfax-fedramp.ccs.biz'
    },

    iris_api:{
      baseUrl: 'https://iris-api.iris.prod.ecfax-fedramp.ccs.biz'
    },
    iris_usage: {
      baseUrl: 'https://usage-api.usage.prod.ecfax-fedramp.ccs.biz'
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
      access_token: ''

    },
    opensearch_api: {
      baseUrl: 'https://opensearch.infraops.prod.ecfax-fedramp.ccs.biz',
      osdVersion: '2.19.0'
    },

    jwt: {
      access_token: process.env.JWT  || ''
    }
  },
  account_details: {
    did: '', 
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' ,
    principal_id: '' ,
    account_id: '' ,
    inbound_subscription_id: '' ,
    outbound_subscription_id: '' ,
    tenant_id: '',
    caller_id: '',
    max_retrycount_total:'',
    max_retrycount_connect: '',
    max_retrycount_noconnect:'',
    service_name:'',
    account_name: '',
    namer: '',
    email_address:''
  },
  aws: {
    env:'gcpreprod',
    account_id: '694708134612',
    profile: 'SSO-GCQARole',
    region: 'us-gov-west-1',
    s3: {
      inbound_fir_images: 'prod-fstor-fir-images-usgw1'
    },
    sqs: {
      usage: 'https://sqs.us-gov-west-1.amazonaws.com/694708134612/prod-usage-usage-collector-main'
    }
  },
  executionPlace: getExecutionPlace('')
};
