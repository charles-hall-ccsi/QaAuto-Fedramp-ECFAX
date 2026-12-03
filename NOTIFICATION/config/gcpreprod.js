module.exports = {
    env: 'gcpreprod',
    GET_FROM_ENV: true,
    apis:{
      acs_api:{
        baseUrl: 'https://api.account-config.preprod.ecfax-fedramp.ccs.biz'
      },
  
      iris_api:{
        baseUrl: 'https://iris-api.iris.preprod.ecfax-fedramp.ccs.biz'
      },
  
      enterprise_api:{
        baseUrl: 'https://api.enterpriseapi.preprod.ecfax-fedramp.ccs.biz'
      },
  
      fstor_api:{
        baseUrl: 'https://api.fstor.preprod.ecfax-fedramp.ccs.biz'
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
        access_token: process.env.JWT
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

    aws: {
      env: 'gc-preprod',
      account_id: process.env.AWS_ACCOUNT_ID || '',
      profile: process.env.AWS_PROFILE || 'SSO-GCPreprodRole',
      region: 'us-gov-west-1',
      sqs: {
        fstor_inbound_event: process.env.FSTOR_INBOUND_SQS || '',
        fstor_outbound_event: process.env.FSTOR_OUTBOUND_SQS || '',
        notify_worker_webhook: process.env.NOTIFY_WEBHOOK_SQS || '',
        notify_worker_router: process.env.NOTIFY_ROUTER_SQS || '',
        notify_worker_email: process.env.NOTIFY_EMAIL_SQS || ''
      },
      cloudwatch_log_group: {
        poller: process.env.CWL_POLLER || '/preprod/notify/poller',
        notify_worker_webhook: process.env.CWL_WEBHOOK || '/preprod/notify/worker-webhook',
        notify_worker_router: process.env.CWL_ROUTER || '/preprod/notify/worker-router',
        notify_worker_email: process.env.CWL_EMAIL || '/preprod/notify/worker-email'
      },
      dynamodb: {
        notification_status: process.env.DYNAMODB_TABLE || 'preprod_ecfax_notification_status'
      }
    }
}