const getIBUsageSummaryResponseSchema = require('../../helpers/validation_schema/inboundusagesummary');
const getOUTUsageSummaryResponseSchema = require('../../helpers/validation_schema/outboundusagesummary');
const getUsageSummarybyIdResponseSchema = require('../../helpers/validation_schema/usagesummary_usageId');
const { addContext, expect, faker, config, jwtDecode, lodash: { random } } = require('../../helpers/common_libs');
const { obfuscateSensitiveData, waitUntil } = require('../../helpers/utils');
const USAGE = require('../../helpers/apis/USAGE')
const TokenAPI = require('../../helpers/apis/tokenAPI');


const usage = new USAGE()
const IRIS = require('../../helpers/apis/IRIS');

const iris = new IRIS()

const faxMetadata = require('../../helpers/datasources/iris_outbound.json')

const sendFile = [
  {
    name: 'file',
    path: `${process.cwd()}/helpers/datasources/Sendfile_PDF_001Pages.pdf`
  }
]

let outboundServiceKey
let inboundServiceKey
let tsidNew
let jobId
let correlationIdOut
let repositoryIdOut
let messageIdOut
let faxNumber
let outboundSubscriptionId
const endpoint = '/usage/summary'

async function sendFax() {

  /* Send Fax from IRIS */
  console.log("***** Send Fax from IRIS API *****")
  faxMetadata.job_data.originator.subscription_id = outboundSubscriptionId
  faxMetadata.job_data.originator.tsid = tsidNew
  faxMetadata.job_data.originator.caller_id = faxNumber
  faxMetadata.job_data.fax_recipient.fax_number = faxNumber
  faxMetadata.job_data.fax_recipient.cover_page.subject = "Testing QAAuto Notification"
  faxMetadata.job_data.fax_recipient.cover_page.message = "Notification e2e flow"
  faxMetadata.job_data.fax_documents = ["Sendfile_PDF_001Pages.pdf"]

  const result = await iris.postFax({ reqPayload: faxMetadata, attachFiles: sendFile })
  jobId = result.body.job_id
  console.log(`jobId1: ${jobId}`)

  /* Poll until IRIS send-fs event is complete and successful */
  console.log("***** Polling for IRIS send-fs completion (max 8 minutes)... *****")
  const result2 = await waitUntil(
    async () => {
      const jobResult = await iris.getJob({ jobId })
      
      // Check workflow_events for send-fs activity completing
      const sendFsComplete = jobResult.body.workflow_events?.find(
        e => e.activity === 'send-fs' && e.activity_state === 'COMPLETE'
      )
      
      if (sendFsComplete) {
        console.log(`Job ${jobId} send-fs completed successfully`)
        return jobResult
      }
      
      const latest = jobResult.body.status?.workflow_state || 'unknown'
      throw new Error(`Job ${jobId} not yet complete (workflow_state: ${latest})`)
    },
    480000, // max wait 8 minutes
    20000   // check every 20 seconds
  )
  /* Obtain outbound repository_id and correlation_id from Inbound logs */
  repositoryIdOut = result2.body.metadata?.send_fstor?.repository_id
  messageIdOut = result2.body.metadata?.disposition?.fax_summary?.message_id
    || result2.body.metadata?.send_fstor?.message_id
    || result2.body.metadata?.message_id
  correlationIdOut = result2.body.metadata?.correlation_id
  console.log(`outbound repository_id: ${repositoryIdOut}`)
  console.log(`outbound message_id: ${messageIdOut}`)
  console.log(`outbound correlation_id: ${correlationIdOut}`)
  console.log('Job metadata keys:', JSON.stringify(Object.keys(result2.body.metadata || {})))

}

