const { writeFile, mkdir } = require('fs').promises;
const { config, jwtDecode, importFresh, lodash: { set } } = require('../helpers/common_libs');
const { isTrue, getFullTestTitle } = require('../helpers/utils');
const logger = require('../helpers/logger');
const AcsAPI = require('../helpers/apis/ACS/1.1');
const IdentityAPI = require('../helpers/apis/Identity/1.1');
const Identity = require('../helpers/apis/Identity/1.1');
const TestRailHelper = require('../helpers/testrail');
const SSMUtils = require('../helpers/aws/ssm');
const IdentityDbCrudAPI = require('../helpers/apis/Identity/1.1/db_crud_operations');
// const IRIS = require('../helpers/apis/IRIS');
const { name: packageName, version: packageVersion } = require('../package.json');

const testRailHelper = new TestRailHelper();

const addDelimiter = (str, delimiter = '='.repeat(100)) => `\n${delimiter}\n${str}\n${delimiter}`;

const testrailRunId = config.get('testrail.run_id');
const createTestrailTestRun = config.get('testrail.create_testrail_testrun');
// When TESTRAIL=<planId> is set, results upload to a run inside that plan.
const testrailTargetPlanId = config.get('testrail.target_plan_id');
const GET_FROM_ENV = config.get('GET_FROM_ENV');
const ACS_ACCOUNT_TOKEN = config.get('ssm_path.acs_account_token_ssm_path');

const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const identityAPI = new IdentityAPI();

