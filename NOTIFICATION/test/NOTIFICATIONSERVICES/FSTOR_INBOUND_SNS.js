/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */
const { config, assert, addContext } = require('../../helpers/common_libs')
const { pollOpenSearchLogs } = require('../../helpers/utils')
const FSTOR = require('../../helpers/apis/FSTOR')
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const fstor = new FSTOR()
const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')

/**
 * set request payloads for API requests into constant variables
* */
const inboundMessage = require('../../helpers/datasources/fstor_api_inbound.json')

/**
 * Description  : FSTOR INBOUND > Validate messages are posted to correct SNS Topic
 * Testrail IDs : C60217
* */
describe ('FSTOR API Inbound > Validate messages are posted to correct SNS Topic @regression @smoke @prod', () => {
    let repositoryIdIn
    let inboundSubscriptionId
    let accountId

    before(async function () {
      accountId = config.get('account_details.account_id')
      inboundSubscriptionId = config.get('account_details.inbound_subscription_id')
      const inboundServicekey = config.get('account_details.inbound_servicekey')
      const phonenumber = config.get('account_details.did')

      if (!inboundServicekey || !phonenumber) {
        console.log('Skipping: account_details config is not populated');
        this.skip();
      }

      /* Send Fax via FSTOR POST /receivedfaxes */
      console.log("***** Send Fax from FSTOR API /receivedfaxes *****")
      inboundMessage.owners[0].element_value = inboundServicekey
      inboundMessage.owners[2].element_value = phonenumber
      inboundMessage.destination_fax_number = phonenumber
      const result = await fstor.postReceivedFaxes({ reqPayload: inboundMessage })
      repositoryIdIn = result.body.repository_id
      console.log(`repository_id: ${repositoryIdIn}`)
      assert.isNotNull(repositoryIdIn, 'FSTOR /receivedfaxes did not return a repository_id')
    })

    it('C60217: INBOUND > Validate messages are posted to correct SNS Topic @regression @smoke @prod ', async function () {
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `inbound_subscription_id: ${inboundSubscriptionId} \n\n`)

      let searchPhrase; let payload; let result;

      /* Verify Poller processed the inbound fax event and generated notification summary */
      searchPhrase = `Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for: Summary of notification configuration`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`)

      /* Verify Poller published to SNS for workers (Sending Inbound fax notifications) */
      searchPhrase = `Sending Inbound fax notifications for accountId: ${accountId}, subscriptionId: ${inboundSubscriptionId}, repositoryId: ${repositoryIdIn}`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for: Sending Inbound fax notifications`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`)

      /* Verify Webhook worker processed the notification */
      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-webhook")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        120000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for: Processed SQS message in notify-worker-webhook`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`)

      /* Verify Email worker processed the notification */
      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-email")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        120000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for: Processed SQS message in notify-worker-email`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message}`)
    })
})