describe('Retrieve usage summary and details ', () => {

  describe(`Get Usage Summary `, () => {

    before('set latest data from config file', async () => {
      outboundServiceKey = config.get('account_details.outbound_servicekey');
      inboundServiceKey = config.get('account_details.inbound_servicekey');
      faxNumber = config.get('account_details.did')
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
      /* Update Outbound TSID for tracing fax */
      tsidNew = `testO${random(10000, 99999)}`

    })
    describe('Validate SUCCESS message', () => {

      it('C113911: Verify successful retrieval of usage summary logs with valid outbound service @smoke @regression @prod', async function () {

        // GIVEN
        this.test.testRailIds = ['113911'];
        const correlationId = faker.random.uuid();

        // WHEN        
        const response = await usage.getUsageSummary({
          servicekey: outboundServiceKey,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `/usage/summary response`, value: obfuscateSensitiveData(response) });
        addContext(this, `/usage/summary response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getOUTUsageSummaryResponseSchema);

      })

      it('C113912: Verify successful retrieval of usage summary logs with date range for outbound. @smoke @regression @prod', async function () {

        // GIVEN
        this.test.testRailIds = ['113912'];
        const correlationId = faker.random.uuid();
        const fromDate = new Date();
        fromDate.setDate(fromDate.getDate() - 30);
        const toDate = new Date();
        toDate.setDate(toDate.getDate());        

        // WHEN        
        const response = await usage.getUsageSummary({
          servicekey: outboundServiceKey,
          fromDatetime: fromDate,
          toDatetime: toDate,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `/usage/summary response`, value: obfuscateSensitiveData(response) });
        addContext(this, `/usage/summary response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body.fax_summary).to.be.an('array');
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getOUTUsageSummaryResponseSchema);

        // Validate that no record is before start date or after end date
        // Add 60s buffer to toDate to account for server time differences
        const toDateWithBuffer = new Date(toDate.getTime() + 60000);
        response.body.fax_summary.forEach(log => {
          const logDate = new Date(log.usage_ts);
          expect(logDate).to.be.at.least(new Date(fromDate));
          expect(logDate).to.be.at.most(toDateWithBuffer);
        });

      })

      it('C113913: Verify successful retrieval of usage summary logs with valid inbound service @smoke @regression @prod', async function () {

        // GIVEN
        this.test.testRailIds = ['113913'];
        const correlationId = faker.random.uuid();

        // WHEN        
        const response = await usage.getUsageSummary({
          servicekey: inboundServiceKey,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `/usage/summary response`, value: obfuscateSensitiveData(response) });
        addContext(this, `/usage/summary response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getIBUsageSummaryResponseSchema);

      })

      it('C113914: Verify successful retrieval of usage summary logs with date range for outbound. @smoke @regression @prod', async function () {

        // GIVEN
        this.test.testRailIds = ['113914'];
        const correlationId = faker.random.uuid();
        const fromDate = new Date();
        fromDate.setDate(fromDate.getDate() - 30);
        const toDate = new Date();
        toDate.setDate(toDate.getDate());
        // WHEN        
        const response = await usage.getUsageSummary({
          servicekey: inboundServiceKey,
          fromDatetime: fromDate,
          toDatetime: toDate,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `/usage/summary response`, value: obfuscateSensitiveData(response) });
        addContext(this, `/usage/summary response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body.fax_summary).to.be.an('array');
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getIBUsageSummaryResponseSchema);

        // Validate that no record is before start date or after end date
        // Add 60s buffer to toDate to account for server time differences
        const toDateWithBuffer = new Date(toDate.getTime() + 60000);
        response.body.fax_summary.forEach(log => {
          const logDate = new Date(log.usage_ts);
          expect(logDate).to.be.at.least(new Date(fromDate));
          expect(logDate).to.be.at.most(toDateWithBuffer);
        });

      })

      it('C114084: Verify paging is working when retrieve usage summary ( Page = 1, Size = 10 ). @smoke @regression @prod', async function () {

        // GIVEN
        this.test.testRailIds = ['114084'];
        const SIZE = 10;
        const PAGE = 1;
        const correlationId = faker.random.uuid();
        const fromDate = new Date();
        fromDate.setDate(fromDate.getDate() - 10);
        const toDate = new Date();
        toDate.setDate(toDate.getDate());

        // WHEN        
        const response = await usage.getUsageSummary({
          servicekey: inboundServiceKey,
          fromDatetime: fromDate,
          toDatetime: toDate,
          page: PAGE,
          size: SIZE,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `/usage/summary response`, value: obfuscateSensitiveData(response) });
        addContext(this, `/usage/summary response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);

        // Validate pagination metadata is always present
        expect(response.body).to.have.property('total_records');
        expect(response.body).to.have.property('current_page');
        expect(response.body).to.have.property('total_pages');

        // When the requested page has data, validate the fax_summary array, schema, and page number
        if (response.body.total_records > 0 && response.body.total_pages > PAGE) {
          expect(response.body.fax_summary).to.be.an('array');
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getIBUsageSummaryResponseSchema);
          expect(response.body.current_page, 'Response.body current page not match').to.equal(PAGE);
        }

      })

      it('C113919: Verify successful retrieval of t Usage Details by passing valid Usage ID @smoke @regression @prod ', async function () {

        // GIVEN        
        this.test.testRailIds = ['113919'];
        await sendFax();
        const correlationId = faker.random.uuid();

        // WHEN - poll for usage data to appear (may take time after fax completes)
        const response = await waitUntil(
          async () => {
            const res = await usage.getUsageSummaryByUsageId({
              usageId: repositoryIdOut,
              additionalHeaders: { 'X-Correlation-Id': correlationId },
              allowErrors: true
            });
            if (res.status === 200) return res;
            throw new Error(`Usage data not yet available for ${repositoryIdOut} (status: ${res.status})`);
          },
          180000, // max wait 3 minutes
          10000   // check every 10 seconds
        );
        console.log('Check Usage')

        // Grab message_id from usage response if sendFax didn't find it
        if (!messageIdOut && response.body?.messageId) {
          messageIdOut = response.body.messageId;
          console.log(`Got messageIdOut from usage response: ${messageIdOut}`);
        }
        // THEN
        addContext(this, { title: `${endpoint}/usage_id response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint}/usage_id response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body.serviceKey).to.equal(outboundServiceKey);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getUsageSummarybyIdResponseSchema);

      })

      it('C113998: Verify successful retrieval of fax attempt logs with valid usage_id @smoke @regression @prod', async function () {

        // GIVEN        
        this.test.testRailIds = ['113998'];
        const correlationId = faker.random.uuid();

        // WHEN - poll for attempt logs to appear
        const response = await waitUntil(
          async () => {
            const res = await usage.getUsageAttemptsLogs({
              usageId: repositoryIdOut,
              additionalHeaders: { 'X-Correlation-Id': correlationId },
              allowErrors: true
            });
            if (res.status === 200 && Array.isArray(res.body) && res.body.length >= 1) return res;
            throw new Error(`Attempt logs not yet available for ${repositoryIdOut}`);
          },
          60000, // max wait 60 seconds
          5000   // check every 5 seconds
        );

        // THEN
        addContext(this, { title: `${endpoint}/usage_id response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint}/usage_id response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body, 'Response status code is incorrect').to.be.an('array').to.have.lengthOf.at.least(1);

      })

      it('C113999: Verify successful retrieval of Usage Details by passing valid Message ID @smoke @regression @prod ', async function () {

        // GIVEN        
        this.test.testRailIds = ['113999'];
        const correlationId = faker.random.uuid();

        // WHEN - poll for usage data by message ID to appear
        const response = await waitUntil(
          async () => {
            const res = await usage.getUsageSummaryByMessageId({
              messageId: messageIdOut,
              additionalHeaders: { 'X-Correlation-Id': correlationId },
              allowErrors: true
            });
            if (res.status === 200) return res;
            throw new Error(`Usage data not yet available for message ${messageIdOut} (status: ${res.status})`);
          },
          60000, // max wait 60 seconds
          5000   // check every 5 seconds
        );

        // THEN
        addContext(this, { title: `${endpoint}/usage_id response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint}/usage_id response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body.serviceKey).to.equal(outboundServiceKey);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getUsageSummarybyIdResponseSchema);

      })

      it('C116675: Verify sorting is working for usage summary @smoke @regression @prod', async function () {

        // GIVEN
        this.test.testRailIds = ['116675'];
        const correlationId = faker.random.uuid();

        // WHEN        
        const response = await usage.getUsageSummary({
          servicekey: outboundServiceKey,
          field: 'FROM_NUMBER',
          order: 'DESC',
          page: 0,
          size: 20,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `/usage/summary response`, value: obfuscateSensitiveData(response) });
        addContext(this, `/usage/summary response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getOUTUsageSummaryResponseSchema);

      })

      it('C116676: Verify successful retrieval of usage summary logs with valid inbound service @smoke @regression @prod', async function () {

        // GIVEN
        this.test.testRailIds = ['116676'];
        const correlationId = faker.random.uuid();

        // WHEN        
        const response = await usage.getUsageSummary({
          servicekey: inboundServiceKey,
          field: 'PAGES',
          order: 'DESC',
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `/usage/summary response`, value: obfuscateSensitiveData(response) });
        addContext(this, `/usage/summary response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getIBUsageSummaryResponseSchema);

      })

    });

    describe('Validate ERROR message', () => {

      it('C114057: Verify error handling with invalid servicekey. (@smoke, @regression , @prod)', async function () {
        this.test.testRailIds = ['114057'];

        // GIVEN
        const invalidServicekey = faker.random.alphaNumeric(6);
        const correlationId = faker.random.uuid();


        // WHEN
        const response = await usage.getUsageSummary({
          servicekey: invalidServicekey,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');

      });

      // CROSS TENANT check

      it('C114005: Verify error > can not access Usage Summary of other Tenant and its accounts. @smoke, @regression ', async function () {

        // GIVEN        
        this.test.testRailIds = ['114005'];
        // Principal under test is the subject of the JWT this test sends
        const jwtPrincipalId = jwtDecode(config.get('apis.jwt.access_token')).sub;
        const isPlatformAdmin = await TokenAPI.principalHasRole(jwtPrincipalId, TokenAPI.PLATFORM_ADMIN_ROLE_ID);
        if (isPlatformAdmin === null) {
          console.warn('C114005: could not verify principal roles, running test normally');
        } else if (isPlatformAdmin) {
          const note = 'Skipped: principal has platform_admin role, which can view cross-tenant usage';
          addContext(this, note);
          console.log(note);
          this.skip();
        }
        // const otherTenantPrincipalId = config.get('account_details_other_tenant.principal_id')        
        // const { text: userJwtToken } = await TokenAPI.getToken(otherTenantPrincipalId);       
        const userJwtToken = config.get('apis.jwt.access_token')  
        console.log("outboundServiceKey",config.get('account_details_other_tenant.outbound_servicekey'))

        // WHEN      
        const response = await usage.getUsageSummary({
          servicekey: config.get('account_details_other_tenant.outbound_servicekey'),
          authorized: false,
          allowErrors: true,
          additionalHeaders: { authorization: `Bearer ${userJwtToken}` }
        });

        // THEN
        addContext(this, { title: `${endpoint}/usage_id response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint}/usage_id response time in ms: ${response.time}`);
        this.test.response = response;
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(403);

      })

      it('C113923: Verify error handling with invalid or not existing usage_id. (random UUID) (@smoke, @regression , @prod )', async function () {
        this.test.testRailIds = ['113923'];

        // GIVEN
        const notExistingAccountId = faker.random.uuid();
        const correlationId = faker.random.uuid();


        // WHEN
        const response = await usage.getUsageSummaryByUsageId({
          usageId: notExistingAccountId,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(404);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');

      });

      it('C114000: Verify error handling with invalid or not existing message_id. (random UUID) (@smoke, @regression , @prod )', async function () {
        this.test.testRailIds = ['114000'];

        // GIVEN
        const notExistingAccountId = faker.random.uuid();
        const correlationId = faker.random.uuid();


        // WHEN
        const response = await usage.getUsageSummaryByMessageId({
          messageId: notExistingAccountId,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(404);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');

      });

    });

  })
})