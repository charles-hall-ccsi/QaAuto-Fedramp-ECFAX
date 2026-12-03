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

console.log('gctest.js ')

const ssmPath = '/dev/usgw1/qaauto/common/account_config_api_token_test';

module.exports = {
  env: 'gctest',
  QAAUTO_PRINCIPAL: '51732c17-569e-4efb-8ea0-e84cf5331647',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,
  ALLOW_CONFIG_MUTATIONS: "y",
  ssm_path:{
    acs_account_token_ssm_path: `${ssmPath}`
  },  
  apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.test.ecfax-fedramp.ccs.biz'
    },

    iris_api:{
      baseUrl: 'https://iris-api.iris.test.ecfax-fedramp.ccs.biz'
    },
    iris_usage: {
      baseUrl: 'https://usage-api.usage.test.ecfax-fedramp.ccs.biz'
    },

    enterprise_api:{
      baseUrl: 'https://api.enterpriseapi.test.ecfax-fedramp.ccs.biz'
    },

    fstor_api:{
      baseUrl: 'https://api.fstor.test.ecfax-fedramp.ccs.biz',
      access_token: ''
    },

    notify_api:{
      baseUrl: 'https://api.notify.test.ecfax-fedramp.ccs.biz/'
    },

    acs_identity:{
      baseUrl: 'https://api.identity.test.ecfax-fedramp.ccs.biz',
      access_token: ''
    },

    opensearch_api: {
      baseUrl: 'https://vpc-opensearch-infraops-test-yjhynceijiwdyc3kxjak3xs7te.us-gov-west-1.es.amazonaws.com',
      osdVersion: '2.19.0'
    },

    jwt: {
      access_token: process.env.JWT  || ''
    }
  },
  account_details: {
    did: '' || '18065474853', // '18065474803', // QAAUTOMATION+13
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' ,
    principal_id: '' || '7201c36b-810c-4558-a54f-0e6959f05b0b', // '51732c17-569e-4efb-8ea0-e84cf5331647', // QAAUTOMATION+13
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
    env:'gctest',
    account_id: '698778039139',
    profile: 'SSO-GCQARole',
    region: 'us-gov-west-1',
    s3: {
      inbound_fir_images: 'test-fstor-fir-images-usgw1'
    },
    sqs: {
      usage: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/test-usage-usage-collector-main'
    }
  },
  executionPlace: getExecutionPlace('')
};
