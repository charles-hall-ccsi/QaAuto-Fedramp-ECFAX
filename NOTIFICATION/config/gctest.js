const ssmPath = '/dev/usgw1/qaauto/common/';

module.exports = {
  env: 'gctest',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,

  ssm_path:{
    account_access_token_ssm_path:`${ssmPath}account_config_api_token_test`,
    notification_fstor_access_token_ssm_path:`${ssmPath}notification_fstor_access_token_test`,
    notification_notify_access_token_ssm_path:`${ssmPath}notification_notify_access_token_test`
  },

  apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.test.ecfax-fedramp.ccs.biz'
    },

    iris_api:{
      baseUrl: 'https://iris-api.iris.test.ecfax-fedramp.ccs.biz'
    },

    enterprise_api:{
      baseUrl: 'https://api.enterpriseapi.test.ecfax-fedramp.ccs.biz'
    },

    fstor_api:{
      baseUrl: 'https://api.fstor.test.ecfax-fedramp.ccs.biz',
      access_token: process.env.JWT
    },

    notify_api:{
      baseUrl: 'https://api.notify.test.ecfax-fedramp.ccs.biz/'
    },

    acs_identity: {
      baseUrl: 'https://api.identity.test.ecfax-fedramp.ccs.biz',
    },

    opensearch_api: {
      baseUrl: 'https://opensearch.infraops.test.ecfax-fedramp.ccs.biz',
      osdVersion: '2.19.0'
    },

    jwt: {
      access_token: process.env.JWT
    }
  },

  account_details: {
    did: '' || '18065474853', // '18065474803', // QAAUTOMATION+13
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' ,
    principal_id: '' || '7201c36b-810c-4558-a54f-0e6959f05b0b', // '51732c17-569e-4efb-8ea0-e84cf5331647', // QAAUTOMATION+13
    account_id: '',
    inbound_subscription_id: '',
    // Known inbound subscription of this principal; used only by globalHooks self-heal
    // when the JWT has lost FAX_INBOUND because the subscription was left INACTIVE.
    known_inbound_subscription_id: 'b05c674a-91ac-4387-a4ba-77e6aa18353b',
    outbound_subscription_id: '',
    tenant_id: '',
    caller_id: '',
    invalid_hmac_outbound: '9a9a638c-d830-4d9f-81ef-8681d680d438',
    invalid_hmac_did: '',
    email: '',
    external_email_address1: '',
    external_email_address2: '',
    external_email_address3: '',
    external_email_address4: '',
    different_timezones: {
      timezone: 'America/Los_Angeles'
    }
  },

  // Postman mock that receives the webhooks in gctest; its call logs are read
  // via the Postman API to verify the delivered HMAC signature (api_key comes
  // from the POSTMAN_API_KEY env var).
  mock_capture: {
    mock_id: process.env.POSTMAN_MOCK_ID || 'b927ad6d-89ce-4a17-ba12-9a1e458ef6f0'
  },

  aws: {
    env:'gc-test',
    account_id: '698778039139',
    profile: 'SSO-GCQARole',
    region: 'us-gov-west-1',
    sqs: {
      fstor_inbound_event: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/test-fstor-notify-event-inbound',
      fstor_outbound_event: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/test-fstor-notify-event-outbound',
      notify_worker_webhook: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/test-ecfax-webhook-notify',
      notify_worker_router: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/test-ecfax-router-notify',
      notify_worker_email: 'https://sqs.us-gov-west-1.amazonaws.com/698778039139/test-ecfax-email-notify'
    },
    cloudwatch_log_group: {
      poller: '/test/notify/poller',
      notify_worker_webhook: '/test/notify/worker-webhook',
      notify_worker_router: '/test/notify/worker-router',
      notify_worker_email: '/test/notify/worker-email'
    },
    dynamodb: {
      notification_status: 'test_ecfax_notification_status'
    }
  }
}