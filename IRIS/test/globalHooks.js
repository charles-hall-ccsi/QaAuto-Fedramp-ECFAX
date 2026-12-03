const { writeFile, mkdir } = require('fs').promises;
const { config, importFresh, jwtDecode, lodash: { set } } = require('../helpers/common_libs');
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
const ACS_ACCOUNT_TOKEN = config.get('ssm_path.account_access_token_ssm_path');

const iris = new IRIS();
let testrailAvailable;
let suiteStartTime;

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
      suiteStartTime = Date.now();
      try {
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

        // Validate JWT token structure first
        if (!decodedToken.subscriptions || decodedToken.subscriptions.length === 0) {
          logger.error('JWT token is missing subscriptions. Token structure:', JSON.stringify(decodedToken, null, 2));
          throw new Error('JWT token is missing subscriptions array. Token may be invalid or expired.');
        }
        if (!decodedToken.accounts || decodedToken.accounts.length === 0) {
          // accounts array may be empty in newer token formats; derive from subscriptions
          const accountIdFromSub = decodedToken.subscriptions[0].account_id;
          if (!accountIdFromSub) {
            logger.error('JWT token is missing accounts and subscriptions have no account_id. Token structure:', JSON.stringify(decodedToken, null, 2));
            throw new Error('JWT token is missing accounts array and no account_id found in subscriptions.');
          }
          logger.warn(`JWT token accounts array is empty. Using account_id from subscriptions: ${accountIdFromSub}`);
          decodedToken.accounts = [{ account_id: accountIdFromSub }];
        }
        if (!decodedToken.user) {
          logger.error('JWT token is missing user. Token structure:', JSON.stringify(decodedToken, null, 2));
          throw new Error('JWT token is missing user information. Token may be invalid or expired.');
        }

        set(config, 'account_details.tenant_id', decodedToken.tenant_id);
        set(config, 'account_details.principal_id', decodedToken.sub);
        
        // Find subscriptions by type (more reliable than index-based logic)
        const outboundSubscription = decodedToken.subscriptions.find(s => s.type === 'FAX_OUTBOUND');
        const inboundSubscription = decodedToken.subscriptions.find(s => s.type === 'FAX_INBOUND');
        
        if (!outboundSubscription) {
          throw new Error('JWT token is missing FAX_OUTBOUND subscription');
        }
        if (!inboundSubscription) {
          throw new Error('JWT token is missing FAX_INBOUND subscription');
        }
        
        set(config, 'account_details.outbound_subscription_id', outboundSubscription.subscription_id);
        set(config, 'account_details.outbound_servicekey', outboundSubscription.servicekey.toString());
        set(config, 'account_details.inbound_subscription_id', inboundSubscription.subscription_id);
        set(config, 'account_details.inbound_servicekey', inboundSubscription.servicekey);
        
        set(config, 'account_details.account_id', decodedToken.accounts[0].account_id);
        set(config, 'account_details.email', decodedToken.user.email);

        const responseIb = await iris.getSubscription({
           subscriptionId: config.get('account_details.inbound_subscription_id')
        });
        set(config, 'account_details.csid', responseIb.body.attributes.csid);
        
        // Some inbound subscriptions may not have fax_number configured
        if (responseIb.body.attributes.fax_number) {
          set(config, 'account_details.did', responseIb.body.attributes.fax_number.toString());
        } else {
          logger.warn('Inbound subscription does not have fax_number configured');
          set(config, 'account_details.did', 'N/A');
        }
        
        const responseOb = await iris.getSubscription({
          subscriptionId: config.get('account_details.outbound_subscription_id')
        });
        set(config, 'account_details.tsid', responseOb.body.attributes.tsid);
        set(config, 'account_details.max_retrycount_total', responseOb.body.attributes.max_retrycount_total);
        set(config, 'account_details.max_retrycount_connect', responseOb.body.attributes.max_retrycount_connect);
        set(config, 'account_details.max_retrycount_noconnect', responseOb.body.attributes.max_retrycount_noconnect);
        set(config, 'account_details.service_name', responseOb.body.service_name);
        set(config, 'account_details.account_name', responseOb.body.account_name);
        if (responseOb.body.attributes.caller_id === '') {
          set(config, 'account_details.caller_id', '14809071910')
        }
        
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