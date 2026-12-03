const { writeFile, mkdir } = require('fs').promises;

const { config, importFresh, jwtDecode, lodash: { set } } = require('../helpers/common_libs');
const { isTrue, getFullTestTitle } = require('../helpers/utils');
const logger = require('../helpers/logger');
const TestRailHelper = require('../helpers/testrail');
const { name: packageName, version: packageVersion } = require('../package.json');
const { HttpAgentManager } = require('../helpers/http');
const { 
  ErrorHandler, 
  ConfigurationError,
  AuthenticationError 
} = require('../helpers/errors');
const ErrorMetrics = require('../helpers/metrics');

const SSMUtils = require('../helpers/aws/ssm')
const TokenAPI = require('../helpers/apis/tokenAPI');
const ACS = require('../helpers/apis/ACS')
const USAGE = require('../helpers/apis/USAGE')

const usage = new USAGE()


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


const GET_FROM_ENV = config.get('GET_FROM_ENV');
const ACCOUNT_ACCESS_TOKEN_SSM_PATH = config.get('ssm_path.account_access_token_ssm_path');

/**
 * Validate that a decoded JWT carries both FAX_OUTBOUND and FAX_INBOUND subscriptions
 * and return them. Fails with an actionable message instead of a TypeError when the
 * token is the wrong kind (e.g. a service token with no subscriptions).
 */
