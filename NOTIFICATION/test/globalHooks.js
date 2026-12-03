const { writeFile, mkdir } = require('fs').promises;
const { set } = require('lodash');
const jwtDecode = require('jwt-decode');
const importFresh = require('import-fresh');
const { config } = require('../helpers/common_libs');
const { isTrue, getFullTestTitle } = require('../helpers/utils');
const logger = require('../helpers/logger');
const TestRailHelper = require('../helpers/testrail');
const { name: packageName, version: packageVersion } = require('../package.json');
const SSMUtils = require('../helpers/aws/ssm');
const TokenAPI = require('../helpers/apis/tokenAPI');
const ACS = require('../helpers/apis/ACS');

const testRailHelper = new TestRailHelper();
const acs = new ACS();

const addDelimiter = (str, delimiter = '='.repeat(100)) => `\n${delimiter}\n${str}\n${delimiter}`;

const testrailRunId = config.get('testrail.run_id');
const createTestrailTestRun = config.get('testrail.create_testrail_testrun');
// When TESTRAIL=<planId> is set, results upload to a run inside that plan.
const testrailTargetPlanId = config.get('testrail.target_plan_id');
let testrailAvailable;
let jwtToken;
let response;
// Captured when this module is loaded (start of the run) so the summary can
// report total elapsed time.
const suiteStartTime = Date.now();

/** Format a millisecond duration as e.g. "1m 58.6s (118.6s)". */
const formatDuration = (ms) => {
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds - (minutes * 60);
  const human = minutes > 0 ? `${minutes}m ${seconds.toFixed(1)}s` : `${seconds.toFixed(1)}s`;
  return `${human} (${totalSeconds.toFixed(1)}s)`;
};

// Function to display test summary
const displayTestSummary = async () => {
  // Small delay to let any pending logs flush
  await new Promise((resolve) => { setTimeout(resolve, 1000); });
  
  console.log(`\n\n${  '='.repeat(100)}`);
  console.log('='.repeat(100));
  console.log('                              TEST SUMMARY');
  console.log('='.repeat(100));
  console.log('='.repeat(100));
  
  try {
    // Display package information
    console.table({
      'Test Package': {
        name: packageName,
        version: packageVersion
      }
    });

    // Display test parameters
    const testFilterIndex = process.argv.indexOf('-f') + 1;
    console.table({
      'Test Parameters': {
        'Environment': process.env.NODE_ENV,
        'Test Filter Parameter': testFilterIndex ? process.argv[testFilterIndex] : undefined
      }
    });

    // Display test results. Prefer the live results, but fall back to the
    // preserved tally because uploadResults() clears `results` after upload.
    if (testRailHelper.results.length) {
      console.table({
        passed: testRailHelper.results.filter(r => r.status_id === 1).length,
        failed: testRailHelper.results.filter(r => r.status_id === 5).length,
        skipped: testRailHelper.results.filter(r => r.status_id === 2).length
      });
    } else {
      const counts = testRailHelper.summaryCounts || { passed: 0, failed: 0, skipped: 0 };
      if (counts.passed || counts.failed || counts.skipped) {
        console.table(counts);
      } else {
        console.log('No test results collected');
      }
    }
  } catch (e) {
    console.error('Error displaying summary:', e.message);
    // Minimal fallback
    console.table({ 'Test Package': { name: packageName, version: packageVersion } });
  }

  console.log(`\nTotal run time: ${formatDuration(Date.now() - suiteStartTime)}`);

  console.log('='.repeat(100));
  console.log('='.repeat(100));
  console.log('                         TEST SUMMARY COMPLETE');
  console.log('='.repeat(100));
  console.log(`${'='.repeat(100)  }\n\n`);
  
  // Give time for output to flush before process exits
  await new Promise((resolve) => { setTimeout(resolve, 500); });
};

// Register process exit handler to ensure summary always displays
let summaryDisplayed = false;
process.on('exit', () => {
  try {
    if (!summaryDisplayed) {
      console.log('\n[Process exiting - displaying summary synchronously]');
      // Can't use async here, so just display basic info
      console.table({ 'Test Package': { name: packageName, version: packageVersion } });
      if (testRailHelper.results.length) {
        console.table({
          passed: testRailHelper.results.filter(r => r.status_id === 1).length,
          failed: testRailHelper.results.filter(r => r.status_id === 5).length,
          skipped: testRailHelper.results.filter(r => r.status_id === 2).length
        });
      } else if (testRailHelper.summaryCounts
        && (testRailHelper.summaryCounts.passed || testRailHelper.summaryCounts.failed || testRailHelper.summaryCounts.skipped)) {
        console.table(testRailHelper.summaryCounts);
      }
      console.log(`\nTotal run time: ${formatDuration(Date.now() - suiteStartTime)}`);
    }
  } catch (e) {
    logger.error(`Error generating summary log message: ${e.message}`);
  }
});

