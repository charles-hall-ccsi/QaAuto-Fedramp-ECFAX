module.exports = {
  env: 'local',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,
  ALLOW_CONFIG_MUTATIONS: "y",
  ssm_path:{
    account_access_token_ssm_path: '',
    notification_fstor_access_token_ssm_path: '',
    notification_notify_access_token_ssm_path: ''
  },

  apis:{
    access_token: process.env.NOTIFICATION_NOTIFY_ACCESS_TOKEN || '',
    enterprise_api: {
      baseUrl: ''
    },
    iris_api: {
      baseUrl: ''
    },
    fstor_api: {
      access_token: process.env.NOTIFICATION_FSTOR_ACCESS_TOKEN || '',
      baseUrl: ''
    },
    notify_api: {
      baseUrl: ''
    },
    acs_api: {
      baseUrl: ''
    },
    acs_identity: {
      access_token: process.env.ACCOUNT_ACCESS_TOKEN || '',
      baseUrl: ''
    },
    jwt: {
      access_token: ''
    },
    opensearch_api: {
      baseUrl: '',
      access_token: '',
      osdVersion: '1.0.0'
    }
  },

  account_details:{
    tenant_id: "",
    account_id: "",
    principal_id: "",
    inbound_subscription_id: "",
    outbound_subscription_id: "",
    inbound_servicekey: "",
    outbound_servicekey: "",
    did: "",
    email_address: "",
    inbound_csid: "",
    outbound_csid: "",
    invalid_servicekey: "",
    default_originating_did: "",
    email_enabled_webhook_disabled: {
      inbound_subscription_id: "",
      outbound_subscription_id: "",
      did: ""
    },
    email_disabled_webhook_disabled: {
      inbound_subscription_id: "",
      outbound_subscription_id: "",
      did: ""
    },
    principal_notification_disabled: {
      inbound_subscription_id: "",
      outbound_subscription_id: "",
      did: "",
      external_email_inbound: "",
      external_email_outbound: ""
    },
    principals_multiple_subscription_one: {
      inbound_subscription_id: "",
      outbound_subscription_id: "",
      did: "",
      email_principal1: "",
      email_principal2: "",
      external_email_inbound: "",
      external_email_outbound: ""
    },
    principals_one_subscriptions_many: {
      inbound_subscription_id: "",
      outbound_subscription_id: "",
      did: "",
      email_principal: "",
      external_email_inbound: "",
      external_email_outbound: ""
    },
    external_email_address: {
      inbound_subscription_id: "",
      outbound_subscription_id: "",
      did: "",
      principal_email_address: "",
      external_email_address_inbound1: "",
      external_email_address_inbound2: "",
      external_email_address_outbound1: "",
      external_email_address_outbound2: ""
    },
    invalid_hmac: {
      outbound_subscription_id: "",
      did:""
    },
    service_user_principal: {
      inbound_subscription_id: "",
      outbound_subscription_id: "",
      did:"",
      user_principal_email_address: "",
      external_email_inbound: "",
      external_email_outbound: ""
    },
    different_timezones: {
      inbound_subscription_id: "",
      outbound_subscription_id: "",
      did:"",
      principal_1_email_address: "",
      principal_1_timezone: "",
      principal_2_email_address: "",
      principal_2_timezone: ""
    }
  },
        
  db: {
    user: '',
    password: '',
    host: '',
    database: '',
    port: 5432
  },

  testrail: {
    host: 'https://testrail.j2noc.com',
    user: process.env.TESTRAIL_CREDENTIALS_USR || '',
    password: process.env.TESTRAIL_CREDENTIALS_PSW || '',
    plan_id: process.env.TESTRAIL_PLAN_ID || '',
    run_id: process.env.TESTRAIL_RUN_ID || '',
    suite_id: process.env.TESTRAIL_SUITE_ID || '',
    create_testrail_testrun: process.env.TESTRAIL_CREATE_TESTRUN || false,
    // Simple opt-in: set TESTRAIL=<planId> in .env (e.g. TESTRAIL=31762).
    // When set, the script inspects that plan, finds the run whose name
    // matches this environment (see run_match below), and uploads to it.
    target_plan_id: process.env.TESTRAIL || '',
    // Tokens that a run name inside the plan must all contain (case-insensitive)
    // for it to be selected. By default: the product identity ("Notification")
    // plus the environment label derived from NODE_ENV (gcdev -> GCDev, gctest -> GCTest).
    // Override with a comma-separated list, e.g. TESTRAIL_RUN_MATCH="Notification,GCDev".
    run_match: process.env.TESTRAIL_RUN_MATCH || '',
    // The product identity token used when TESTRAIL_RUN_MATCH is not provided.
    run_product: process.env.TESTRAIL_RUN_PRODUCT || 'Notification',
    // After resolving the run, set/add the cases matching the active suite
    // profile (smoke/regression/prod). Set TESTRAIL_SCOPE_RUN=false to leave
    // the run's case selection untouched.
    scope_run: process.env.TESTRAIL_SCOPE_RUN !== 'false',
    // How scoping applies the profile's cases to the run:
    //   "replace" (default) - set the run to exactly the cases for the suite you
    //                         ran, so a smoke run contains only smoke cases.
    //   "merge"             - add this profile's cases to what the run already
    //                         has (accumulate across smoke/regression runs).
    scope_mode: process.env.TESTRAIL_SCOPE_MODE || 'replace',
    // TestRail case-field mapping (global fields, shared across projects).
    // Used to filter cases when scoping the run to a profile.
    case_fields: {
      automation_status: 'custom_tc_automation_status',
      tags: 'custom_tc_tags',
      // "Automation Status = Automated" corresponds to value id 5.
      automated_value: 5
    },
    // Filter profiles keyed by the mocha "-f" tag (smoke/regression/prod).
    // A case is included in the run only if it satisfies its profile:
    //   automated:  Automation Status must equal automated_value
    //   tags_contain: Tags text must contain this substring (case-insensitive)
    //   type_ids:   the case type_id must be one of these
    //               (13 = Smoke Test, 9 = Regression, 6 = Functional)
    run_profiles: {
      smoke: { automated: true, tags_contain: 'TEST', type_ids: [13] },
      regression: { automated: true, tags_contain: 'TEST', type_ids: [9, 13] },
      prod: { automated: true, tags_contain: 'PROD', type_ids: [13] }
    }
  },

  aws: {
    env:'',
    account_id: '',
    profile: '',
    region: '',
    sqs: {
      fstor_inbound_event: '',
      fstor_outbound_event: '',
      notify_worker_webhook: '',
      notify_worker_router: '',
      notify_worker_email: ''
    },
    cloudwatch_log_group: {
      poller: '',
      notify_worker_webhook: '',
      notify_worker_router: '',
      notify_worker_email: ''
    },
    dynamodb: {
      notification_status: ''
    }
  },
  testmailapp: {
    url: 'https://api.testmail.app/api/json',
    api_key: process.env.TESTMAIL_API_KEY || '',
    namespace: process.env.TESTMAIL_NAMESPACE || ''
  },

  // Capture endpoint used to verify the actual HMAC signature the service
  // delivers (Layer 2). Webhooks are delivered to a Postman mock server; the
  // Postman API exposes that mock's call logs (request headers + raw body), so
  // the test can read back the delivered X-HMAC-Signature and signed body and
  // recompute HMAC-SHA256. The live test skips when api_key or mock_id is unset.
  //   api_base : Postman API base
  //   mock_id  : the mock server id that receives the webhooks
  //   api_key  : Postman API key (X-Api-Key), from env
  mock_capture: {
    api_base: process.env.POSTMAN_API_BASE || 'https://api.getpostman.com',
    mock_id: process.env.POSTMAN_MOCK_ID || '',
    api_key: process.env.POSTMAN_API_KEY || ''
  }
}