const ssmPath = '/dev/usgw1/qaauto/common/';

module.exports = {
  env: 'gcdev',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,
  ssm_path:{
    account_access_token_ssm_path:`${ssmPath}account_config_api_token`,
    // notification_fstor_access_token_ssm_path:`${ssmPath}notification_fstor_access_token`,
    // notification_notify_access_token_ssm_path:`${ssmPath}notification_notify_access_token`
  },

  apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.dev.ecfax-fedramp.ccs.biz'
    },

    iris_api:{
      baseUrl: 'https://iris-api.iris.dev.ecfax-fedramp.ccs.biz'
    },
    
    usage_api: {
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

    },

    opensearch_api: {
      baseUrl: 'https://vpc-opensearch-infraops-dev-vlzmpllwyrwvueshvf2evfxtj4.us-gov-west-1.es.amazonaws.com',
      osdVersion: '2.19.0'
    },

    jwt: {
      access_token: process.env.JWT,
      access_token2: process.env.JWT2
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

    account_details_other_tenant: {
    did: '' || '',
    outbound_servicekey: '1079135' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' , // what it says in the sub
    tsidnospace: '', // how it shows in the logs
    principal_id : '' || '0bef96e9-0861-4d3f-a157-641c725c0e6f',  
    account_id: '' ,
    inbound_subscription_id: '' ,
    outbound_subscription_id: '' ,
    tenant_id: '',
    caller_id: ''
  },
  // Add valid and existing principal id of other tenant to validate cross tenant 
  
    
  aws: {
    env:'gc-dev',
    account_id: '698778039139',
    profile: 'SSO-GCQARole',
    region: 'us-gov-west-1',
    sqs: {
      fstor_inbound_event: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/dev-fstor-notify-event-inbound',
      fstor_outbound_event: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/dev-fstor-notify-event-outbound',
      },
    cloudwatch_log_group: {
      usage_api: '/dev/usage/usage-api'
    },
    dynamodb: {
      notification_status: 'dev_ecfax_notification_status'
    }
  }
}