module.exports = {
    enterprise_api:{
        baseUrl: 'https://api.enterpriseapi.dev.r53.j2.com/'
    },

    fstor_api:{
        baseUrl: 'https://api.fstor.dev.r53.j2.com/',
        access_token: 'changeme'
    },

    iris_api:{
        baseUrl: 'https://iris-api.iris.dev.r53.j2.com',
        access_token: 'changeme'
    },

    opensearch_api: {
        url: 'https://vpc-govcloud-test1-mopexpauigt3mexr22qbvtu4w4.us-west-2.es.amazonaws.com'
    },

    account_details:{
        account_id: process.env.ACCOUNT_DETAILS_ACCOUNT_ID,
        user_id: process.env.ACCOUNT_DETAILS_USER_ID,
        inbound_servicekey: process.env.ACCOUNT_DETAILS_INBOUND_SERVICEKEY,
        outbound_servicekey: process.env.ACCOUNT_DETAILS_OUTBOUND_SERVICEKEY,
        client_id: process.env.ACCOUNT_DETAILS_CLIENT_ID,
        did: process.env.ACCOUNT_DETAILS_DID,
        invalid_servicekey: process.env.INVALID_SERVICEKEY 
    },
    
    aws: {
        env:'dev',
        account_id: '505922000722',
        profile: 'us_dev_domestic',
        region: 'us-west-2',
        sqs: {
            fstor_inbound_event: 'https://sqs.us-west-2.amazonaws.com/505922000722/dev-fstor-notify-event-inbound',
            fstor_outbound_event: 'https://sqs.us-west-2.amazonaws.com/505922000722/dev-fstor-notify-event-outbound',
            notify_worker_webhook: 'https://sqs.us-west-2.amazonaws.com/505922000722/dev-ecfax-webhook-notify',
            notify_worker_router: 'https://sqs.us-west-2.amazonaws.com/505922000722/dev-ecfax-router-notify',
            notify_worker_email: 'https://sqs.us-west-2.amazonaws.com/505922000722/dev-ecfax-email-notify'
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
    },

    testrail: {
        host: 'https://testrail.j2noc.com',
        user: process.env.TESTRAIL_CREDENTIALS_USR || '',
        password: process.env.TESTRAIL_CREDENTIALS_PSW || '',
        plan_id: process.env.TESTRAIL_PLAN_ID || '8412',
        run_id: process.env.TESTRAIL_RUN_ID || '',
        suite_id: process.env.TESTRAIL_SUITE_ID || '185',
        create_testrail_testrun: process.env.TESTRAIL_CREATE_TESTRUN || false
    },

    testmailapp: {
        url: 'https://api.testmail.app/api/json',
        api_key: process.env.TESTMAIL_API_KEY || '',
        namespace: process.env.TESTMAIL_NAMESPACE || ''
      }
}
