/* eslint-disable no-undef */
const { writeFile, mkdir } = require('fs').promises;
const { config, importFresh,jwtDecode, lodash: {set} } = require('../helpers/common_libs');
const { isTrue, getFullTestTitle } = require('../helpers/utils');
const logger = require('../helpers/logger');
const SSMUtils = require('../helpers/aws/ssm')
const IRIS = require('../helpers/apis/IRIS');
const TestRailHelper = require('../helpers/testrail');
const { name: packageName, version: packageVersion } = require('../package.json');


const testRailHelper = new TestRailHelper();

const addDelimiter = (str, delimiter = '='.repeat(100)) => `\n${delimiter}\n${str}\n${delimiter}`;

const testrailRunId = config.get('testrail.run_id');
const GET_FROM_ENV = config.get('GET_FROM_ENV');
const createTestrailTestRun = config.get('testrail.create_testrail_testrun');
// When TESTRAIL=<planId> is set, results upload to a run inside that plan.
const testrailTargetPlanId = config.get('testrail.target_plan_id');
const ACS_ACCOUNT_TOKEN = config.get('ssm_path.acs_account_token_ssm_path');
const iris = new IRIS();

let testrailAvailable;
const suiteStartTime = Date.now();
let testCount = 0;
let passedCount = 0;
let failedCount = 0;

