const ssmPath = '/dev/usgw1/qaauto/common/';

module.exports = {
  env: 'local',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false, // set this TRUE for local env execution.
  COVERPAGE_ENH: process.env.COVERPAGE_ENH || false,
  ALLOW_CONFIG_MUTATIONS: "y",
  fax_services_api: {
    url: 'https://localhost:8443'
  },
  acs_identity: {
    url: ''
  },
  ssm_path:{
    eapi_fstor_token_ssm_path: '',
    eapi_token_ssm_path: '',
    acs_account_token_ssm_path: '',
    eapi_pk_ssm_path: ''
  },
  fax_user: {
    eapi_token: process.env.EAPI_TOKEN || '',   // will be captured during runtime (see beforeAll in globalHooks.js)
    acs_account_token: process.env.ACS_ACCOUNT_TOKEN || '',
    eapi_pk: process.env.EAPI_PK || '',
    principal_id: '',
    account_id: '',
    tenant_id: '',
    inbound_service_key: '',
    outbound_service_key: '',
    inbound_subscription_id: '',
    outbound_subscription_id: '',
    another_token: '',
    another_inbound_service_key: '',
    another_outbound_service_key: '',
    another_inbound_subscription_id: '',
    another_outbound_subscription_id: '',
    fax_number: process.env.FAX_NUMBER || '',
    fax_numbers: process.env.FAX_NUMBERS || '',
    callerID: process.env.FAX_NUMBER || '',
    owner_id_inbound: '',
    owner_id_outbound: '',
    default_page_size: 100,
    default_outbound_tsid: '',
    default_outbound_tsid_for_inbound_fax: '',
    default_inbound_csid: '',
    default_caller_id: '',
    default_coverpage_max_file_size: 10,
    default_attachment_count_max: 50
  },
  fstor_services_api: {
    url: ''
  },
  fstor_user: {
    eapi_fstor_token: process.env.EAPI_FSTOR_TOKEN || '',   // will be captured during runtime (see beforeAll in globalHooks.js)
    eapi_fstor_token_aws_ssm_parameter_name: '/dev/usgw1/qaauto/common/eapi_fstor_token'
  },
  aws: {
    region: process.env.AWS_REGION || 'us-gov-west-1'
  },
  testrail: {
    host: 'https://testrail.j2noc.com',
    user: process.env.TESTRAIL_CREDENTIALS_USR || '',
    password: process.env.TESTRAIL_CREDENTIALS_PSW || '',
    plan_id: process.env.TESTRAIL_PLAN_ID || '8412',
    run_id: process.env.TESTRAIL_RUN_ID || '',
    suite_id: process.env.TESTRAIL_SUITE_ID || '185',
    create_testrail_testrun: process.env.TESTRAIL_CREATE_TESTRUN || false,
    // Simple opt-in: set TESTRAIL=<planId> in .env (e.g. TESTRAIL=31762).
    // When set, the script inspects that plan, finds the run whose name
    // matches this environment (see run_match below), and uploads to it.
    target_plan_id: process.env.TESTRAIL || '',
    // Tokens that a run name inside the plan must all contain (case-insensitive)
    // for it to be selected. By default: the product identity ("Enterprise")
    // plus the environment label derived from NODE_ENV (gcdev -> GCDev, gctest -> GCTest).
    // Override with a comma-separated list, e.g. TESTRAIL_RUN_MATCH="Enterprise,GCDev".
    run_match: process.env.TESTRAIL_RUN_MATCH || '',
    // The product identity token used when TESTRAIL_RUN_MATCH is not provided.
    run_product: process.env.TESTRAIL_RUN_PRODUCT || 'Enterprise',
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
  coverpage:{
    tenent_template_owner_id:'',
    account_template_owner_id :'',
    principle_template_owner_id: '',
    account_admin_1_principal_id : '',
    account_admin_1_account_id: '',
    account_admin_2_principal_id: '',
    account_admin_2_account_id:'',
    principal_1_principal_id: '',
    principal_1_account_id:'',
    principal_2_principal_id:'',
    principal_2_account_id:'',
    token_coverpage: process.env.JWT_COVERPAGE || '', // will be captured during runtime (see beforeAll in globalHooks.js)
    eapi_token_account_1: process.env.EAPI_TOKEN_ACCOUNT_1 || '',
    eapi_token_account_2: process.env.EAPI_TOKEN_ACCOUNT_2 || '',
    eapi_token_principal_1: process.env.EAPI_TOKEN_PRINCIPAL_1 || '',
    eapi_token_principal_2: process.env.EAPI_TOKEN_PRINCIPAL_2 || ''
  }
};