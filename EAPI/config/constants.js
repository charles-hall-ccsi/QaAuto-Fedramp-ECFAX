/**
 * Configuration path constants
 * Centralized location for all config.get() paths to avoid hardcoded strings
 * and provide better IDE autocomplete support
 */

/**
 * API configuration paths
 */
const API = {
  ENTERPRISE_API_BASE_URL: 'apis.enterprise_api.baseUrl',
  ACS_IDENTITY_BASE_URL: 'apis.acs_identity.baseUrl',
  ACS_IDENTITY_ACCESS_TOKEN: 'apis.jwt.access_token',
  ACS_API_BASE_URL: 'apis.acs_api.baseUrl',
  FSTOR_API_BASE_URL: 'apis.fstor_api.baseUrl',
  FSTOR_API: 'apis.fstor_api',
  FSTOR_API_ACCESS_TOKEN: 'apis.fstor_api.access_token',
  JWT_ACCESS_TOKEN: 'apis.jwt.access_token',
  JWT_ACCESS_TOKEN2: 'apis.jwt.access_token2'
};

/**
 * Account details configuration paths
 */
const ACCOUNT = {
  DETAILS: 'account_details',
  PRINCIPAL_ID: 'account_details.principal_id',
  ACCOUNT_ID: 'account_details.account_id',
  TENANT_ID: 'account_details.tenant_id',
  EMAIL: 'account_details.email',
  INBOUND_SUBSCRIPTION_ID: 'account_details.inbound_subscription_id',
  INBOUND_SERVICE_KEY: 'account_details.inbound_servicekey',
  OUTBOUND_SUBSCRIPTION_ID: 'account_details.outbound_subscription_id',
  OUTBOUND_SERVICE_KEY: 'account_details.outbound_servicekey',
  CSID: 'account_details.csid',
  TSID: 'account_details.tsid',
  TSID_NO_SPACE: 'account_details.tsidnospace',
  CALLER_ID: 'account_details.caller_id',
  DID: 'account_details.did',
  FAX_NUMBER: 'account_details.did'
};

/**
 * Other tenant account details configuration paths
 */
const ACCOUNT_OTHER_TENANT = {
  PRINCIPAL_ID: 'account_details_other_tenant.principal_id',
  ACCOUNT_ID: 'account_details_other_tenant.account_id',
  TENANT_ID: 'account_details_other_tenant.tenant_id',
  EMAIL: 'account_details_other_tenant.email',
  INBOUND_SUBSCRIPTION_ID: 'account_details_other_tenant.inbound_subscription_id',
  INBOUND_SERVICE_KEY: 'account_details_other_tenant.inbound_servicekey',
  OUTBOUND_SUBSCRIPTION_ID: 'account_details_other_tenant.outbound_subscription_id',
  OUTBOUND_SERVICE_KEY: 'account_details_other_tenant.outbound_servicekey',
  CSID: 'account_details_other_tenant.csid',
  TSID: 'account_details_other_tenant.tsid',
  TSID_NO_SPACE: 'account_details_other_tenant.tsidnospace',
  CALLER_ID: 'account_details_other_tenant.caller_id',
  DID: 'account_details_other_tenant.did'
};

/**
 * Coverpage configuration paths
 */
const COVERPAGE = {
  MY_ACCOUNT_TOKEN: 'coverpage.myaccount_token',
  TENANT_TEMPLATE_OWNER_ID: 'coverpage.tenent_template_owner_id',
  ACCOUNT_TEMPLATE_OWNER_ID: 'coverpage.account_template_owner_id',
  PRINCIPLE_TEMPLATE_OWNER_ID: 'coverpage.principle_template_owner_id',
  EAPI_TOKEN_ACCOUNT_1: 'coverpage.eapi_token_account_1',
  EAPI_TOKEN_ACCOUNT_2: 'coverpage.eapi_token_account_2',
  EAPI_TOKEN_PRINCIPAL_1: 'coverpage.eapi_token_principal_1',
  EAPI_TOKEN_PRINCIPAL_2: 'coverpage.eapi_token_principal_2'
};

/**
 * SSM (AWS Systems Manager) parameter paths
 */
const SSM = {
  ACCOUNT_ACCESS_TOKEN_PATH: 'ssm_path.account_access_token_ssm_path',
  ACS_ACCOUNT_TOKEN_PATH: 'ssm_path.acs_account_token_ssm_path',
  EAPI_FSTOR_TOKEN_PATH: 'ssm_path.eapi_fstor_token_ssm_path',
  EAPI_PK_PATH: 'ssm_path.eapi_pk_ssm_path'
};

/**
 * TestRail configuration paths
 */
const TESTRAIL = {
  HOST: 'testrail.host',
  USER: 'testrail.user',
  PASSWORD: 'testrail.password',
  PLAN_ID: 'testrail.plan_id',
  RUN_ID: 'testrail.run_id',
  SUITE_ID: 'testrail.suite_id',
  CREATE_TESTRUN: 'testrail.create_testrail_testrun',
  // Plan-based upload / run scoping
  TARGET_PLAN_ID: 'testrail.target_plan_id',
  RUN_MATCH: 'testrail.run_match',
  RUN_PRODUCT: 'testrail.run_product',
  SCOPE_RUN: 'testrail.scope_run',
  SCOPE_MODE: 'testrail.scope_mode',
  CASE_FIELDS: 'testrail.case_fields',
  RUN_PROFILES: 'testrail.run_profiles',
  ENV_LABEL: 'testrail.env_label'
};

/**
 * AWS configuration paths
 */
const AWS = {
  REGION: 'aws.region'
};

/**
 * General configuration paths
 */
const GENERAL = {
  ENV: 'env',
  GET_FROM_ENV: 'GET_FROM_ENV',
  COVERPAGE_ENH: 'COVERPAGE_ENH'
};

module.exports = {
  API,
  ACCOUNT,
  ACCOUNT_OTHER_TENANT,
  COVERPAGE,
  SSM,
  TESTRAIL,
  AWS,
  GENERAL
};
