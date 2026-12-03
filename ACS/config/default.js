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
  pure_env: 'local',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,
  aws: {
    // Whether AWS resources (CloudWatch Logs, S3, SQS) are reachable in the target
    // environment. Suites that read from AWS (e.g. AUDIT_LOGS) skip when this is false.
    // Defaults to true; environments without AWS access override it to false.
    available: true,
    region: process.env.REGION_ENV_NAME || 'us-gov-west-1'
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
    // for it to be selected. By default: the product identity ("ACS") plus
    // the environment label derived from NODE_ENV (gcdev -> GCDev, gctest -> GCTest).
    // Override with a comma-separated list, e.g. TESTRAIL_RUN_MATCH="ACS,GCDev".
    run_match: process.env.TESTRAIL_RUN_MATCH || '',
    // The product identity token used when TESTRAIL_RUN_MATCH is not provided.
    run_product: process.env.TESTRAIL_RUN_PRODUCT || 'ACS',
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
