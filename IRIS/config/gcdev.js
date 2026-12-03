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
const ssmPath = '/dev/usgw1/qaauto/common/';

module.exports = {
   
  env: 'gcdev',
  ALLOW_CONFIG_MUTATIONS: "y",
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,
  ssm_path:{
    account_access_token_ssm_path:`${ssmPath}account_config_api_token`,
    notification_fstor_access_token_ssm_path:`${ssmPath}notification_fstor_access_token`,
    notification_notify_access_token_ssm_path:`${ssmPath}notification_notify_access_token`
  },
  apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.dev.ecfax-fedramp.ccs.biz'
    },

    iris_api:{
      baseUrl: 'https://iris-api.iris.dev.ecfax-fedramp.ccs.biz'
    },
    iris_usage: {
      baseUrl: 'https://usage-api.usage.dev.ecfax-fedramp.ccs.biz'
    },

    enterprise_api:{
      baseUrl: 'https://api.enterpriseapi.dev.ecfax-fedramp.ccs.biz'
    },

    fstor_api:{
      baseUrl: 'https://api.fstor.dev.ecfax-fedramp.ccs.biz',
      access_token: 'changeme'
    },

    notify_api:{
      baseUrl: 'https://api.notify.dev.ecfax-fedramp.ccs.biz/'
    },

    acs_identity:{
      baseUrl: 'https://api.identity.dev.ecfax-fedramp.ccs.biz',
      access_token: '',

    },

    opensearch_api: {
      baseUrl: 'https://vpc-opensearch-infraops-dev-vlzmpllwyrwvueshvf2evfxtj4.us-gov-west-1.es.amazonaws.com',
      osdVersion: '2.15.0'
    },

    jwt: {
      access_token: process.env.JWT
    }
  },
  account_details: {
    did: '' || '14159073098', // '14159073020', // QAAUTOMATION+13
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' ,
    principal_id: '' || 'b02deedf-dff9-42b4-aae9-bdfd1379df4f', // '302685f8-27f3-40f5-af18-886719869d56', // QAAUTOMATION+13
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
    region: 'us-gov-west-1'
  },
  executionPlace: getExecutionPlace('')
};
