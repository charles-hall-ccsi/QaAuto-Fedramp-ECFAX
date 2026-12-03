const { writeFile, mkdir } = require('fs').promises;

let { config, importFresh, jwtDecode, lodash: { set } } = require('../helpers/common_libs');
const { isTrue, getFullTestTitle } = require('../helpers/utils');
const logger = require('../helpers/logger');
const SSMUtils = require('../helpers/aws/ssm');
const TokenAPI = require('../helpers/services/tokenAPI');
const ACS = require('../helpers/apis/ACS')
const FaxServicesAPI = require('../helpers/services/faxServicesApi');
const TestRailHelper = require('../helpers/testrail');
const { name: packageName, version: packageVersion } = require('../package.json');

const testRailHelper = new TestRailHelper();
const acs = new ACS();

const addDelimiter = (str, delimiter = '='.repeat(100)) => `\n${delimiter}\n${str}\n${delimiter}`;

const testrailRunId = config.get('testrail.run_id');
const createTestrailTestRun = config.get('testrail.create_testrail_testrun');
// When TESTRAIL=<planId> is set, results upload to a run inside that plan.
const testrailTargetPlanId = config.get('testrail.target_plan_id');
let testrailAvailable;
let jwtToken;
let jwtToken2;
let runVersion;
let response;
let response2;
let suiteStartTime;

const GET_FROM_ENV = config.get('GET_FROM_ENV');

async function getsubscriptiondata(boundSub) {
  const res = await acs.getSUBinfo({
      boundSub,
      allowErrors: false
  })
  return res;
}

async function getsubscriptiondata2(boundSub) {
  const res = await acs.getSUBinfo2({
      boundSub,
      allowErrors: false
  })
  return res;
}

