module.exports = {
  env: 'gcprod',
  GET_FROM_ENV: true,
  apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.prod.ecfax-fedramp.ccs.biz'
    },

    usage_api: {
      baseUrl: 'https://usage-api.usage.prod.ecfax-fedramp.ccs.biz'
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

    acs_identity: {
      baseUrl: 'https://api.identity.prod.ecfax-fedramp.ccs.biz'
    },

    opensearch_api: {
      baseUrl: 'https://opensearch.infraops.prod.ecfax-fedramp.ccs.biz',
      osdVersion: '2.19.0'
    },

    jwt: {
      access_token: process.env.JWT,
      access_token2: process.env.JWT2
    }
  },
  account_details: {
    did: '' ,
    outbound_servicekey: '',
    inbound_servicekey: '',
    csid: '',
    tsid: '',
    default_originating_did: '',
    principal_id: '',
    account_id: '',
    inbound_subscription_id: '',
    outbound_subscription_id: '',
    tenant_id: '',
    caller_id: ''
  },
  account_details_other_tenant: {
    did: '' || '',
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' ,
    principal_id_other_tenant : '5eb2c122-9d76-4d2f-8c39-acd3c96c8f6b' ,  // Not Valid Yet
    account_id: '' ,
    inbound_subscription_id: '' ,
    outbound_subscription_id: '' ,
    tenant_id: '',
    caller_id: ''
  },

  aws: {
    env:'gc-prod',
    account_id: '694708134612',
    profile: 'SSO-GCQARole',
    region: 'us-gov-west-1',
    sqs: {
      fstor_inbound_event: 'https://sqs.us-gov-west-1.amazonaws.com/694708134612/prod-fstor-notify-event-inbound',
      fstor_outbound_event: 'https://sqs.us-gov-west-1.amazonaws.com/694708134612/prod-fstor-notify-event-outbound',
      },
    cloudwatch_log_group: {
      usage_api: '/prod/usage/usage-api'
    },
    dynamodb: {
      notification_status: 'prod_ecfax_notification_status'
    }
  }
}