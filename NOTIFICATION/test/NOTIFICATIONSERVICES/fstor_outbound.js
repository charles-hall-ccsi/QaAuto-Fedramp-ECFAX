/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */
const { config, assert, addContext } = require('../../helpers/common_libs')
const { pollOpenSearchLogs } = require('../../helpers/utils')
const FSTOR = require('../../helpers/apis/FSTOR')

const fstor = new FSTOR()
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')

/**
 * set request payloads for API requests into constant variables
* */
const outboundMessage= require('../../helpers/datasources/fstor_api_outbound.json')

/**
 * Description  : FSTOR Outbound fax trigger > Validate Notifications
 * JIRA Tickets : FREAPI-39, FREAPI-166
 * Testrail IDs : C46149, C47498, C47500, C50511
* */
describe ('FSTOR Outbound fax trigger > Validate Notifications  @regression @smoke @prod', () => {
    let correlationIdOut; let repositoryIdOut
    let accountId; let outboundSubscriptionId

    before(async () => {
      accountId = config.get('account_details.account_id')
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id')

      /* Send Fax from FSTOR */
      console.log("***** Send Fax from FSTOR *****")
      outboundMessage.owners[0].element_value = config.get('account_details.outbound_servicekey')
      const result = await fstor.postSentFaxes({ reqPayload: outboundMessage })
      repositoryIdOut = result.body.repository_id
      correlationIdOut = result.headers['x-correlation-id']
      console.log(`repositoryIdOut: ${repositoryIdOut}`)
      console.log(`correlationIdOut: ${correlationIdOut}`)
    })

    
    it('C46149: FSTOR outbound fax event > Validate All Notification workers are logging messages ', async function () {
      addContext(this, `repository id: ${repositoryIdOut} \n`)
      addContext(this, `correlation id: ${correlationIdOut} \n\n`)

      let searchPhrase; let payload; let result
      /* POLLER */
      searchPhrase = `Summary of notification configuration for subscriptionId: ${outboundSubscriptionId}`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      );
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Summary of notification configuration for subscriptionId: ${outboundSubscriptionId}`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`) 

      searchPhrase = `Sending Outbound fax notifications for accountId: ${accountId}, subscriptionId: ${outboundSubscriptionId}, repositoryId: ${repositoryIdOut}`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      );
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Sending Inbound fax notifications`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`) 
      
      /* WEBHOOK */
      searchPhrase = `Client Webhook response`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      );
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Processing event message`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`) 

      /* EMAIL */
      searchPhrase = `Processing SQS message from: ecfax-email-notify`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-email")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      );
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Processing SQS message`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message}`) 
    })

    it('C47498: FSTOR OUTBOUND > Validate SUCCESS when all WEBHOOK Notification are send ', async function () {
      addContext(this, `repository id: ${repositoryIdOut} \n`)
      addContext(this, `correlation id: ${correlationIdOut} \n\n`)

      let searchPhrase; let payload; let result

      searchPhrase = `Sending notification to webhook`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        60000,
        5000
      );
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Webhook successfully called`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`) 

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        60000,
        5000
      );
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Processed SQS message`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`)

      searchPhrase = `Client Webhook response`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Updated notification status in data base`)
      addContext(this, result.body.rawResponse.hits.hits[0]._source.message)
      // Accept both 200 OK and 201 CREATED as valid successful webhook responses
      const webhookRespMessage = result.body.rawResponse.hits.hits[0]._source.message;
      const hasValidStatus = webhookRespMessage.includes('CREATED') || webhookRespMessage.includes('OK');
      assert(hasValidStatus, `Expected webhook response to contain 'CREATED' or 'OK', but got: ${webhookRespMessage}`);
    })

    it('C47500: FSTOR OUTBOUND > Validate SUCCESS when EMAIL Notification is send ', async function () {
      addContext(this, `repository id: ${repositoryIdOut} \n`)
      addContext(this, `correlation id: ${correlationIdOut} \n\n`)

      let searchPhrase; let payload; let result

      searchPhrase = `Sending email message with repository_id:`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-email")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        60000,
        5000
      );
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Sending email message with repository_id`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`)

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-email")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        60000,
        5000
      );
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Processed SQS message`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.message,      `Status: SUCCESS`,     `status: SUCCESS not present`)
    })

    it('C50511: FSTOR OUTBOUND > Validate Same Corrleation_id is passed to all workers', async function () {
      addContext(this, `repository id: ${repositoryIdOut} \n`)
      addContext(this, `correlation id: ${correlationIdOut}`)

      /**
       * Self-contained: query each worker's logs directly for this repository_id
       * and confirm the correlation_id matches, instead of relying on variables
       * populated by prior tests (which may not run when this test runs in isolation).
       */
      const getWorkerCorrelationId = async (program) => {
        const payload = opensearchFilter.returnLogswithRepoidandProgram(repositoryIdOut, program)
        const result = await pollOpenSearchLogs(
          () => opensearch.getMessagesDashboard({queryBody: payload}),
          300000,
          10000
        )
        assert.isAbove(result.body.rawResponse.hits.total, 0, `No logs found for program: ${program}`)
        return result.body.rawResponse.hits.hits[0]._source.correlation_id
      }

      const pollerCorrelationId = await getWorkerCorrelationId('notify-poller')
      const webhookCorrelationId = await getWorkerCorrelationId('notify-worker-webhook')
      const emailCorrelationId = await getWorkerCorrelationId('notify-worker-email')

      addContext(this, `poller correlation_id: ${pollerCorrelationId} \n`)
      addContext(this, `webhook correlation_id: ${webhookCorrelationId} \n`)
      addContext(this, `email correlation_id: ${emailCorrelationId} \n`)

      assert.equal(pollerCorrelationId, correlationIdOut, `Same Corrleation_id is not passed to Poller`)
      assert.equal(webhookCorrelationId, correlationIdOut, `Same Corrleation_id is not passed to Webhook`)
      assert.equal(emailCorrelationId, correlationIdOut, `Same Corrleation_id is not passed to Email`)
    })
})