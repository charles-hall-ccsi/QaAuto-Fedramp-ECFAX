function getExecutionPlace (jenkinsUrl) {
  if (!jenkinsUrl) {
    return 'locally';
  }
  if (jenkinsUrl.includes('ci_master.test')) {
    return 'jenkins-test';
  }
  if (jenkinsUrl.includes('10.11.220.141:8080')) {
    return 'jenkins-dev-old';
  }
  if (jenkinsUrl.includes('devjk')) {
    return 'jenkins-dev';
  }
  if (jenkinsUrl.includes('prodjk')) {
    return 'jenkins-prod';
  }
  return undefined;
}

module.exports = {
  env: 'local',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,
  ALLOW_CONFIG_MUTATIONS: "y",
  ssm_path:{
    inbound_account_config_access_token_ssm_path: '',
    inbound_iris_access_token_ssm_path: '',
    inbound_eapi_access_token_ssm_path: '',
    inbound_fstor_access_token_ssm_path: '',
    inbound_usage_access_token_ssm_path: ''
  },

  apis:{
    enterprise_api:{
      access_token: process.env.INBOUND_EAPI_ACCESS_TOKEN || ''
    },
  
    fstor_api:{
      access_token: process.env.INBOUND_FSTOR_ACCESS_TOKEN || ''
    },
  
    iris_api:{
      access_token: process.env.INBOUND_IRIS_ACCESS_TOKEN || ''
    },
  
    acs_api:{
      access_token: process.env.INBOUND_ACCOUNT_CONFIG_ACCESS_TOKEN || ''
    },
  
    usage_api:{
      access_token: process.env.INBOUND_USAGE_ACCESS_TOKEN || ''
    }
  },

  // Minimal AWS fallback so config.get('aws.region') resolves even when running
  // with a NODE_ENV that has no env file. Each env (gcdev/gctest/gcpreprod/gcprod)
  // overrides this with its full aws block (region, s3, sqs).
  aws: {
    region: process.env.REGION_ENV_NAME || 'us-gov-west-1'
  },

  fssend: {
    host: process.env.FSSEND_HOST || '',
    username: process.env.FSSEND_USER || '',
    password: process.env.FSSEND_PASSWORD || ''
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
    // for it to be selected. By default: the product identity ("Inbound") plus
    // the environment label derived from NODE_ENV (gcdev -> GCDev, gctest -> GCTest).
    // Override with a comma-separated list, e.g. TESTRAIL_RUN_MATCH="Inbound,GCDev".
    run_match: process.env.TESTRAIL_RUN_MATCH || '',
    // The product identity token used when TESTRAIL_RUN_MATCH is not provided.
    run_product: process.env.TESTRAIL_RUN_PRODUCT || 'Inbound',
    // After resolving the run, add the cases matching the active suite profile
    // (smoke/regression/prod) to it. Set TESTRAIL_SCOPE_RUN=false to leave the
    // run's case selection untouched.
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
  testmailapp: {
    url: 'https://api.testmail.app/api/json',		// WHAT IS THIS FOR?
    api_key: process.env.TESTMAIL_API_KEY || '',
    namespace: process.env.TESTMAIL_NAMESPACE || ''
  },
  executionPlace: getExecutionPlace(process.env.JENKINS_URL)
};