exports.mochaHooks = {
  beforeEach: [
    // on 'test start'
    function one() {
      if (this.currentTest) {
        // log test title
        logger.info(addDelimiter(`Starting test: "${getFullTestTitle(this.currentTest)}"`));
      }
    }
  ],
  afterEach: [
    // on 'test end'
    function two() {
      if (this.currentTest) {
        testCount += 1;
        if (this.currentTest.state === 'passed') passedCount += 1;
        if (this.currentTest.state === 'failed') failedCount += 1;
        const elapsed = ((Date.now() - suiteStartTime) / 1000).toFixed(1);
        const status = this.currentTest.state === 'passed' ? '✓' : '✗';
        console.log(`[${status}] ${testCount} completed | Passed: ${passedCount} | Failed: ${failedCount} | Elapsed: ${elapsed}s`);
        // log test title and test result
        logger.info(addDelimiter(`Finished test: "${getFullTestTitle(this.currentTest)}".\nTest result: ${this.currentTest.state.toUpperCase()}`));
        // add result to TestRail collection.
        testRailHelper.addResult(this.currentTest);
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
      try {       
        // // capture token from the AWS SSM Parameters if 'GET_FROM_ENV' in default.js flag is set to false
        if (GET_FROM_ENV === 'false' || !GET_FROM_ENV) {
          const Parameters = await SSMUtils.getParameters([ACS_ACCOUNT_TOKEN]);
          config.apis.acs_identity.access_token = Parameters.find(ssm => ssm.Name === ACS_ACCOUNT_TOKEN).Value;
          const { text: userJwtToken } = await iris.postJWTcreate({
            principalId: config.get('account_details.principal_id')
          })         
          set(config, 'apis.jwt.access_token', userJwtToken);
          // To load the latest modified config
          importFresh("config");
        }      
        const decodedToken = jwtDecode(config.get('apis.jwt.access_token'));
        set(config, 'apis.fstor_api.access_token', config.get('apis.jwt.access_token'));
        set(config, 'account_details.tenant_id', decodedToken.tenant_id);
        set(config, 'account_details.principal_id', decodedToken.sub);
        if (decodedToken.subscriptions[0].type === 'FAX_OUTBOUND') {
          set(config, 'account_details.outbound_subscription_id', decodedToken.subscriptions[0].subscription_id);
          set(config, 'account_details.outbound_servicekey', decodedToken.subscriptions[0].servicekey.toString());
        }
        else {
          set(config, 'account_details.outbound_subscription_id', decodedToken.subscriptions[1].subscription_id);
          set(config, 'account_details.outbound_servicekey', decodedToken.subscriptions[1].servicekey.toString());
        }
        if (decodedToken.subscriptions[0].type === 'FAX_INBOUND') {
          set(config, 'account_details.inbound_subscription_id', decodedToken.subscriptions[0].subscription_id);
          set(config, 'account_details.inbound_servicekey', decodedToken.subscriptions[0].servicekey);
        }
        else {
          set(config, 'account_details.inbound_subscription_id', decodedToken.subscriptions[1].subscription_id);
          set(config, 'account_details.inbound_servicekey', decodedToken.subscriptions[1].servicekey);
        }
        set(config, 'account_details.account_id', decodedToken.accounts[0].account_id);
        set(config, 'account_details.email', decodedToken.user.email);

        const outboundSubscriptionInJwt = decodedToken.subscriptions.find(s => s.type === 'FAX_OUTBOUND');
        if (!outboundSubscriptionInJwt) throw new Error('Provided JWT token is missing FAX_OUTBOUND subscription');

        const inboundSubscriptionInJwt = decodedToken.subscriptions.find(s => s.type === 'FAX_INBOUND');
        if (!inboundSubscriptionInJwt) throw new Error('Provided JWT token is missing FAX_INBOUND subscription');

        // get the sub attributes
        responseIb = await iris.getSubscription({
           subscriptionId: config.get('account_details.inbound_subscription_id')
        });
        set(config, 'account_details.csid', responseIb.body.attributes.csid);
        set(config, 'account_details.did', responseIb.body.attributes.fax_number.toString());
        responseOb = await iris.getSubscription({
          subscriptionId: config.get('account_details.outbound_subscription_id')
        });
        set(config, 'account_details.tsid', responseOb.body.attributes.tsid);
        set(config, 'account_details.max_retrycount_total', responseOb.body.attributes.max_retrycount_total);
        set(config, 'account_details.max_retrycount_connect', responseOb.body.attributes.max_retrycount_connect);
        set(config, 'account_details.max_retrycount_noconnect', responseOb.body.attributes.max_retrycount_noconnect);
        set(config, 'account_details.service_name', responseOb.body.service_name);
        set(config, 'account_details.account_name', responseOb.body.account_name);
        if (responseOb.body.attributes.caller_id === '') {
          set(config, 'account_details.caller_id', '19892038467')
        }
        // Get Principal Details.
        const responsePrincipal = await iris.getPSRVRECIP({
          principalId: config.get('account_details.principal_id')
        });
       
        set(config, 'account_details.namer', responsePrincipal.body.name);
        set(config, 'account_details.email_address', responsePrincipal.body.email_address);
        
      }
      catch (e) {
        logger.error(e);
        throw new Error(e);
      }
      if (testrailRunId || isTrue(createTestrailTestRun) || testrailTargetPlanId) {
        // check Testrail connectivity
        testrailAvailable = await TestRailHelper.available();
      }
    }
  ],
  afterAll: [
    // on 'suite end'
    async function four() {

      // Plan-based flow: TESTRAIL=<planId> set in .env.
      // Verify the plan exists, find the matching run, scope it, then upload.
      if (testrailAvailable && testrailTargetPlanId) {
        const resolved = await testRailHelper.resolveRunFromPlan();
        if (resolved) {
          // Restrict the run to only the cases for this suite profile (smoke/regression/prod)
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

      // write results to file
      if (testRailHelper.results.length) {
        try {
          await mkdir('reports');
        } catch (e) {
          // do nothing
          console.log(e.error)
        } finally {
          await writeFile('reports/testrail.json', JSON.stringify(testRailHelper.results, null, 2));
        }
      }

      // print test summary
      try {
        // €Implement IRIS API version info 

        // const getStatusResponse = await AcsAPI.getStatusInfo({ allowErrors: true, logs: false })
        // if (getStatusResponse.body && getStatusResponse.body.build) {
        //   console.table({
        //     'Application': {
        //       name: getStatusResponse.body.build.name,
        //       version: getStatusResponse.body.build.version
        //     },
        //     'Test Package': {
        //       name: packageName,
        //       version: packageVersion
        //     }
        //   });
        // }

        console.table({
          'Test Package': {
            name: packageName,
            version: packageVersion
          }
        });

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

        const totalSeconds = ((Date.now() - suiteStartTime) / 1000).toFixed(1);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = (totalSeconds % 60).toFixed(1);
        console.log(`\nTotal run time: ${minutes}m ${seconds}s (${totalSeconds}s)`);
      } catch (e) {
        logger.error(`Error generating summary log message: ${e.message}`);
      }
    }
  ]
};