function requireFaxSubscriptions (decodedToken, envVarName) {
  const subscriptions = Array.isArray(decodedToken.subscriptions) ? decodedToken.subscriptions : [];
  const outbound = subscriptions.find(s => s.type === 'FAX_OUTBOUND');
  const inbound = subscriptions.find(s => s.type === 'FAX_INBOUND');
  const missing = [!outbound && 'FAX_OUTBOUND', !inbound && 'FAX_INBOUND'].filter(Boolean);

  if (missing.length) {
    const found = subscriptions.map(s => s.type).join(', ') || 'none';
    throw new ConfigurationError(
      `${envVarName} token is missing ${missing.join(' and ')} subscription(s) (subscriptions found: ${found}). ` +
      `Use a QA Automation user token for ${envVarName}, or unset GET_FROM_ENV so tokens are minted from SSM.`
    );
  }
  return { outbound, inbound };
}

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
        testRailHelper.addResult(this.currentTest,runVersion);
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
      // Initialize metrics
      ErrorMetrics.getInstance();
      logger.info('Error metrics initialized');
      
      // capture token from the AWS SSM Parameters if 'GET_FROM_ENV' in default.js flag is set to false
      if (GET_FROM_ENV === 'false' || !GET_FROM_ENV) {
        try {
          const Parameters = await ErrorHandler.handleAwsOperation(
            async () => SSMUtils.getParameters([ACCOUNT_ACCESS_TOKEN_SSM_PATH]),
            'ssm',
            { operation: 'getParameters', path: ACCOUNT_ACCESS_TOKEN_SSM_PATH }
          );
          
          config.apis.acs_identity.access_token = Parameters.find(
            ssm => ssm.Name === ACCOUNT_ACCESS_TOKEN_SSM_PATH
          ).Value;
          
          const jwt = await TokenAPI.getToken(config.get('account_details.principal_id'));
          const jwt2 = await TokenAPI.getToken(config.get('account_details_other_tenant.principal_id'));
          
          jwtToken = jwt.text
          jwtToken2 = jwt2.text
          
          set(config, 'apis.jwt.access_token', jwtToken); 
          
          if (config.get('account_details_other_tenant.principal_id') !== '') {
            set(config, 'apis.jwt.access_token2', jwtToken2);  
          }
          
          importFresh("config");
        } catch (e) {
          logger.error('Failed to retrieve tokens from SSM', {
            error: e.message,
            code: e.code
          });
          throw new AuthenticationError(
            'Failed to retrieve authentication tokens from AWS SSM',
            e,
            { path: ACCOUNT_ACCESS_TOKEN_SSM_PATH }
          );
        }
      }

      try {
        const getUsageRes = await usage.getUsageInfo({statusEndpoint: "STATUS_INFO"})
        runVersion = `USAGE: ${getUsageRes.body.build.version}`;
        logger.info(`Test run version: ${runVersion}`);
      } catch (e) {
        logger.error('Failed to get usage info', { error: e.message });
        throw new ConfigurationError('Failed to retrieve usage service information', e);
      }

      try {
        // Tenant A
        const decodedToken = jwtDecode(config.get('apis.jwt.access_token'));

        const { outbound: outboundSub, inbound: inboundSub } = requireFaxSubscriptions(decodedToken, 'JWT');

        set(config, 'account_details.tenant_id', decodedToken.tenant_id);
        set(config, 'account_details.principal_id', decodedToken.sub);

        set(config, 'account_details.outbound_subscription_id', outboundSub.subscription_id);
        set(config, 'account_details.outbound_servicekey', outboundSub.servicekey);
        set(config, 'account_details.inbound_subscription_id', inboundSub.subscription_id);
        set(config, 'account_details.inbound_servicekey', inboundSub.servicekey);

        set(config, 'account_details.account_id', decodedToken.accounts[0].account_id);
        set(config, 'account_details.email', decodedToken.user.email);

        // get the sub attributes
        response = await getsubscriptiondata(config.get('account_details.inbound_subscription_id'))
        set(config, 'account_details.csid', response.body.attributes.csid);
        set(config, 'account_details.did', response.body.attributes.fax_number);
        
        response = await getsubscriptiondata(config.get('account_details.outbound_subscription_id'))
        set(config, 'account_details.tsid', response.body.attributes.tsid);
        
        if (response.body.attributes.caller_id === '') {
          set(config, 'account_details.caller_id', '14809071910')
        } else {
          set(config, 'account_details.caller_id', response.body.attributes.caller_id)
        }

        // Tenant B
        if (config.get('apis.jwt.access_token2') !== '') {
          const decodedToken2 = jwtDecode(config.get('apis.jwt.access_token2'));
          
          const { outbound: outboundSub2, inbound: inboundSub2 } = requireFaxSubscriptions(decodedToken2, 'JWT2');

          set(config, 'account_details_other_tenant.tenant_id', decodedToken2.tenant_id);
          set(config, 'account_details_other_tenant.principal_id', decodedToken2.sub);

          set(config, 'account_details_other_tenant.outbound_subscription_id', outboundSub2.subscription_id);
          set(config, 'account_details_other_tenant.outbound_servicekey', outboundSub2.servicekey);
          set(config, 'account_details_other_tenant.inbound_subscription_id', inboundSub2.subscription_id);
          set(config, 'account_details_other_tenant.inbound_servicekey', inboundSub2.servicekey);

          set(config, 'account_details_other_tenant.account_id', decodedToken2.accounts?.[0]?.account_id || decodedToken2.account_id);
          set(config, 'account_details_other_tenant.email', decodedToken2.user?.email || decodedToken2.email);
          
          // get the sub attributes
          response2 = await getsubscriptiondata2(config.get('account_details_other_tenant.inbound_subscription_id'))
          set(config, 'account_details_other_tenant.csid', response2.body.attributes.csid);
          set(config, 'account_details_other_tenant.did', response2.body.attributes.fax_number);
          
          response2 = await getsubscriptiondata2(config.get('account_details_other_tenant.outbound_subscription_id'))
          set(config, 'account_details_other_tenant.tsid', response2.body.attributes.tsid);
          set(config, 'account_details_other_tenant.tsidnospace', response2.body.attributes.tsid.replace(/\s/g, ''));
          
          if (response2.body.attributes.caller_id === '') {
            set(config, 'account_details_other_tenant.caller_id', '14809071910')
          } else {
            set(config, 'account_details_other_tenant.caller_id', response2.body.attributes.caller_id)
          }
        }
      } catch (e) {
        logger.error('Failed to configure account details', {
          error: e.message,
          code: e.code
        });
        throw new ConfigurationError('Failed to configure account details from JWT', e);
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
      // Mark test execution as complete
      const metrics = ErrorMetrics.getInstance();
      metrics.completeExecution();

      // Snapshot result counts before uploadResults() clears the results array,
      // so the summary table can still be printed after a successful upload.
      const resultSummary = {
        total: testRailHelper.results.length,
        passed: testRailHelper.results.filter(r => r.status_id === 1).length,
        failed: testRailHelper.results.filter(r => r.status_id === 5).length,
        skipped: testRailHelper.results.filter(r => r.status_id === 2).length
      };
     
      // Plan-based flow: TESTRAIL=<planId> set in .env.
      // Verify the plan exists, find the matching run, scope it, then upload.
      if (testrailAvailable && testrailTargetPlanId) {
        await ErrorHandler.safeExecute(
          async () => {
            const resolved = await testRailHelper.resolveRunFromPlan();
            if (resolved) {
              // Restrict the run to the cases for this suite profile (smoke/regression/prod)
              await testRailHelper.scopeRunToProfile();
              await testRailHelper.uploadResults();
            }
          },
          logger,
          'Failed to upload results to TestRail plan run'
        );
      } else {
        // Legacy flow: explicit run_id or create-testrun via plan/suite.
        // create Testrail test run:
        if (testrailAvailable && isTrue(createTestrailTestRun)) {
          await ErrorHandler.safeExecute(
            () => testRailHelper.createTestRun(),
            logger,
            'Failed to create TestRail test run'
          );
        }

        // upload results to the TestRail
        if (testrailAvailable && (testrailRunId || isTrue(createTestrailTestRun))) {
          await ErrorHandler.safeExecute(
            () => testRailHelper.uploadResults(),
            logger,
            'Failed to upload results to TestRail'
          );
        }
      }

      // write results to file
      if (testRailHelper.results.length) {
        await ErrorHandler.handleFileOperation(
          async () => {
            try {
              await mkdir('reports');
            } catch (e) {
              if (e.code !== 'EEXIST') throw e;
            }
            await writeFile('reports/testrail.json', JSON.stringify(testRailHelper.results, null, 2));
          },
          'writeTestRailResults',
          { path: 'reports/testrail.json' }
        );
      }

      // print test summary
      await ErrorHandler.safeExecute(
        async () => {
          // Implement endpoint details for logging, thats been used in the framework.
          const getStatusResponse = await usage.getUsageInfo({statusEndpoint: "STATUS_INFO"})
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

          if (resultSummary.total) {
            console.table({
              passed: resultSummary.passed,
              failed: resultSummary.failed,
              skipped: resultSummary.skipped
            });

            // Print total run time
            const durationMs = metrics.metrics.testExecution.duration
              || (Date.now() - metrics.metrics.testExecution.startTime);
            const totalSeconds = (durationMs / 1000).toFixed(1);
            const minutes = Math.floor(durationMs / 60000);
            const seconds = ((durationMs % 60000) / 1000).toFixed(1);
            console.log(`Total run time: ${minutes}m ${seconds}s (${totalSeconds}s)`);
          }
        },
        logger,
        'Failed to generate test summary'
      );

      // Export and print error metrics
      await ErrorHandler.safeExecute(
        async () => {
          try {
            await mkdir('reports');
          } catch (e) {
            if (e.code !== 'EEXIST') throw e;
          }
          
          // Export metrics to file
          await metrics.exportToFile('reports/metrics.json');
          
          // Print metrics summary to console
          metrics.printSummary();
        },
        logger,
        'Failed to export error metrics'
      );

      // Cleanup HTTP connections and resources
      await ErrorHandler.safeExecute(
        () => {
          logger.info('Cleaning up HTTP agent connections...');
          HttpAgentManager.destroyInstance();
          logger.info('HTTP agent cleanup completed');
        },
        logger,
        'Failed to cleanup HTTP agent'
      );

      // Cleanup metrics instance
      await ErrorHandler.safeExecute(
        () => {
          logger.info('Cleaning up metrics instance...');
          ErrorMetrics.destroyInstance();
          logger.info('Metrics cleanup completed');
        },
        logger,
        'Failed to cleanup metrics'
      );

      // Force garbage collection if available (run with --expose-gc flag)
      if (global.gc) {
        logger.info('Running garbage collection...');
        global.gc();
      }
    }
  ]
};
