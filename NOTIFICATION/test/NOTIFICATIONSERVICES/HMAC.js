/* eslint-disable prefer-destructuring */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */
const { config, assert, lodash: { random }, addContext } = require('../../helpers/common_libs')
const { pollJobStatus, pollOpenSearchLogs } = require('../../helpers/utils')
const IRIS = require('../../helpers/apis/IRIS')
const ACS = require('../../helpers/apis/ACS')

const iris = new IRIS()
const acs = new ACS()
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const validateUtils = require('../../helpers/validation_schema/validations-utils');

/**
 * set Test Data account details into constant variables
* */


/**
 * set request payloads for API requests into constant variables
* */
const faxMetadata = require('../../helpers/datasources/iris_outbound.json')

const sendFile = [
  {
    name: 'file',
    path: `${process.cwd()}/helpers/datasources/Sendfile_PDF_001Pages.pdf`
  }
]

/**
 * Description  : Webhook - Invalid HMAC data > Validate Notifications
 * JIRA Tickets : FREAPI-318, 
 * Testrail IDs : C59165, C59167
* */
describe ('Webhook Notification Config > invalid HMAC attributes ', () => {
    const INVALID_HMAC_ALGORITHM = 'FOOBAR'
    let jobId
    let correlationIdIn; let repositoryIdIn
    let correlationIdOut; let repositoryIdOut
    let inboundSubscriptionId; let outboundSubscriptionId
    // Original webhook_data arrays saved so we can restore them in `after`.
    let originalInboundWebhookData; let originalOutboundWebhookData

    // Build a copy of a webhook_data array with the hmac_algorithm replaced by
    // an invalid value on every entry, leaving url/hmac_key intact.
    const withInvalidHmacAlgorithm = (webhookData) => (webhookData || []).map(entry => ({
      ...entry,
      hmac_algorithm: INVALID_HMAC_ALGORITHM
    }))

    before(async function () {
      inboundSubscriptionId = config.get('account_details.inbound_subscription_id')
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
      const faxNumber = config.get('account_details.did')

      if (!inboundSubscriptionId || !outboundSubscriptionId || !faxNumber) {
        console.log('Skipping: inbound/outbound subscription or did not resolved from config');
        this.skip();
      }

      /* Read the current webhook_data from both subscriptions and save the
       * originals so they can be restored after the test. */
      const inboundSub = await acs.getSUBinfo({ boundSub: inboundSubscriptionId })
      const outboundSub = await acs.getSUBinfo({ boundSub: outboundSubscriptionId })
      originalInboundWebhookData = inboundSub.body.attributes.webhook_data
      originalOutboundWebhookData = outboundSub.body.attributes.webhook_data

      if (!originalInboundWebhookData || !originalInboundWebhookData.length
        || !originalOutboundWebhookData || !originalOutboundWebhookData.length) {
        console.log('Skipping: subscriptions have no webhook_data configured to corrupt');
        this.skip();
      }

      /* Corrupt the HMAC algorithm on both subscriptions so the webhook worker
       * rejects the notification with "Invalid value of HMAC algorithm". */
      console.log('***** Setting invalid HMAC algorithm on inbound + outbound subscriptions *****')
      await acs.patchSubscriptionGenericAttributes({
        subscriptionId: inboundSubscriptionId,
        reqPayload: { attribute_name: 'webhook_data', new_value: withInvalidHmacAlgorithm(originalInboundWebhookData) }
      })
      await acs.patchSubscriptionGenericAttributes({
        subscriptionId: outboundSubscriptionId,
        reqPayload: { attribute_name: 'webhook_data', new_value: withInvalidHmacAlgorithm(originalOutboundWebhookData) }
      })

      /* Update Outbound TSID for tracing fax */
      const tsidNew = `testO${ random(10000, 99999) }`
      /* Send Fax from IRIS using the real, provisioned DID */
      console.log("***** Send Fax from IRIS API *****")
      faxMetadata.job_data.originator.subscription_id = outboundSubscriptionId
      faxMetadata.job_data.originator.tsid = tsidNew
      faxMetadata.job_data.originator.caller_id = faxNumber
      faxMetadata.job_data.fax_recipient.fax_number = faxNumber
      faxMetadata.job_data.fax_recipient.cover_page.suppress_cover_page = true
      faxMetadata.job_data.fax_documents = ["Sendfile_PDF_001Pages.pdf"]
      const result = await iris.postFax({ reqPayload: faxMetadata, attachFiles: sendFile })
      jobId = result.body.job_id

      /* Wait till the IRIS workflow completes */
      console.log("***** Polling for IRIS send-fs to complete... *****")
      const result2 = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)
      repositoryIdOut = result2.body.metadata.send_fstor.repository_id
      correlationIdOut = result2.body.metadata.correlation_id
      console.log(`outbound repository_id: ${repositoryIdOut}`)
      console.log(`outbound correlation_id: ${correlationIdOut}`)

      await validateUtils.validateSendfsSuccess(jobId)

      /* Obtain inbound repository_id and correlation_id from Inbound logs */
      console.log("***** Polling OpenSearch for inbound logs... *****")
      const payloadI = opensearchFilter.inboundLogs(tsidNew)
      const result3 = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payloadI}),
        300000,
        10000
      )
      assert.isAbove(result3.body.rawResponse.hits.total, 0, "No logs found with tracing TSID on ecfax-inbound-freeswitch-controller")
      repositoryIdIn = result3.body.rawResponse.hits.hits[0]._source.repository_id
      correlationIdIn = result3.body.rawResponse.hits.hits[0]._source.correlation_id
      console.log(`inbound repository_id: ${repositoryIdIn}`)
      console.log(`inbound correlation_id: ${correlationIdIn}`)
    })

    // Always restore the original webhook_data so this test does not leave the
    // subscriptions in a broken (invalid-HMAC) state for other tests/runs.
    after(async () => {
      if (inboundSubscriptionId && originalInboundWebhookData) {
        console.log('***** Restoring original HMAC config on inbound subscription *****')
        await acs.patchSubscriptionGenericAttributes({
          subscriptionId: inboundSubscriptionId,
          reqPayload: { attribute_name: 'webhook_data', new_value: originalInboundWebhookData }
        })
      }
      if (outboundSubscriptionId && originalOutboundWebhookData) {
        console.log('***** Restoring original HMAC config on outbound subscription *****')
        await acs.patchSubscriptionGenericAttributes({
          subscriptionId: outboundSubscriptionId,
          reqPayload: { attribute_name: 'webhook_data', new_value: originalOutboundWebhookData }
        })
      }
    })

    it('C59165: Inbound Webhook Notification Config > invalid HMAC attributes @regression ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n\n`)

      let searchPhrase; let payload; let result; let message

      /* 1) Poller sent the inbound notifications, including a WEBHOOK destination */
      searchPhrase = `Sending Inbound fax notifications`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Sending Inbound fax notifications`)
      message = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, `${message} \n\n`)
      assert.include(message, `WEBHOOK=`, `Poller did not include a WEBHOOK notification destination`)

      /* 2) Webhook worker rejected the corrupted HMAC algorithm */
      searchPhrase = `Invalid value of HMAC algorithm: FOOBAR. Allowed values are: [HmacMD5, HmacSHA1, HmacSHA224, HmacSHA256, HmacSHA384, HmacSHA512]`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-webhook")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Invalid value of HMAC algorithm: FOOBAR. Allowed values are: [HmacMD5, HmacSHA1, HmacSHA224, HmacSHA256, HmacSHA384, HmacSHA512]`)
      message = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, `${message} \n\n`)

      /* 3) The invalid HMAC caused a non-recoverable failure of the webhook notification */
      searchPhrase = `Non recoverable error processing message`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-webhook")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Non recoverable error processing message`)
      message = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, `${message}`)
    })

    it('C59167: C68471: Outbound Webhook Notification Config > invalid HMAC attributes @regression ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

      let searchPhrase; let payload; let result; let message

      /* 1) Poller sent the outbound notifications, including a WEBHOOK destination */
      searchPhrase = `Sending Outbound fax notifications`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Sending Outbound fax notifications`)
      message = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, `${message} \n\n`)
      assert.include(message, `WEBHOOK=`, `Poller did not include a WEBHOOK notification destination`)

      /* 2) Webhook worker rejected the corrupted HMAC algorithm */
      searchPhrase = `Invalid value of HMAC algorithm: FOOBAR. Allowed values are: [HmacMD5, HmacSHA1, HmacSHA224, HmacSHA256, HmacSHA384, HmacSHA512]`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Invalid value of HMAC algorithm: FOOBAR. Allowed values are: [HmacMD5, HmacSHA1, HmacSHA224, HmacSHA256, HmacSHA384, HmacSHA512]`)
      message = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, `${message} \n\n`)

      /* 3) The invalid HMAC caused a non-recoverable failure of the webhook notification */
      searchPhrase = `Non recoverable error processing message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Non recoverable error processing message`)
      message = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, `${message}`)
    })
})