exports.mochaHooks = {
  beforeEach: [
    // on 'test start'
    function () {
      if (this.currentTest) {
        // log test title
        logger.info(addDelimiter(`Starting test: "${getFullTestTitle(this.currentTest)}"`));
      }
    }
  ],
  afterEach: [
    // on 'test end'
    function () {
      if (this.currentTest) {
        // log test title and test result
        logger.info(addDelimiter(`Finished test: "${getFullTestTitle(this.currentTest)}".\nTest result: ${this.currentTest.state.toUpperCase()}`));
        // add result to TestRail collection
        testRailHelper.addResult(this.currentTest, runVersion);
        // log error
        if (this.currentTest.err) {
          logger.error(this.currentTest.err);
        }
      }
    }
  ],
  beforeAll: [
    // on 'suite start'
    async function () {
      suiteStartTime = Date.now();
      // // capture token from the AWS SSM Parameters if 'GET_FROM_ENV' in default.js flag is set to false
      if (GET_FROM_ENV === 'false' || !GET_FROM_ENV) {
        const ACCOUNT_ACCESS_TOKEN_SSM_PATH = config.get('ssm_path.account_access_token_ssm_path');
          try {
            const Parameters = await SSMUtils.getParameters(
              [
                ACCOUNT_ACCESS_TOKEN_SSM_PATH
              ]);
              config.apis.jwt.access_token = Parameters.find(ssm => ssm.Name === ACCOUNT_ACCESS_TOKEN_SSM_PATH).Value;
              const jwt = await TokenAPI.getToken(config.get('account_details.principal_id'));
              jwtToken = jwt.text
            if  (config.get('account_details_other_tenant.principal_id') !== '') {
              try {
                const jwt2 = await TokenAPI.getToken(config.get('account_details_other_tenant.principal_id'));
                jwtToken2 = jwt2.text
                set(config, 'apis.jwt.access_token2', jwtToken2);
              } catch (e2) {
                logger.error(`Failed to mint token for tenant B: ${e2.message}. Tenant B tests will be skipped.`);
              }
            }
            set(config, 'apis.jwt.access_token', jwtToken);
          } catch (e) {
            logger.error(e);
            throw new Error(e);
          }

          // capture the eAPI private key from SSM (used for eAPI token generation tests)
          try {
            const EAPI_PK_SSM_PATH = config.get('ssm_path.eapi_pk_ssm_path');
            const pkParameters = await SSMUtils.getParameters([EAPI_PK_SSM_PATH]);
            const pkParam = pkParameters.find(ssm => ssm.Name === EAPI_PK_SSM_PATH);
            if (pkParam) {
              set(config, 'account_details.eapi_pk', pkParam.Value);
            } else {
              logger.error(`eAPI PK not found at SSM path ${EAPI_PK_SSM_PATH}. eAPI token tests will be skipped.`);
            }
          } catch (ePk) {
            logger.error(`Failed to fetch eAPI PK from SSM: ${ePk.message}. eAPI token tests will be skipped.`);
          }
        }

      const statusResponse = await FaxServicesAPI.getStatus({ allowErrors: true, logs: false })
      runVersion = `eAPI: ${statusResponse.body.build.version}`

        // Tenant A
      const decodedToken = jwtDecode(config.get('apis.jwt.access_token'));

      set(config, 'apis.fstor_api.access_token', config.get('apis.jwt.access_token'));
      set(config, 'coverpage.myaccount_token', config.get('apis.jwt.access_token'));
      set(config, 'account_details.tenant_id', decodedToken.tenant_id);
      set(config, 'coverpage.tenent_template_owner_id', decodedToken.tenant_id);
      set(config, 'account_details.principal_id', decodedToken.sub);
      set(config, 'coverpage.principle_template_owner_id', decodedToken.sub);
      if (decodedToken.subscriptions[0].type === 'FAX_OUTBOUND') {
        set(config, 'account_details.outbound_subscription_id', decodedToken.subscriptions[0].subscription_id);
        set(config, 'account_details.outbound_servicekey', decodedToken.subscriptions[0].servicekey);
      }
      else
      {
        set(config, 'account_details.outbound_subscription_id', decodedToken.subscriptions[1].subscription_id);
        set(config, 'account_details.outbound_servicekey', decodedToken.subscriptions[1].servicekey);
      }
      if (decodedToken.subscriptions[0].type === 'FAX_INBOUND') {
        set(config, 'account_details.inbound_subscription_id', decodedToken.subscriptions[0].subscription_id);
        set(config, 'account_details.inbound_servicekey', decodedToken.subscriptions[0].servicekey);
      }
      else
      {
        set(config, 'account_details.inbound_subscription_id', decodedToken.subscriptions[1].subscription_id);
        set(config, 'account_details.inbound_servicekey', decodedToken.subscriptions[1].servicekey);
      }
      // Get account_id from subscriptions if accounts array is empty
      const accountId = decodedToken.accounts && decodedToken.accounts.length > 0 
        ? decodedToken.accounts[0].account_id 
        : decodedToken.subscriptions[0].account_id;
      set(config, 'account_details.account_id', accountId);
      set(config, 'coverpage.account_template_owner_id', accountId);
      set(config, 'account_details.email', decodedToken.user.email);

      const outboundSubscriptionInJwt = decodedToken.subscriptions.find(s => s.type === 'FAX_OUTBOUND');
      if (!outboundSubscriptionInJwt) throw new Error('Provided JWT token is missing FAX_OUTBOUND subscription');
      
      const inboundSubscriptionInJwt = decodedToken.subscriptions.find(s => s.type === 'FAX_INBOUND');
      if (!inboundSubscriptionInJwt) throw new Error('Provided JWT token is missing FAX_INBOUND subscription');

      // get the sub attributes
      response = await getsubscriptiondata(config.get('account_details.inbound_subscription_id'))
      set(config, 'account_details.csid', response.body.attributes.csid);
      set(config, 'account_details.did', response.body.fax_number);
      // Populate dids array with the same DID twice (for multi-destination tests)
      set(config, 'account_details.dids', [response.body.fax_number, response.body.fax_number]);
      response = await getsubscriptiondata(config.get('account_details.outbound_subscription_id'))
      set(config, 'account_details.tsid', response.body.attributes.tsid);
      set(config, 'account_details.tsidnospace', response.body.attributes.tsid.replace(/\s/g, ''));
      if (response.body.attributes.caller_id === '') {
        set(config, 'account_details.caller_id', '19892038467')
      }else{
        set(config, 'account_details.caller_id', response.body.attributes.caller_id)
      }

      // console.log('tenant 1 is ', config.get('account_details.tenant_id'))
      // console.log('principal is ', config.get('account_details.principal_id'))
      // console.log('principal is ', config.get('coverpage.principle_template_owner_id'))
      // console.log('in sub is ', config.get('account_details.inbound_subscription_id'))
      // console.log('in key is ', config.get('account_details.inbound_servicekey'))
      // console.log('out sub is ', config.get('account_details.outbound_subscription_id'))
      // console.log('out key is ', config.get('account_details.outbound_servicekey'))
      // console.log('account is ', config.get('account_details.account_id'))
      // console.log('email is ', config.get('account_details.email'))
      // console.log('inbound csid is ', config.get('account_details.csid'))
      // console.log('tsid is ', config.get('account_details.tsid'))
      // console.log('tsid2 is ', config.get('account_details.tsidnospace'))
      console.log('caller_id is ', config.get('account_details.caller_id'))
      // console.log('faxnumber is ', config.get('account_details.did'))
      // console.log('fstor token is ', config.get('apis.fstor_api.access_token'))

      // Tenant B
      if (config.get('apis.jwt.access_token2') !== ''){
      const decodedToken2 = jwtDecode(config.get('apis.jwt.access_token2'));
      // set(config, 'apis.fstor_api.access_token', config.get('apis.jwt.access_token'));
      set(config, 'account_details_other_tenant.tenant_id', decodedToken2.tenant_id);
      set(config, 'account_details_other_tenant.principal_id', decodedToken2.sub);

      const outboundSub2 = decodedToken2.subscriptions.find(s => s.type === 'FAX_OUTBOUND');
      const inboundSub2 = decodedToken2.subscriptions.find(s => s.type === 'FAX_INBOUND');

      if (outboundSub2) {
        set(config, 'account_details_other_tenant.outbound_subscription_id', outboundSub2.subscription_id);
        set(config, 'account_details_other_tenant.outbound_servicekey', outboundSub2.servicekey);
      }
      if (inboundSub2) {
        set(config, 'account_details_other_tenant.inbound_subscription_id', inboundSub2.subscription_id);
        set(config, 'account_details_other_tenant.inbound_servicekey', inboundSub2.servicekey);
      }

      // Get account_id from subscriptions if accounts array is empty
      const accountId2 = decodedToken2.accounts && decodedToken2.accounts.length > 0 
        ? decodedToken2.accounts[0].account_id 
        : decodedToken2.subscriptions[0].account_id;
      set(config, 'account_details_other_tenant.account_id', accountId2);
      set(config, 'account_details_other_tenant.email', decodedToken2.user.email);

      if (!outboundSub2) {
        logger.error('Tenant B JWT is missing FAX_OUTBOUND subscription. Some cross-tenant tests will be skipped.');
      }
      if (!inboundSub2) {
        logger.error('Tenant B JWT is missing FAX_INBOUND subscription. Some cross-tenant tests will be skipped.');
      }

      // get the sub attributes (only if subscriptions exist)
      if (inboundSub2) {
        response2 = await getsubscriptiondata2(config.get('account_details_other_tenant.inbound_subscription_id'))
        set(config, 'account_details_other_tenant.csid', response2.body.attributes.csid);
        set(config, 'account_details_other_tenant.did', response2.body.attributes.fax_number);
        // Populate dids array with the same DID twice (for multi-destination tests)
        set(config, 'account_details_other_tenant.dids', [response2.body.fax_number, response2.body.fax_number]);
      }
      if (outboundSub2) {
        response2 = await getsubscriptiondata2(config.get('account_details_other_tenant.outbound_subscription_id'))
        set(config, 'account_details_other_tenant.tsid', response2.body.attributes.tsid);
        set(config, 'account_details_other_tenant.tsidnospace', response2.body.attributes.tsid.replace(/\s/g, ''));
        if (response2.body.attributes.caller_id === '') {
          set(config, 'account_details_other_tenant.caller_id', '19892038467')
        }else{
          set(config, 'account_details_other_tenant.caller_id', response2.body.attributes.caller_id)
        }
      }

      // console.log('tenant 2 is ', config.get('account_details_other_tenant.tenant_id'))
      // console.log('principal is ', config.get('account_details_other_tenant.principal_id'))
      // console.log('in sub is ', config.get('account_details_other_tenant.inbound_subscription_id'))
      // console.log('in key is ', config.get('account_details_other_tenant.inbound_servicekey'))
      // console.log('out sub is ', config.get('account_details_other_tenant.outbound_subscription_id'))
      // console.log('out key is ', config.get('account_details_other_tenant.outbound_servicekey'))
      // console.log('account is ', config.get('account_details_other_tenant.account_id'))
      // console.log('email is ', config.get('account_details_other_tenant.email'))
      // console.log('inbound csid is ', config.get('account_details_other_tenant.csid'))
      // console.log('tsid is ', config.get('account_details_other_tenant.tsid'))
      // console.log('tsid2 is ', config.get('account_details_other_tenant.tsidnospace'))
      // console.log('caller_id is ', config.get('account_details_other_tenant.caller_id'))
      // console.log('faxnumber is ', config.get('account_details_other_tenant.did'))
      
      // if (COVERPAGE_ENH) {
      //  if (!EAPI_TOKEN_ACCOUNT_1) {
      //    console.log('Getting token for Account admin 1 using token api!');
      //    const principalId = config.get('coverpage.account_admin_1_principal_id');;
      //    const userToken = await TokenAPI.getToken(principalId);
      //    set(config, 'coverpage.eapi_token_account_1', userToken.text);
      //  }
      //  if (!EAPI_TOKEN_ACCOUNT_2) {
      //    console.log('Getting token for Account admin 2 using token api!');
      //    const principalId = config.get('coverpage.account_admin_2_principal_id');;
      //    const userToken = await TokenAPI.getToken(principalId);
      //    set(config, 'coverpage.eapi_token_account_2', userToken.text);
      //  }
      //  if (!EAPI_TOKEN_PRINCIPAL_1) {
      //    console.log('Getting token for Principal 1 using token api!');
      //    const principalId = config.get('coverpage.principal_1_principal_id');;
      //    const userToken = await TokenAPI.getToken(principalId);
      //    set(config, 'coverpage.eapi_token_principal_1', userToken.text);
      //  }
      //  if (!EAPI_TOKEN_PRINCIPAL_2) {
      //    console.log('Getting token for Principal 2 using token api!');
      //    const principalId = config.get('coverpage.principal_2_principal_id');;
      //    const userToken = await TokenAPI.getToken(principalId);
      //    set(config, 'coverpage.eapi_token_principal_2', userToken.text);
      //  }
      // }
    }
      // check Testrail connectivity
      if (testrailRunId || isTrue(createTestrailTestRun) || testrailTargetPlanId) {
        testrailAvailable = await TestRailHelper.available();
      }
    }
  ],
  afterAll: [
    // on 'suite end'
    async function () {

      // All TestRail work is wrapped so a failure here can never prevent the
      // end-of-run summary (counts + total run time) from printing.
      try {
        // Plan-based flow: TESTRAIL=<planId> set in .env.
        // Verify the plan exists, find the matching run, scope it, then upload.
        if (testrailAvailable && testrailTargetPlanId) {
          const resolved = await testRailHelper.resolveRunFromPlan();
          if (resolved) {
            // Restrict the run to the cases for this suite profile (smoke/regression/prod)
            await testRailHelper.scopeRunToProfile();
            await testRailHelper.uploadResults();
          }
        } else {
          // Legacy flow: explicit run_id or create-testrun via plan/suite.
          // create Testrail test run:
          if (testrailAvailable && isTrue(createTestrailTestRun)) {
            await testRailHelper.createTestRun();
          }

          // upload results to the TestRail
          if (testrailAvailable && (testrailRunId || isTrue(createTestrailTestRun))) {
            await testRailHelper.uploadResults();
          }
        }
      } catch (e) {
        logger.error(`TestRail upload/scoping failed: ${e.message}`);
      }

      // write results to file
      if (testRailHelper.results.length) {
        try {
          await mkdir('reports');
        } catch (e) {
          // do nothing
        } finally {
          await writeFile('reports/testrail.json', JSON.stringify(testRailHelper.results, null, 2));
        }
      }

      // print test summary
      try {
        const getStatusResponse = await FaxServicesAPI.getStatus({ allowErrors: true, logs: false })
        if (getStatusResponse.body && getStatusResponse.body.build) {
          console.table({
            'Application': {
              name: getStatusResponse.body.build.name,
              version: getStatusResponse.body.build.version
            },
            'Test Package': {
              name: packageName,
              version: packageVersion
            }
          });
        }

        const testFilterIndex = process.argv.indexOf('-f') + 1;
        console.table({
          'Test Parameters': {
            'Environment': process.env.NODE_ENV,
            'Test Filter Parameter': testFilterIndex ? process.argv[testFilterIndex] : undefined
          },
        });

        if (testRailHelper.results.length) {
          console.table({
            passed: testRailHelper.results.filter(r => r.status_id === 1).length,
            failed: testRailHelper.results.filter(r => r.status_id === 5).length,
            skipped: testRailHelper.results.filter(r => r.status_id === 2).length
          });
        }

        // Print total run time
        if (suiteStartTime) {
          const elapsed = (Date.now() - suiteStartTime) / 1000;
          const minutes = Math.floor(elapsed / 60);
          const seconds = (elapsed % 60).toFixed(1);
          console.log(`Total run time: ${minutes}m ${seconds}s (${elapsed.toFixed(1)}s)`);
        }
      } catch (e) {
        logger.error(`Error generating summary log message: ${e.message}`);
      }
    }
  ]
};