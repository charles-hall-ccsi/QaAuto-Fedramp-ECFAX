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



const ssmPath = '/dev/usgw1/qaauto/common/account_config_api_token';

module.exports = {
  env: 'gcdev',
  pure_env: 'dev', 
  QAAUTO_PRINCIPAL: '302685f8-27f3-40f5-af18-886719869d56',
  EXTERNAL_SYSTEM : 'http://www.okta.com/qwerty1234567890',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,
  ALLOW_CONFIG_MUTATIONS: "y",
  ssm_path:{
    acs_account_token_ssm_path: `${ssmPath}`
  },  
  apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.dev.ecfax-fedramp.ccs.biz',
      // Test-data area codes provisioned in the dev environment's fax-number pool.
      // These are intentionally non-public NANP codes reserved for QA fixtures.
      area_codes: ['522']
    },
    iris_api:{
      baseUrl: 'https://iris-api.iris.dev.ecfax-fedramp.ccs.biz'
    },
    enterprise_api:{
      baseUrl: 'https://api.enterpriseapi.dev.ecfax-fedramp.ccs.biz'
    },
    fstor_api:{
      baseUrl: 'https://api.fstor.dev.ecfax-fedramp.ccs.biz'
    },
    notify_api:{
      baseUrl: 'https://api.notify.dev.ecfax-fedramp.ccs.biz/'
    },
    acs_identity:{
      baseUrl: 'https://api.identity.dev.ecfax-fedramp.ccs.biz',
      registration_id : '',
      external_system: '',
      service: ''
    },
    opensearch_api: {
      baseUrl: 'https://vpc-opensearch-infraops-dev-vlzmpllwyrwvueshvf2evfxtj4.us-gov-west-1.es.amazonaws.com',
      osdVersion: '3.5.0'
    },
    web:{
      baseUrl: 'https://webui.myaccount.dev.ecfax-fedramp.ccs.biz'
    },
     proxy:{
      baseUrl: 'https://portal.ecfaxdev.com'
    },
    jwt: {
      access_token: process.env.JWT || ''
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
    inbound_service_id : '',
    outbound_service_id : '',
    tenant_id: '',
    caller_id: '',
    areacode: ''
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
      usage: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/test-usage-usage-collector.fifo'
    }
  },
  executionPlace: getExecutionPlace('')
};