/**
 * Description  : Webhook - Valid HMAC data > Validate Notifications
 * */

describe ('Webhook Notification Config > valid HMAC attributes ', () => {
  let jobId
  let correlationIdIn; let repositoryIdIn
  let correlationIdOut; let repositoryIdOut
  let accountId
  let inboundWebhookUrl; let outboundWebhookUrl
  before(async () => {
    accountId = config.get('account_details.account_id')
    const outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
    const inboundSubscriptionId = config.get('account_details.inbound_subscription_id')
    const faxNumber = config.get('account_details.did')

    /* Read the actual webhook URLs from the subscriptions (env-specific) */
    const inboundSub = await acs.getSUBinfo({ boundSub: inboundSubscriptionId })
    inboundWebhookUrl = inboundSub.body.attributes.webhook_data[0].url
    const outboundSub = await acs.getSUBinfo({ boundSub: outboundSubscriptionId })
    outboundWebhookUrl = outboundSub.body.attributes.webhook_data[0].url
    console.log(`inbound webhook url: ${inboundWebhookUrl}`)
    console.log(`outbound webhook url: ${outboundWebhookUrl}`)
    /* Update Outbound TSID for tracing fax */
    const tsidNew = `testO${ random(10000, 99999) }`
    /* Send Fax from IRIS */
    faxMetadata.job_data.originator.subscription_id = outboundSubscriptionId
    faxMetadata.job_data.originator.tsid = tsidNew
    faxMetadata.job_data.originator.caller_id = faxNumber
    faxMetadata.job_data.fax_recipient.fax_number = faxNumber
    faxMetadata.job_data.fax_recipient.cover_page.subject = "Testing QA Auto Notification"
    faxMetadata.job_data.fax_recipient.cover_page.message = "Webhook Valid HMAC attributes"
    faxMetadata.job_data.fax_documents = ["Sendfile_PDF_001Pages.pdf"]
    const result = await iris.postFax({ reqPayload: faxMetadata, attachFiles: sendFile })
    jobId = result.body.job_id
    // console.log(`jobId: ${jobId}`)

    /* Wait till IRIS send-fs event is complete and successful */
    console.log("***** Polling for IRIS send-fs to complete... *****")
    const result2 = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)
    /* Obtain outbound repository_id and correlation_id from Inbound logs */
    repositoryIdOut = result2.body.metadata.send_fstor.repository_id
    correlationIdOut = result2.body.metadata.correlation_id
    console.log(`outbound repository_id: ${repositoryIdOut}`)
    console.log(`outbound correlation_id: ${correlationIdOut}`)

    await validateUtils.validateSendfsSuccess(jobId)

    /* Obtain inbound repository_id and correlation_id from Inbound logs */
    console.log("***** Polling OpenSearch for inbound logs... *****")
    const payloadI = opensearchFilter.inboundLogs(tsidNew)
    const result3 = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadI}),
      300000,
      10000
    )
    assert.isAbove(result3.body.rawResponse.hits.total, 0, "No logs found with tracing TSID on ecfax-inbound-freeswitch-controller")
    repositoryIdIn = result3.body.rawResponse.hits.hits[0]._source.repository_id
    correlationIdIn = result3.body.rawResponse.hits.hits[0]._source.correlation_id
    console.log(`inbound repository_id: ${repositoryIdIn}`)
    console.log(`inbound correlation_id: ${correlationIdIn}`)
  })

  it('C59162: Inbound Webhook Notification Config > Validate correct HMAC attributes was sent @regression @smoke ', async function () {
    addContext(this, `job_id: ${jobId} \n`)
    addContext(this, `repository_id: ${repositoryIdIn} \n`)
    addContext(this, `correlation_id: ${correlationIdIn} \n\n`)

    let searchPhrase; let payload; let result; let message

    searchPhrase = `Sending Inbound fax notifications`
    payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert(result.body.rawResponse.hits.total >=1, `Log not found for : Sending Inbound fax notifications`)
    message = result.body.rawResponse.hits.hits[0]._source.message
    addContext(this, `${message} \n\n`)
    assert.include(message, inboundWebhookUrl)
    assert.include(message, `${accountId}`)

    searchPhrase = `Adding HMAC header to customer request. HMAC algorithm: HmacSHA256`
    payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-webhook")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert.isAbove(result.body.rawResponse.hits.total, 0)
    message = result.body.rawResponse.hits.hits[0]._source.message
    addContext(this, `${message} \n\n`)

    searchPhrase = `Client Webhook response`
    payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-webhook")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Updated notification status in data base`)
    addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message}`)
    // Accept both 200 OK and 201 CREATED as valid successful webhook responses
    const inboundWebhookMsg = result.body.rawResponse.hits.hits[0]._source.message;
    assert(inboundWebhookMsg.includes('CREATED') || inboundWebhookMsg.includes('OK'), `Expected webhook response to contain 'CREATED' or 'OK', but got: ${inboundWebhookMsg}`);
    assert.equal(result.body.rawResponse.hits.hits[0]._source.notify_destination, inboundWebhookUrl)
  })

  it('C59164: Outbound Webhook Notification Config > valid HMAC attributes @regression @smoke ', async function () {
    addContext(this, `job_id: ${jobId} \n`)
    addContext(this, `repository_id: ${repositoryIdOut} \n`)
    addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

    let searchPhrase; let payload; let result; let message

    searchPhrase = `Sending Outbound fax notifications`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert(result.body.rawResponse.hits.total >=1, `Log not found for : Sending Outbound fax notifications`)
    message = result.body.rawResponse.hits.hits[0]._source.message
    addContext(this, `${message} \n\n`)
    assert.include(message, `${accountId}`)
    assert.include(message, outboundWebhookUrl)
    

    searchPhrase = `Adding HMAC header to customer request. HMAC algorithm: HmacSHA256`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert.isAbove(result.body.rawResponse.hits.total, 0)
    message = result.body.rawResponse.hits.hits[0]._source.message
    addContext(this, `${message} \n\n`)

    searchPhrase = `Processed SQS message`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert.isAbove(result.body.rawResponse.hits.total, 0)
    message = result.body.rawResponse.hits.hits[0]._source.message
    addContext(this, `${message}`)
    assert.equal(result.body.rawResponse.hits.hits[0]._source.notify_destination, outboundWebhookUrl)

    searchPhrase = `Client Webhook response`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Updated notification status in data base`)
    addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message}`)
    // Accept both 200 OK and 201 CREATED as valid successful webhook responses
    const outboundWebhookMsg = result.body.rawResponse.hits.hits[0]._source.message;
    assert(outboundWebhookMsg.includes('CREATED') || outboundWebhookMsg.includes('OK'), `Expected webhook response to contain 'CREATED' or 'OK', but got: ${outboundWebhookMsg}`);
    assert.equal(result.body.rawResponse.hits.hits[0]._source.notify_destination, outboundWebhookUrl)
  })
})