/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */
const delay = require('delay')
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
const inboundMessage = require('../../helpers/datasources/fstor_api_inbound.json')

/**
 * Description  : FSTOR Inbound fax trigger > Validate Notifications
 * JIRA Tickets : FREAPI-39, FREAPI-291, FREAPI-248, FREAPI-166
 * Testrail IDs : C46148, C47495, C47497, C50512
* */

describe ('FSTOR Inbound fax trigger > Validate Notifications  @regression @smoke @prod', () => {
    let correlationIdIn; let repositoryIdIn;
    let accountId; let inboundSubscriptionId

    before(async () => {
      accountId = config.get('account_details.account_id')
      inboundSubscriptionId = config.get('account_details.inbound_subscription_id')
      /* Read these at runtime (inside before) - globalHooks populates account_details
         from the decoded JWT / ACS lookup only after module load, so reading did at the
         module-level const scope yields the empty default. */
      const did = config.get('account_details.did')
      const inboundServicekey = config.get('account_details.inbound_servicekey')

      /* If they are empty, FSTOR will reject the post with a Bad Request. Fail fast
         with a clear message instead of an opaque 400. */
      assert.isNotEmpty(String(inboundServicekey || ''), 'account_details.inbound_servicekey is empty - check JWT/env is set for this environment')
      assert.isNotEmpty(String(did || ''), 'account_details.did is empty - check JWT/env is set for this environment')

      /* Send Fax from FSTOR */
      console.log("***** Send Fax from FSTOR *****")
      inboundMessage.owners[0].element_value = inboundServicekey
      inboundMessage.owners[2].element_value = did
      const result = await fstor.postReceivedFaxes({ reqPayload: inboundMessage })
      repositoryIdIn = result.body.repository_id
      correlationIdIn = result.headers['x-correlation-id']
      console.log(`repositoryIdIn: ${repositoryIdIn}`)
      console.log(`correlationIdIn: ${correlationIdIn}`)

      await delay(60000)
    })
    
    it('C46148: FSTOR inbound fax event > Validate All Notification workers are logging messages  ', async function () {
      addContext(this, `repository id: ${repositoryIdIn} \n`)
      addContext(this, `correlation id: ${correlationIdIn} \n\n`)
      let searchPhraseIn; let payloadIn; let resultIn
      /* POLLER */
      searchPhraseIn = `Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`
      payloadIn = opensearchFilter.returnLogs(repositoryIdIn, searchPhraseIn, "notify-poller")
      resultIn = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payloadIn}),
        300000,
        10000
      )
      assert.isAbove(resultIn.body.rawResponse.hits.total, 0, `Log not found for : Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`)
      addContext(this, `${resultIn.body.rawResponse.hits.hits[0]._source.message} \n\n`) 

      searchPhraseIn = `Sending Inbound fax notifications for accountId: ${accountId}, subscriptionId: ${inboundSubscriptionId}, repositoryId: ${repositoryIdIn}`
      payloadIn = opensearchFilter.returnLogs(repositoryIdIn, searchPhraseIn, "notify-poller")
      resultIn = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payloadIn}),
        300000,
        10000
      )
      assert.isAbove(resultIn.body.rawResponse.hits.total, 0, `Log not found for : Sending Inbound fax notifications`)
      addContext(this, `${resultIn.body.rawResponse.hits.hits[0]._source.message} \n\n`)
      
      /* WEBHOOK */
      searchPhraseIn = `Processing SQS message from: ecfax-webhook-notify`
      payloadIn = opensearchFilter.returnLogs(repositoryIdIn, searchPhraseIn, "notify-worker-webhook")
      resultIn = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payloadIn}),
        300000,
        10000
      )
      assert.isAbove(resultIn.body.rawResponse.hits.total, 0, `Log not found for : Processing event message in notify-worker-webhook`)
      addContext(this, `${resultIn.body.rawResponse.hits.hits[0]._source.message} \n\n`)

      /* EMAIL */
      searchPhraseIn = `Processing SQS message from: ecfax-email-notify`
      payloadIn = opensearchFilter.returnLogs(repositoryIdIn, searchPhraseIn, "notify-worker-email")
      resultIn = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payloadIn}),
        300000,
        10000
      )
      assert(resultIn.body.rawResponse.hits.total >=1, `Log not found for : Processing event message in notify-worker-email`)
      addContext(this, resultIn.body.rawResponse.hits.hits[0]._source.message)
    })

    it('C47495: FSTOR INBOUND > Validate SUCCESS when all WEBHOOK Notification are sent ', async function () {
      addContext(this, `repository id: ${repositoryIdIn} \n`)
      addContext(this, `correlation id: ${correlationIdIn} \n\n`)

      let searchPhrase; let payload; let result

      searchPhrase = `Sending notification to webhook`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-webhook")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        60000,
        5000
      );
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Webhook successfully called`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`)

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-webhook")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,  // Increase timeout to 120 seconds for webhook completion
        5000
      );
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Processed SQS message`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`)

      searchPhrase = `Client Webhook response`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-webhook")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        60000,
        5000
      );
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Updated notification status in data base`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message}`)
      // Accept both 200 OK and 201 CREATED as valid successful webhook responses
      const webhookRespMessage = result.body.rawResponse.hits.hits[0]._source.message;
      const hasValidStatus = webhookRespMessage.includes('CREATED') || webhookRespMessage.includes('OK');
      assert(hasValidStatus, `Expected webhook response to contain 'CREATED' or 'OK', but got: ${webhookRespMessage}`);
    })

    it('C47497: FSTOR INBOUND > Validate SUCCESS when EMAIL Notifications is send ', async function () {
      addContext(this, `repository id: ${repositoryIdIn} \n`)
      addContext(this, `correlation id: ${correlationIdIn} \n\n`)

      let searchPhrase; let payload; let result

      searchPhrase = `Sending email message with repository_id:`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-email")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        60000,
        5000
      );
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Sending email message`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`)

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-email")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        60000,
        5000
      );
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Processed SQS message`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message}`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.message,      `Status: SUCCESS`,     `status: SENT not present`)
    })

    it('C50512: FSTOR INBOUND > Validate Same Corrleation_id is passed to all workers ', async function () {
      addContext(this, `repository id: ${repositoryIdIn} \n`)
      addContext(this, `correlation id: ${correlationIdIn}`)

      /**
       * Self-contained: query each worker's logs directly for this repository_id
       * and confirm the correlation_id matches, instead of relying on variables
       * populated by prior tests (which may not run when this test runs in isolation).
       */
      const getWorkerCorrelationId = async (program) => {
        const payload = opensearchFilter.returnLogswithRepoidandProgram(repositoryIdIn, program)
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

      assert.equal(pollerCorrelationId, correlationIdIn, `Same Corrleation_id is not passed to Poller`)
      assert.equal(webhookCorrelationId, correlationIdIn, `Same Corrleation_id is not passed to Webhook`)
      assert.equal(emailCorrelationId, correlationIdIn, `Same Corrleation_id is not passed to Email`)
    })
})