let testrailAvailable;
let identityStatusRes;
let acsStatusRes;
let runVersion;
let passwordAlgoId;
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
    async function three() {
      suiteStartTime = Date.now();
      try {

        identityStatusRes = await Identity.getStatusInfo({ allowErrors: true, logs: false });
        acsStatusRes = await AcsAPI.getStatusInfo({ allowErrors: true, logs: false });
        runVersion = `ACS: ${acsStatusRes?.body?.build?.version || 'unknown'} , Identity: ${identityStatusRes?.body?.build?.version || 'unknown'}`;
        let principalId;
        
        // capture token from the AWS SSM Parameters if 'GET_FROM_ENV' in default.js flag is set to false
        // identityAPI.postMintUserToken will fail for some cases in identity.
        let jwtToken = config.get('apis.jwt.access_token');

        if (GET_FROM_ENV === 'false' || !GET_FROM_ENV) {          
          const Parameters = await SSMUtils.getParameters([ACS_ACCOUNT_TOKEN]);
          set(config, 'apis.acs_identity.access_token',Parameters.find(ssm => ssm.Name === ACS_ACCOUNT_TOKEN).Value);          
          principalId = config.get('account_details.principal_id');
          const { text: userJwtToken } = await identityAPI.postMintUserToken({ principalId });
          set(config, 'apis.jwt.access_token', userJwtToken);
          jwtToken = userJwtToken;
        }        
        
        if (!jwtToken) throw new Error('Provided JWT token is missing');
        const decodedToken = jwtDecode(jwtToken);

        if (!decodedToken.subscriptions || decodedToken.subscriptions.length === 0) {
          throw new Error('Provided JWT token has no subscriptions');
        }

        set(config, 'account_details.tenant_id', decodedToken.tenant_id);
        set(config, 'account_details.principal_id', decodedToken.sub);

        if (decodedToken.subscriptions[0].type === 'FAX_OUTBOUND') {          
          set(config, 'account_details.outbound_subscription_id', decodedToken.subscriptions[0].subscription_id);
          set(config, 'account_details.outbound_servicekey', decodedToken.subscriptions[0].servicekey);
          // Use account_id from subscription if accounts array is empty
          if (!decodedToken.accounts || decodedToken.accounts.length === 0) {
            set(config, 'account_details.account_id', decodedToken.subscriptions[0].account_id);
          }
        }
        else {
          set(config, 'account_details.outbound_subscription_id', decodedToken.subscriptions[1].subscription_id);
          set(config, 'account_details.outbound_servicekey', decodedToken.subscriptions[1].servicekey);
          // Use account_id from subscription if accounts array is empty
          if (!decodedToken.accounts || decodedToken.accounts.length === 0) {
            set(config, 'account_details.account_id', decodedToken.subscriptions[1].account_id);
          }
        }
        if (decodedToken.subscriptions[0].type === 'FAX_INBOUND') {
          set(config, 'account_details.inbound_subscription_id', decodedToken.subscriptions[0].subscription_id);
          set(config, 'account_details.inbound_servicekey', decodedToken.subscriptions[0].servicekey);
        }
        else {
          set(config, 'account_details.inbound_subscription_id', decodedToken.subscriptions[1].subscription_id);
          set(config, 'account_details.inbound_servicekey', decodedToken.subscriptions[1].servicekey);
        }
        
        // Set account_id from accounts array if available, otherwise it's already set from subscription
        if (decodedToken.accounts && decodedToken.accounts.length > 0) {
          set(config, 'account_details.account_id', decodedToken.accounts[0].account_id);
        }
        
        set(config, 'account_details.email', decodedToken.user?.email);

        const outboundSubscriptionInJwt = decodedToken.subscriptions?.find(s => s.type === 'FAX_OUTBOUND');
        if (!outboundSubscriptionInJwt) throw new Error('Provided JWT token is missing FAX_OUTBOUND subscription');

        const inboundSubscriptionInJwt = decodedToken.subscriptions?.find(s => s.type === 'FAX_INBOUND');
        if (!inboundSubscriptionInJwt) throw new Error('Provided JWT token is missing FAX_INBOUND subscription');


        const { body: responseInbound } = await acsAPI.getSubscription({
          subscriptionId: config.get('account_details.inbound_subscription_id')
        });        
        set(config, 'account_details.csid', responseInbound.attributes.csid);
        set(config, 'account_details.did', responseInbound.attributes.fax_number);
        set(config, 'account_details.inbound_service_id', responseInbound.service_id)
        const { body: responseOutbound } = await acsAPI.getSubscription({
          subscriptionId: config.get('account_details.outbound_subscription_id')
        });
        set(config, 'account_details.tsid', responseOutbound.attributes.tsid);      
        set(config, 'account_details.outbound_service_id', responseOutbound.service_id); 
        set(config, 'account_details.caller_id', responseOutbound.attributes.caller_id === '' ? '14809071910' : responseOutbound.caller_id);

        

        const { body: { subject: { federation } } } = await identityAPI.getPrincipal({
          principalId: config.get('account_details.principal_id')
        });

        set(config, 'apis.acs_identity.registration_id', federation.registration_id)
        set(config, 'apis.acs_identity.external_system', federation.external_system)
        importFresh("config");

        if (testrailRunId || isTrue(createTestrailTestRun) || testrailTargetPlanId) {
          // check Testrail connectivity
          testrailAvailable = await TestRailHelper.available();
        }
        // CREATE PASSWORD ALGO
        const payload = {
          algorithm: `PBKDF2`,
          active: true,
          isRemove: false,
          attributes: {
            'secret': 'my secret',
            'salt_length': "8",
            'iterations': '400000',
            'hash_width': '256'
          }
        }
        // POST /password_algorithms is platform-level and needs PLATFORM_ADMIN. The gctest
        // principal only has SCIM_USER/USER/TENANT_ADMIN, so the call returns 403. No test
        // reads this algorithm's id, and tests that need an algorithm create their own (and
        // fail on their own if the caller lacks permission), so a 403 here is logged and the
        // run continues. Any other failure still aborts the run.
        const algoResponse = await identityAPI.postPasswordAlgorithms({
          payload,
          allowErrors: true
        });
        if (algoResponse.status === 403) {
          logger.warn('Global password algorithm not created: principal lacks PLATFORM_ADMIN (403). Continuing without it.');
        } else if (algoResponse.status >= 400) {
          throw new Error(`Creating global password algorithm failed: ${algoResponse.status} ${JSON.stringify(algoResponse.body)}`);
        } else {
          passwordAlgoId = algoResponse.body.password_algorithm_id;
        }
      } catch (e) {
        logger.error(e);
        throw new Error(e);

      }
    }


  ],
  afterAll: [
    // on 'suite end'
    async function () {

      try {
        // passwordAlgoId is undefined when the algorithm was not created (e.g. 403 in beforeAll)
        if (passwordAlgoId) await identityDbCrudAPI.deletePasswordAlgos([passwordAlgoId]);
      } catch (error) {
        logger.error(`Error on deleting Password Algo: ${error.message}`);
      }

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

      // write results to file. Always write it (even when empty) so a run that collapsed
      // in a `before` hook — producing zero test results — still leaves an inspectable
      // artifact instead of silently writing nothing.
      try {
        await mkdir('reports');
      } catch (e) {
        // do nothing
      } finally {
        await writeFile('reports/testrail.json', JSON.stringify(testRailHelper.results, null, 2));
      }

      // print test summary
      try {

        console.table({
          'Test Package': {
            name: packageName,
            version: packageVersion.replaceAll('.', ',')
          },
          ...(acsStatusRes.body && acsStatusRes.body.build ? { 'API 1': { name: acsStatusRes.body.build.name, version: acsStatusRes.body.build.version } } : {}),
          ...(identityStatusRes.body && identityStatusRes.body.build ? { 'API 2': { name: identityStatusRes.body.build.name, version: identityStatusRes.body.build.version } } : {})
        });

        const testFilterIndex = process.argv.indexOf('-f') + 1;
        console.table({
          'Test Parameters': {
            'Environment': process.env.NODE_ENV,
            'Test Filter Parameter': testFilterIndex ? process.argv[testFilterIndex] : undefined
          },
        });

        // Always print the counts table. When it's all zeros, the run produced no test
        // results — almost always because a `before` hook threw and aborted the suite
        // before any test executed. Call that out explicitly so the empty report is not
        // mistaken for a clean/skipped run.
        console.table({
          passed: testRailHelper.results.filter(r => r.status_id === 1).length,
          failed: testRailHelper.results.filter(r => r.status_id === 5).length,
          skipped: testRailHelper.results.filter(r => r.status_id === 2).length
        });
        if (!testRailHelper.results.length) {
          console.log('No test results recorded. Either every test was skipped (e.g. an environment-capability guard such as "AWS not available" / "service token unavailable" — see pending count above), or the suite aborted in a `before` hook before any test ran (check the log above for a hook failure such as an expired AWS token or a 403/400 in setup).');
        }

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