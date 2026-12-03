const ssmPath = '/dev/usgw1/qaauto/common/';

module.exports = {
  env: 'gcdev',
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

    enterprise_api:{
      baseUrl: 'https://api.enterpriseapi.dev.ecfax-fedramp.ccs.biz'
    },

    fstor_api:{
      baseUrl: 'https://api.fstor.dev.ecfax-fedramp.ccs.biz',
      access_token: process.env.JWT
    },

    notify_api:{
      baseUrl: 'https://api.notify.dev.ecfax-fedramp.ccs.biz/'
    },

    acs_identity:{
      baseUrl: 'https://api.identity.dev.ecfax-fedramp.ccs.biz',

    },

    opensearch_api: {
      baseUrl: 'https://vpc-opensearch-infraops-dev-vlzmpllwyrwvueshvf2evfxtj4.us-gov-west-1.es.amazonaws.com',
      osdVersion: '3.5.0'
    },

    jwt: {
      access_token: process.env.JWT
    }
  },

  account_details: {
    did: '' || '14159073098', //  QAAUTOMATION+13
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' ,
    principal_id: '' || 'b02deedf-dff9-42b4-aae9-bdfd1379df4f', //  QAAUTOMATION+13
    account_id: '' ,
    inbound_subscription_id: '' ,
    outbound_subscription_id: '' ,
    tenant_id: '',
    caller_id: '', // || '19892038467',
    invalid_hmac_outbound: '2e01078c-d132-475c-8540-329624b5a8bd',
    invalid_hmac_did: ''
  },
  
    
  aws: {
    env:'gc-dev',
    account_id: '698778039139',
    profile: 'SSO-GCQARole',
    region: 'us-gov-west-1',
    sqs: {
      fstor_inbound_event: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/dev-fstor-notify-event-inbound',
      fstor_outbound_event: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/dev-fstor-notify-event-outbound',
      notify_worker_webhook: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/dev-ecfax-webhook-notify',
      notify_worker_router: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/dev-ecfax-router-notify',
      notify_worker_email: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/dev-ecfax-email-notify'
    },
    cloudwatch_log_group: {
      poller: '/dev/notify/poller',
      notify_worker_webhook: '/dev/notify/worker-webhook',
      notify_worker_router: '/dev/notify/worker-router',
      notify_worker_email: '/dev/notify/worker-email'
    },
    dynamodb: {
      notification_status: 'dev_ecfax_notification_status'
    }
  }
}