const GET_FROM_ENV = config.get('GET_FROM_ENV');
const ACCOUNT_ACCESS_TOKEN_SSM_PATH = config.get('ssm_path.account_access_token_ssm_path');

async function getsubscriptiondata(boundSub) {
  const res = await acs.getSUBinfo({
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
        // capture token from the AWS SSM Parameters if 'GET_FROM_ENV' in default.js flag is set to false
        if (GET_FROM_ENV === 'false' || !GET_FROM_ENV) {
          try {
            const Parameters = await SSMUtils.getParameters([ACCOUNT_ACCESS_TOKEN_SSM_PATH]);
            config.apis.acs_identity.access_token = Parameters.find(ssm => ssm.Name === ACCOUNT_ACCESS_TOKEN_SSM_PATH).Value;
            const jwt = await TokenAPI.getToken(config.get('account_details.principal_id'));
            jwtToken = jwt.text;
            set(config, 'apis.jwt.access_token', jwtToken);
            importFresh("config");
          } catch (e) {
            logger.error('Failed to fetch JWT token from SSM/TokenAPI:', e);
            throw new Error(`JWT token setup failed: ${e.message}`);
          }
        }

        const jwtAccessToken = config.get('apis.jwt.access_token');
        if (!jwtAccessToken) {
          throw new Error('JWT access token is not configured. Set GET_FROM_ENV=false to fetch from SSM or provide apis.jwt.access_token in config.');
        }

        const decodedToken = jwtDecode(jwtAccessToken);

        // A run that was killed/crashed after C46733 deactivated the inbound subscription
        // leaves it INACTIVE, so the JWT has no FAX_INBOUND. It cannot be auto-restored here:
        // every available token (minted JWT and SSM tokens) gets 403 on /api/crud once the
        // subscription is INACTIVE. Stop with the manual recovery steps instead of the
        // opaque "reading 'subscription_id'" TypeError further down.
        const hasInbound = (decodedToken.subscriptions || []).some(s => s.type === 'FAX_INBOUND');
        if (!hasInbound) {
          const knownInboundId = config.has('account_details.known_inbound_subscription_id')
            && config.get('account_details.known_inbound_subscription_id');
          const msg = [
            `JWT for principal ${decodedToken.sub} has no FAX_INBOUND subscription.`,
            knownInboundId
              ? `The inbound subscription ${knownInboundId} is probably stranded INACTIVE by an interrupted C46733 run.`
              : 'The inbound subscription is probably stranded INACTIVE by an interrupted C46733 run.',
            knownInboundId ? ACS.manualRestoreInstructions(knownInboundId) : ''
          ].filter(Boolean).join('\n');
          logger.error(msg);
          console.error(addDelimiter(msg));
          throw new Error(`JWT is missing FAX_INBOUND subscription; restore the inbound subscription manually (see log above)`);
        }

        set(config, 'account_details.tenant_id', decodedToken.tenant_id);
        set(config, 'account_details.principal_id', decodedToken.sub);
        
        // eslint-disable-next-line prefer-destructuring
        if (decodedToken.subscriptions[0].type === 'FAX_OUTBOUND') {
          set(config, 'account_details.outbound_subscription_id', decodedToken.subscriptions[0].subscription_id);
          set(config, 'account_details.outbound_servicekey', decodedToken.subscriptions[0].servicekey);
        } else {
          set(config, 'account_details.outbound_subscription_id', decodedToken.subscriptions[1].subscription_id);
          set(config, 'account_details.outbound_servicekey', decodedToken.subscriptions[1].servicekey);
        }
        
        // eslint-disable-next-line prefer-destructuring
        if (decodedToken.subscriptions[0].type === 'FAX_INBOUND') {
          set(config, 'account_details.inbound_subscription_id', decodedToken.subscriptions[0].subscription_id);
          set(config, 'account_details.inbound_servicekey', decodedToken.subscriptions[0].servicekey);
        } else {
          set(config, 'account_details.inbound_subscription_id', decodedToken.subscriptions[1].subscription_id);
          set(config, 'account_details.inbound_servicekey', decodedToken.subscriptions[1].servicekey);
        }
        
        // Get account_id from subscriptions (accounts array may be empty in some JWT tokens)
        const accountId = decodedToken.accounts?.[0]?.account_id || 
                         decodedToken.subscriptions[0]?.account_id ||
                         decodedToken.subscriptions[1]?.account_id;
        
        if (!accountId) {
          throw new Error('JWT token is missing account_id in both accounts and subscriptions arrays');
        }
        
        set(config, 'account_details.account_id', accountId);
        set(config, 'account_details.email', decodedToken.user.email);

        const outboundSubscriptionInJwt = decodedToken.subscriptions.find(s => s.type === 'FAX_OUTBOUND');
        if (!outboundSubscriptionInJwt) throw new Error('Provided JWT token is missing FAX_OUTBOUND subscription');
        
        const inboundSubscriptionInJwt = decodedToken.subscriptions.find(s => s.type === 'FAX_INBOUND');
        if (!inboundSubscriptionInJwt) throw new Error('Provided JWT token is missing FAX_INBOUND subscription');

        // get the sub attributes
        response = await getsubscriptiondata(config.get('account_details.inbound_subscription_id'));
        console.log(`Inbound subscription attributes: ${JSON.stringify(response.body.attributes, null, 2)}`);
        
        // Handle missing attributes gracefully
        if (response.body.attributes.csid) {
          set(config, 'account_details.csid', response.body.attributes.csid);
        } else {
          console.log('Warning: Inbound subscription missing csid attribute');
        }
        
        if (response.body.attributes.fax_number) {
          set(config, 'account_details.did', response.body.attributes.fax_number);
        } else {
          console.log('Warning: Inbound subscription missing fax_number attribute');
          // Try to get from external_fax_numbers array if it exists
          if (response.body.attributes.external_fax_numbers && response.body.attributes.external_fax_numbers.length > 0) {
            set(config, 'account_details.did', response.body.attributes.external_fax_numbers[0]);
            console.log(`Using external_fax_numbers[0]: ${response.body.attributes.external_fax_numbers[0]}`);
          }
        }
        
        if (response.body.attributes.external_email_addresses && response.body.attributes.external_email_addresses.length > 0) {
          set(config, 'account_details.external_email_address1', response.body.attributes.external_email_addresses[0]);
          if (response.body.attributes.external_email_addresses.length > 1) {
            set(config, 'account_details.external_email_address2', response.body.attributes.external_email_addresses[1]);
          }
        } else {
          console.log('This account has no Inbound external email addresses');
        }

        response = await getsubscriptiondata(config.get('account_details.outbound_subscription_id'));
        set(config, 'account_details.tsid', response.body.attributes.tsid);
        
        if (response.body.attributes.caller_id === '') {
          set(config, 'account_details.caller_id', '19892038467');
        }
        
        if (response.body.attributes.external_email_addresses !== '') {
          set(config, 'account_details.external_email_address3', response.body.attributes.external_email_addresses[0]);
          set(config, 'account_details.external_email_address4', response.body.attributes.external_email_addresses[1]);
        } else {
          console.log('This account has no Outbound external email addresses');
        }

      // console.log('tenant is ' + config.get('account_details.tenant_id'))
      // console.log('principal is ' + config.get('account_details.principal_id'))
      // console.log('in sub is ' + config.get('account_details.inbound_subscription_id'))
      // console.log('in key is ' + config.get('account_details.inbound_servicekey'))
      // console.log('out sub is ' + config.get('account_details.outbound_subscription_id'))
      // console.log('out key is ' + config.get('account_details.outbound_servicekey'))
      // console.log('account is ' + config.get('account_details.account_id'))
      // console.log('email is ' + config.get('account_details.email'))
      // console.log('inbound csid is ' + config.get('account_details.csid'))
      // console.log('tsid is ' + config.get('account_details.tsid'))
      // console.log('caller_id is ' + config.get('account_details.caller_id'))
     
      if (testrailRunId || isTrue(createTestrailTestRun) || testrailTargetPlanId) {
        // check Testrail connectivity
        testrailAvailable = await TestRailHelper.available();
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
      console.log('\n=== AFTERALL HOOK TRIGGERED ===');
      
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
      } catch (hookError) {
        console.error('Error in afterAll hook before summary:', hookError);
        logger.error('Error in afterAll hook before summary', { error: hookError.message });
      }

      console.log('=== CALLING displayTestSummary() ===');
      // Display test summary
      await displayTestSummary();
      summaryDisplayed = true;
      console.log('=== AFTERALL HOOK COMPLETE ===\n');
    }
  ]
};
