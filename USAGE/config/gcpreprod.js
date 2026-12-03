module.exports = {
    env: 'gcpreprod',
    GET_FROM_ENV: true,
    apis:{
      acs_api:{
        baseUrl: 'https://api.account-config.preprod.ecfax-fedramp.ccs.biz'
      },

      usage_api: {
        baseUrl: 'https://usage-api.usage.preprod.ecfax-fedramp.ccs.biz'
      },
  
      iris_api:{
        baseUrl: 'https://iris-api.iris.preprod.ecfax-fedramp.ccs.biz'
      },
  
      enterprise_api:{
        baseUrl: 'https://api.enterpriseapi.preprod.ecfax-fedramp.ccs.biz'
      },
  
      fstor_api:{
        baseUrl: 'https://api.fstor.preprod.ecfax-fedramp.ccs.biz',
        access_token: 'changeme'
      },
  
      notify_api:{
        baseUrl: 'https://api.notify.preprod.ecfax-fedramp.ccs.biz/'
      },
  
      acs_identity: {
        baseUrl: 'https://api.identity.preprod.ecfax-fedramp.ccs.biz'
      },
  
      opensearch_api: {
        baseUrl: 'https://opensearch.infraops.preprod.ecfax-fedramp.ccs.biz',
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
      principal_id : '63750f66-b624-4f19-98a8-33abbd54eeda' ,  // Not Valid Yet
      account_id: '' ,
      inbound_subscription_id: '' ,
      outbound_subscription_id: '' ,
      tenant_id: '',
      caller_id: ''
    },
    
    // Add valid and existing principal id of other tenant to validate cross tenant 

    aws: {
      env:'gc-preprod',
      account_id: '202395769932',
      profile: 'SSO-GCQARole',
      region: 'us-gov-west-1',
      sqs: {
        fstor_inbound_event: 'https://sqs.us-gov-west-1.amazonaws.com/202395769932/preprod-fstor-notify-event-inbound',
        fstor_outbound_event: 'https://sqs.us-gov-west-1.amazonaws.com/202395769932/preprod-fstor-notify-event-outbound',
        },
      cloudwatch_log_group: {
        usage_api: '/preprod/usage/usage-api'
      },
      dynamodb: {
        notification_status: 'preprod_ecfax_notification_status'
      }
    }
}