const ssmPath = '/dev/usgw1/qaauto/common/';

module.exports = {
  env: 'gctest',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,
  ssm_path:{
    account_access_token_ssm_path:`${ssmPath}account_config_api_token`,
    notification_fstor_access_token_ssm_path:`${ssmPath}notification_fstor_access_token`,
    notification_notify_access_token_ssm_path:`${ssmPath}notification_notify_access_token`
  },

  apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.test.ecfax-fedramp.ccs.biz'
    },

    iris_api:{
      baseUrl: 'https://iris-api.iris.test.ecfax-fedramp.ccs.biz'
    },
    
    usage_api: {
      baseUrl: 'https://usage-api.usage.test.ecfax-fedramp.ccs.biz'
    },

    enterprise_api:{
      baseUrl: 'https://api.enterpriseapi.test.ecfax-fedramp.ccs.biz'
    },

    fstor_api:{
      baseUrl: 'https://api.fstor.test.ecfax-fedramp.ccs.biz',
      access_token: 'changeme'
    },

    notify_api:{
      baseUrl: 'https://api.notify.test.ecfax-fedramp.ccs.biz/'
    },

    acs_identity:{
      baseUrl: 'https://api.identity.test.ecfax-fedramp.ccs.biz',

    },

    opensearch_api: {
      baseUrl: 'https://vpc-opensearch-infraops-test-vlzmpllwyrwvueshvf2evfxtj4.us-gov-west-1.es.amazonaws.com',
      osdVersion: '2.19.0'
    },

    jwt: {
      access_token: process.env.JWT,
      access_token2: process.env.JWT2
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

  account_details_other_tenant: {
    did: '' || '',
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' ,
    principal_id : '92984899-cae0-42ac-b8ef-e5d618cdd03e' ,  
    account_id: '' ,
    inbound_subscription_id: '' ,
    outbound_subscription_id: '' ,
    tenant_id: '',
    caller_id: ''
  },
  
  // Add valid and existing principal id of other tenant to validate cross tenant 
  
    
  aws: {
    env:'gc-test',
    account_id: '698778039139',
    profile: 'SSO-GCQARole',
    region: 'us-gov-west-1',
    sqs: {
      fstor_inbound_event: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/test-fstor-notify-event-inbound',
      fstor_outbound_event: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/test-fstor-notify-event-outbound',
      },
    cloudwatch_log_group: {
      usage_api: '/test/usage/usage-api'
    },
    dynamodb: {
      notification_status: 'test_ecfax_notification_status'
    }
  }
}