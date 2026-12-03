/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
 * */

const path = require('path');
const { config, assert, moment, addContext } = require('../../helpers/common_libs')
const { waitUntil, pollJobStatus, pollOpenSearchLogs } = require('../../helpers/utils');

const IRIS = require('../../helpers/apis/IRIS')

const iris = new IRIS()
const EAPI = require('../../helpers/apis/EAPI')

const eapi = new EAPI()

const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')

/**
 * set Test Data account details into constant variables
 * */

const FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

/**
 * set request payloads for API requests into constant variables
 * */
const requestBody = require('../../helpers/datasources/eapi_postfax.json')

let direction
let repositoryID
let transmissionStatus
let eventType
let outboundSubscriptionId
let subscriptionID
let repositoryIdOut
let correlationIdOut
let repositoryIdIn
let accountId
let faxNumber
// let csid
let tsid

/* The originating number is stamped by IRIS when the fax is sent by service_key (no explicit
 * caller_id) and differs from the account_details.caller_id config fallback. Extract the numeric
 * originating_fax_number from the notification payload and, when the IRIS job metadata carries
 * the originating number, assert they match. Returns the number for later payload comparisons. */
function getOriginatingFaxNumber(message, resultIris) {
  const meta = (resultIris && resultIris.body && resultIris.body.metadata) || {}
  const irisOriginatingNumber =
    (meta.disposition && meta.disposition.fax_summary && (meta.disposition.fax_summary.from_number || meta.disposition.fax_summary.caller_id))
    || (meta.send_properties && meta.send_properties.caller_id)
  const originatingMatch = message.match(/"originating_fax_number":"(\d+)"/)
  assert.isNotNull(originatingMatch, `originating_fax_number missing or not numeric`)
  if (irisOriginatingNumber) {
    assert.equal(originatingMatch[1], String(irisOriginatingNumber), `originating_fax_number does not match IRIS job metadata`)
  }
  return originatingMatch[1]
}

/**
 * Description: Tests Notification System INBOUND fax message end-to-end workflow
 *
 * */
describe ('C85541 > Fedramp Notification System OUTBOUND/INBOUND empty fax with cover page  ', () => {


  const testStartTime = moment().tz('GMT').format(FORMAT);

  before(async () => {

    /* Send Fax from EAPI */
    accountId = config.get('account_details.account_id')
    outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
    console.log("***** Send Fax from EAPI 1*****")

    requestBody.destinations[0].fax_number = config.get('account_details.did')
    delete requestBody.documents
    requestBody.fax_options.cover_page_options.include_cover_page = true
    const headers = {
      'service-key': config.get('account_details.outbound_servicekey')
    }
    const result = await eapi.postFax({additionalHeaders: headers, reqPayload: requestBody})
    const jobId = result.body[0].job_id
    // console.log(`jobId: ${jobId}`)

    /* Obtain Outbound repository_id and correlation_id */
    console.log("***** Obtain Outbound repository_id and correlation_id *****")

    repositoryIdOut = result.body[0].fax_id
    correlationIdOut = result.headers['x-correlation-id']
    console.log(`outbound repository_id: ${repositoryIdOut}`)
    console.log(`outbound correlation_id: ${correlationIdOut}`)

    /* Wait till IRIS send-fs event is complete and successful */
    console.log("***** Polling for IRIS send-fs to complete... *****")

    const result2 = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)

    assert.equal(result2.body.status.activity_state, "COMPLETE")

    /* Obtain inbound repository_id and correlation_id from Inbound logs */

    const response = await waitUntil(async () => {
      const { body } = await eapi.getReceivedFaxes({
        parameters: { min_completed_timestamp: testStartTime },
        additionalHeaders: {
          'service-key': config.get('account_details.inbound_servicekey')
        }
      });
      assert.isNotNull(body.faxes[0].fax_id);
      return body;
    }, 240000, 60000);
    repositoryIdIn = response.faxes[0].fax_id;
  })

  it('C85541: POLLER - OUTBOUND > Validate messages are posted to correct SNS Topic @regression @smoke @prod', async () => {
    console.log("***** Read and validate Poller Logs for Outbound Notifications - OPENSEARCH *****")

    const payloadP = opensearchFilter.returnLogswithRepoidandProgram(repositoryIdOut, "notify-poller")
    const resultP = await opensearch.getMessagesDashboard({queryBody: payloadP})
    const messagesPoller = resultP.body.rawResponse.hits.hits
    for(const hits of messagesPoller) {
      /* eslint no-underscore-dangle: ["error", { "allow": ["_source"] }] */
      const event = hits._source
      console.log(event.message)
      if(event.message.includes("Publishing message to 'ecfax-notifications' SNS topic: {\"notify_info\":{\"EMAIL\":{\"notify_id\":")) {
        assert.include(event.message, `"pages":1`)
      }
    }
  })


  it('C85541:	EMAIL > OUTBOUND message > All parameters > Validate SUCCESS - Email Notification is sent @regression @smoke @prod', async () => {
    console.log("***** Read and validate Worker-Email Logs for Outbound Notifications - OPENSEARCH *****")

      const payloadE = opensearchFilter.returnLogswithRepoidandProgram(correlationIdOut, "notify-worker-email")
      const resultE = await opensearch.getMessagesDashboard({queryBody: payloadE})
      const messagesEmail = resultE.body.rawResponse.hits.hits
    for(const hits of messagesEmail) {
      const event = hits._source
      console.log(event.message)
      if (event.message.includes("Fstor Event Data attached is")) {
        assert.include(event.message, `repositoryId=${repositoryIdOut}`)
        assert.include(event.message, `repositoryStatus=STORED`)
        assert.include(event.message, `direction=OUTBOUND`)
        assert.include(event.message, `pages=1`)
      }
    }
  })

  it('C85541: POLLER - INBOUND > Validate messages are posted to correct SNS Topic @regression @smoke @prod', async () => {
    console.log("***** Read and validate Poller Logs for Inbound Notifications - OPENSEARCH *****")

    const payloadP = opensearchFilter.returnLogswithRepoidandProgram(repositoryIdIn, "notify-poller")
    const resultP = await opensearch.getMessagesDashboard({queryBody: payloadP})
    const messagesPoller = resultP.body.rawResponse.hits.hits
    for(const hits of messagesPoller) {
      /* eslint no-underscore-dangle: ["error", { "allow": ["_source"] }] */
      const event = hits._source
      console.log(event.message)
      if(event.message.includes("Publishing message to 'ecfax-notifications' SNS topic: {\"notify_info\":{\"EMAIL\":{\"notify_id\":")) {
        assert.include(event.message, `"pages":1`)
      }
    }
  })

  it('C85541:	EMAIL > INBOUND message > All parameters > Validate SUCCESS - Email Notification is sent @regression @smoke @prod', async () => {
    console.log("***** Read and validate Worker-Email Logs for Inbound Notifications - OPENSEARCH *****")
      const payloadE = opensearchFilter.returnLogswithRepoidandProgram(repositoryIdIn, "notify-worker-email")
      const resultE = await opensearch.getMessagesDashboard({queryBody: payloadE})
      const messagesEmail = resultE.body.rawResponse.hits.hits
    for(const hits of messagesEmail) {
      const event = hits._source
      console.log(event.message)
      if (event.message.includes("Fstor Event Data attached is")) {
        assert.include(event.message, `repositoryId=${repositoryIdIn}`)
        assert.include(event.message, `repositoryStatus=STORED`)
        assert.include(event.message, `direction=INBOUND`)
        assert.include(event.message, `pages=1`)
      }
    }
  })
})

describe ('C85605 > Fedramp Notification System OUTBOUND/INBOUND without file and without coverpage message ', () => {
  let jobId
  
  
  before(async () => {
    accountId = config.get('account_details.account_id')
    outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
    faxNumber = config.get('account_details.did')
    // csid = config.get('account_details.csid')
    tsid = config.get('account_details.tsid')
    /* Send Fax from EAPI */
    console.log("***** Send Fax from EAPI 2*****")
    requestBody.destinations[0].fax_number = config.get('account_details.did')
    delete requestBody.documents
    if (requestBody.fax_options.cover_page_options.custom_variables) {
      delete requestBody.fax_options.cover_page_options.custom_variables.message
    }
    requestBody.fax_options.cover_page_options.include_cover_page = true
    const headers = {
      'service-key': config.get('account_details.outbound_servicekey')
    }
    const result = await eapi.postFax({ additionalHeaders: headers, reqPayload: requestBody })
    jobId = result.body[0].job_id
    // console.log(`jobId: ${jobId}`)

    /* Obtain Outbound repository_id and correlation_id */
    console.log("***** Obtain Outbound repository_id and correlation_id *****")

    repositoryIdOut = result.body[0].fax_id
    correlationIdOut = result.headers['x-correlation-id']
    console.log(`outbound repository_id: ${repositoryIdOut}`)
    console.log(`outbound correlation_id: ${correlationIdOut}`)

    /* Wait till IRIS send-fs event is complete and successful */
    console.log("***** Polling for IRIS send-fs to complete... *****")
    await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000, true)
  })

  it('C85605: Validate description of failure Notification for empty file without coverpage message @regression @smoke @prod', async function() {
    addContext(this, `job_id: ${jobId} \n`)

    const resultIris = await iris.getJob({ jobId })
    /* Obtain outbound repository_id and correlation_id from Inbound logs */
    repositoryIdOut = resultIris.body.metadata.send_fstor.repository_id
    correlationIdOut = resultIris.body.metadata.correlation_id
    /* Derive the tsid this fax actually used from its own IRIS metadata rather
     * than the cached account_details.tsid, which reflects the subscription's
     * tsid attribute at suite start and can drift if another test mutates it. */
    const meta = resultIris.body.metadata || {}
    tsid = (meta.send_properties && meta.send_properties.tsid)
      || (meta.job_data && meta.job_data.originator && meta.job_data.originator.tsid)
      || tsid
    console.log(`outbound repository_id: ${repositoryIdOut}`)
    console.log(`outbound correlation_id: ${correlationIdOut}`)
    console.log(`outbound tsid (from IRIS metadata): ${tsid}`)
    addContext(this, `repository_id: ${repositoryIdOut} \n`)
    addContext(this, `correlation_id: ${correlationIdOut} \n\n`)
    assert.equal(resultIris.body.metadata.send_error_status.status, "E02")
    assert.equal(resultIris.body.metadata.send_error_status.description, "Unsupported attachment file type")
    assert.equal(resultIris.body.metadata.send_error_status.send_error_type, "VALIDATION")

    /* Wait for logs to propagate to OpenSearch */
    console.log("***** Waiting for logs to propagate to OpenSearch... *****")

    let searchPhrase;
    let payload;
    let result
    let message;

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Publishing message to SNS {"notify_info":{"EMAIL":`)      // const correlationIdPOut1 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
      addContext(this, message)
      assert.include(message, `"${accountId}"`, `account_id does not match`)
      assert.include(message, `"${repositoryIdOut}"`, `repository_id does not match`)
      assert.include(message, `"${outboundSubscriptionId}"`, `subscription_id does not match`)
      assert.include(message, `"${faxNumber}"`, `to number does not match`)
      assert.include(message, `"fax_direction":"OUTBOUND"`, `direction does not match`)
      assert.include(message, `"transmission_status":"ERROR"`, `status does not match`)
      const originatingFaxNumber = getOriginatingFaxNumber(message, resultIris)

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Publishing message to SNS {"notify_info":{"WEBHOOK":`)
      // const correlationIdPOut2 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
      addContext(this, message)
      assert.include(message,      `"${accountId}"`,                      `account_id does not match`)
      assert.include(message,      `"${outboundSubscriptionId}"`,    `subscription_id does not match`)
      assert.include(message,      `"fax_direction":"OUTBOUND"`,                           `direction does not match`)
      assert.include(message,      `"${repositoryIdOut}"`,             `repository_id does not match`)
      assert.include(message,      `"repository_status":"NEW"`,                     `repository_status does not match`)
      assert.include(message,      `"transmission_status":"ERROR"`,                 `transmission_status does not match`)
      assert.include(message,      `"originating_fax_number":"${originatingFaxNumber}"`, `originating_fax_number does not match first notification payload`)
      assert.include(message,      `"${faxNumber}"`,          `destination_fax_number does not match`)
      /* Assert the notification carries the tsid this fax actually used. If the
       * tsid was resolvable from the fax's IRIS metadata, match it exactly;
       * otherwise just assert the originating_fax_tsid field is present (the
       * subscription default tsid is mutable, so a hardcoded/cached value is
       * not a reliable expectation). */
      if (tsid) {
        assert.include(message, `"${tsid}"`, `originating_fax_tsid does not match`)
      } else {
        assert.match(message, /"originating_fax_tsid":"[^"]+"/, `originating_fax_tsid missing from notification`)
      }
      assert.include(message,      `E02`,                  `error_code does not match`)

    addContext(this, `job_id: ${jobId} \n`)
    addContext(this, `repository_id: ${repositoryIdOut} \n`)
    addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

    let webhookSearchPhrase; let payloadWebhook; let resultWebhook;
    let messageWebhook;

    webhookSearchPhrase = `Processed SQS message`
    payloadWebhook = opensearchFilter.returnLogs(repositoryIdOut, webhookSearchPhrase, "notify-worker-webhook")
    resultWebhook = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadWebhook}),
      60000,
      5000
    )
    assert(resultWebhook.body.rawResponse.hits.total >=1, `Log not found for : Webhook successfully called`)
    messageWebhook = resultWebhook.body.rawResponse.hits.hits[0]._source.message
    repositoryID = resultWebhook.body.rawResponse.hits.hits[0]._source.repository_id
    subscriptionID = resultWebhook.body.rawResponse.hits.hits[0]._source.subscription_id
    eventType = resultWebhook.body.rawResponse.hits.hits[0]._source.event_type
    direction = resultWebhook.body.rawResponse.hits.hits[0]._source.direction
    transmissionStatus = resultWebhook.body.rawResponse.hits.hits[0]._source.transmission_status
    addContext(this, `${messageWebhook} \n\n`)
    assert.include(repositoryID,     `${repositoryIdOut}`,              `repository_id does not match`)
    assert.include(subscriptionID,     `${outboundSubscriptionId}`,     `subscription_id does not match`)
    assert.include(eventType,     `FSTOR_OUTBOUND_FAX_ERROR`,           `event_type does not match`)
    assert.include(direction,     `OUTBOUND`,                            `direction does not match`)
    assert.include(transmissionStatus,     `ERROR`,                     `transmission_status does not match`)

    webhookSearchPhrase = `Processed SQS message`
    payloadWebhook = opensearchFilter.returnLogs(repositoryIdOut, webhookSearchPhrase, "notify-worker-webhook")
    resultWebhook = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadWebhook}),
      60000,
      5000
    );
    assert.equal(resultWebhook.body.rawResponse.hits.total, 1, `Log not found for : Processed SQS message`)
    addContext(this, resultWebhook.body.rawResponse.hits.hits[0]._source.message)

    webhookSearchPhrase = `Client Webhook response`
    payloadWebhook = opensearchFilter.returnLogs(repositoryIdOut, webhookSearchPhrase, "notify-worker-webhook")
    resultWebhook = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadWebhook}),
      60000,
      5000
    );
    assert(resultWebhook.body.rawResponse.hits.total >=1, `Log not found for : Updated notification status in dynamodb`)
    messageWebhook = resultWebhook.body.rawResponse.hits.hits[0]._source.message
    repositoryID = resultWebhook.body.rawResponse.hits.hits[0]._source.repository_id
    subscriptionID = resultWebhook.body.rawResponse.hits.hits[0]._source.subscription_id
    eventType = resultWebhook.body.rawResponse.hits.hits[0]._source.event_type
    direction = resultWebhook.body.rawResponse.hits.hits[0]._source.direction
    transmissionStatus = resultWebhook.body.rawResponse.hits.hits[0]._source.transmission_status
    addContext(this, `${messageWebhook} \n\n`)
    assert.include(repositoryID,     `${repositoryIdOut}`,              `repository_id does not match`)
    assert.include(subscriptionID,     `${outboundSubscriptionId}`,     `subscription_id does not match`)
    assert.include(eventType,     `FSTOR_OUTBOUND_FAX_ERROR`,           `event_type does not match`)
    assert.include(direction,     `OUTBOUND`,                            `direction does not match`)
    assert.include(transmissionStatus,     `ERROR`,                     `transmission_status does not match`)

    let emailSearchPhrase; let payloadEmail; let resultEmail;
    let messageEmail;

    emailSearchPhrase = `Sending email message`
    payloadEmail = opensearchFilter.returnLogs(repositoryIdOut, emailSearchPhrase, "notify-worker-email")
    resultEmail = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadEmail}),
      60000,
      5000
    )
    assert(resultEmail.body.rawResponse.hits.total >=1, `Log not found for : Email successfully sent`)
    messageEmail = resultEmail.body.rawResponse.hits.hits[0]._source.message
    subscriptionID = resultEmail.body.rawResponse.hits.hits[0]._source.subscription_id
    eventType = resultEmail.body.rawResponse.hits.hits[0]._source.event_type
    direction = resultEmail.body.rawResponse.hits.hits[0]._source.direction
    transmissionStatus = resultEmail.body.rawResponse.hits.hits[0]._source.transmission_status
    addContext(this, `${messageEmail} \n\n`)
    assert.include(messageEmail,      `repository_id: ${repositoryIdOut}`,              `repository_id does not match`)
    assert.include(subscriptionID,      `${outboundSubscriptionId}`,      `subscription_id does not match`)
    assert.include(eventType,      `FSTOR_OUTBOUND_FAX_ERROR`,           `event_type does not match`)
    assert.include(direction,      `OUTBOUND`,                            `direction does not match`)
    assert.include(transmissionStatus,      `ERROR`,                     `transmission_status does not match`)

    emailSearchPhrase = `Processed SQS message`
    payloadEmail = opensearchFilter.returnLogs(repositoryIdOut, emailSearchPhrase, "notify-worker-email")
    resultEmail = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadEmail}),
      60000,
      5000
    )
    assert(resultEmail.body.rawResponse.hits.total >=1, `Log for not for : Updated notification status in dynamodb`)
    messageEmail = resultEmail.body.rawResponse.hits.hits[0]._source.message
    subscriptionID = resultEmail.body.rawResponse.hits.hits[0]._source.subscription_id
    eventType = resultEmail.body.rawResponse.hits.hits[0]._source.event_type
    direction = resultEmail.body.rawResponse.hits.hits[0]._source.direction
    transmissionStatus = resultEmail.body.rawResponse.hits.hits[0]._source.transmission_status
    repositoryID = resultEmail.body.rawResponse.hits.hits[0]._source.repository_id
    addContext(this, messageEmail)
    assert.include(repositoryID,      `${repositoryIdOut}`,              `repository_id does not match`)
    assert.include(subscriptionID,      `${outboundSubscriptionId}`,      `subscription_id does not match`)
    assert.include(eventType,      `FSTOR_OUTBOUND_FAX_ERROR`,           `event_type does not match`)
    assert.include(direction,      `OUTBOUND`,                            `direction does not match`)
    assert.include(transmissionStatus,      `ERROR`,                     `transmission_status does not match`)
  })
})

describe ('C67970 > Fedramp Notification System OUTBOUND/INBOUND 0 bytes file with cover page ', () => {


  const testStartTime = moment().tz('GMT').format(FORMAT);

  before(async () => {
    /* Send Fax from EAPI */
    console.log("***** Send Fax from EAPI 3*****")

    requestBody.destinations[0].fax_number = config.get('account_details.did')
    delete requestBody.documents
    requestBody.fax_options.cover_page_options.include_cover_page = true
    const headers = {
      'service-key': config.get('account_details.outbound_servicekey')
    }

    const result = await eapi.postFaxMultipart({
      additionalHeaders: headers,
      payload: JSON.stringify(requestBody),
      files: [
        {
          name: 'file',
          path: path.resolve('helpers/datasources/Sendfile_PDF_000Pages.pdf')
        }
      ],
    })
    const jobId = result.body[0].job_id
    // console.log(`jobId: ${jobId}`)

    /* Obtain Outbound repository_id and correlation_id */
    console.log("***** Obtain Outbound repository_id and correlation_id *****")

    repositoryIdOut = result.body[0].fax_id
    correlationIdOut = result.headers['x-correlation-id']
    console.log(`outbound repository_id: ${repositoryIdOut}`)
    console.log(`outbound correlation_id: ${correlationIdOut}`)

    /* Wait till IRIS send-fs event is complete and successful */
    console.log("***** Polling for IRIS send-fs to complete... *****")

    const result2 = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)

    assert.equal(result2.body.status.activity_state, "COMPLETE")

    /* Obtain inbound repository_id and correlation_id from Inbound logs */

    const response = await waitUntil(async () => {
      const { body } = await eapi.getReceivedFaxes({
        parameters: { min_completed_timestamp: testStartTime },
        additionalHeaders: {
          'service-key': config.get('account_details.inbound_servicekey')
        }
      });
      assert.isNotNull(body.faxes[0].fax_id);
      return body;
    }, 240000, 60000);
    repositoryIdIn = response.faxes[0].fax_id;
  })

  it('C67970: POLLER - OUTBOUND > Validate messages are posted to correct SNS Topic @regression', async () => {
    console.log("***** Read and validate Poller Logs for Outbound Notifications - OPENSEARCH *****")

    const payloadP = opensearchFilter.returnLogswithRepoidandProgram(repositoryIdOut, "notify-poller")
    const resultP = await opensearch.getMessagesDashboard({queryBody: payloadP})
    const messagesPoller = resultP.body.rawResponse.hits.hits
    for(const hits of messagesPoller) {
      /* eslint no-underscore-dangle: ["error", { "allow": ["_source"] }] */
      const event = hits._source
      console.log(event.message)
      if(event.message.includes("Publishing message to 'ecfax-notifications' SNS topic: {\"notify_info\":{\"EMAIL\":{\"notify_id\":")) {
        assert.include(event.message, `"pages":0`)
      }
    }
  })

  it('C67970: EMAIL > OUTBOUND message > All parameters > Validate SUCCESS - Email Notification is sent @regression', async () => {
    console.log("***** Read and validate Worker-Email Logs for Outbound Notifications - OPENSEARCH *****")

    const payloadE = opensearchFilter.returnLogswithRepoidandProgram(correlationIdOut, "notify-worker-email")
    const resultE = await opensearch.getMessagesDashboard({queryBody: payloadE})
    const messagesEmail = resultE.body.rawResponse.hits.hits
    for(const hits of messagesEmail) {
      const event = hits._source
      console.log(event.message)
      if (event.message.includes("Fstor Event Data attached is")) {
        assert.include(event.message, `repositoryId=${repositoryIdOut}`)
        assert.include(event.message, `repositoryStatus=STORED`)
        assert.include(event.message, `direction=OUTBOUND`)
        assert.include(event.message, `pages=1`)
      }
    }
  })

  it('C67970: POLLER - INBOUND > Validate messages are posted to correct SNS Topic @regression', async () => {
    console.log("***** Read and validate Poller Logs for Inbound Notifications - OPENSEARCH *****")

    const payloadP = opensearchFilter.returnLogswithRepoidandProgram(repositoryIdIn, "notify-poller")
    const resultP = await opensearch.getMessagesDashboard({queryBody: payloadP})
    const messagesPoller = resultP.body.rawResponse.hits.hits
    for(const hits of messagesPoller) {
      /* eslint no-underscore-dangle: ["error", { "allow": ["_source"] }] */
      const event = hits._source
      console.log(event.message)
      if(event.message.includes("Publishing message to 'ecfax-notifications' SNS topic: {\"notify_info\":{\"EMAIL\":{\"notify_id\":")) {
        assert.include(event.message, `"pages":1`)
      }
    }
  })

  it('C67970:	EMAIL > INBOUND message > All parameters > Validate SUCCESS - Email Notification is sent @regression', async () => {
    console.log("***** Read and validate Worker-Email Logs for Inbound Notifications - OPENSEARCH *****")
    const payloadE = opensearchFilter.returnLogswithRepoidandProgram(repositoryIdIn, "notify-worker-email")
    const resultE = await opensearch.getMessagesDashboard({queryBody: payloadE})
    const messagesEmail = resultE.body.rawResponse.hits.hits
    for(const hits of messagesEmail) {
      const event = hits._source
      console.log(event.message)
      if (event.message.includes("Fstor Event Data attached is")) {
        assert.include(event.message, `repositoryId=${repositoryIdIn}`)
        assert.include(event.message, `repositoryStatus=STORED`)
        assert.include(event.message, `direction=INBOUND`)
        assert.include(event.message, `pages=1`)
      }
    }
  })
})

describe ('C66918 > Fedramp Notification System OUTBOUND/INBOUND 0 bytes file without cover page ', () => {
  let jobId


  before(async () => {
    accountId = config.get('account_details.account_id')
    outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
    /* Send Fax from EAPI */
    console.log("***** Send Fax from EAPI *****")

    requestBody.destinations[0].fax_number = config.get('account_details.did')
    delete requestBody.documents
    requestBody.fax_options.cover_page_options.include_cover_page = false
    const headers = {
      'service-key': config.get('account_details.outbound_servicekey')
    }

    const result = await eapi.postFaxMultipart({
      additionalHeaders: headers,
      payload: JSON.stringify(requestBody),
      files: [
        {
          name: 'file',
          path: path.resolve('helpers/datasources/Sendfile_PDF_000Pages.pdf')
        }
      ],
    })
    jobId = result.body[0].job_id
    // console.log(`jobId: ${jobId}`)

    /* Obtain Outbound repository_id and correlation_id */
    console.log("***** Obtain Outbound repository_id and correlation_id *****")

    repositoryIdOut = result.body[0].fax_id
    correlationIdOut = result.headers['x-correlation-id']
    console.log(`outbound repository_id: ${repositoryIdOut}`)
    console.log(`outbound correlation_id: ${correlationIdOut}`)

    /* Wait till IRIS send-fs event is complete and successful */
    console.log("***** Polling for IRIS send-fs to complete... *****")

    const result2 = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)

    assert.equal(result2.body.status.activity_state, "COMPLETE")
    
    /* Wait for logs to propagate to OpenSearch */
    console.log("***** Waiting for logs to propagate to OpenSearch... *****")
  })

  it('C66918: Validate description of failure Notification for RAST failure @regression @smoke @prod ', async function () {
    addContext(this, `job_id: ${jobId} \n`)

    const resultIris = await iris.getJob({jobId})
    /* Obtain outbound repository_id and correlation_id from Inbound logs */
    repositoryIdOut = resultIris.body.metadata.send_fstor.repository_id
    correlationIdOut = resultIris.body.metadata.correlation_id
    console.log(`outbound repository_id: ${repositoryIdOut}`)
    console.log(`outbound correlation_id: ${correlationIdOut}`)
    addContext(this, `repository_id: ${repositoryIdOut} \n`)
    addContext(this, `correlation_id: ${correlationIdOut} \n\n`)
    assert.equal(resultIris.body.metadata.send_error_status.status, "E07", "send error status not E07")
    assert.equal(resultIris.body.metadata.send_error_status.description, "Error rasterizing the provided fax document", "send error description not Error rasterizing the provided fax document")
    assert.equal(resultIris.body.metadata.send_error_status.send_error_type, "RASTERIZATION", "send error error type not RASTERIZATION")


    let searchPhrase; let payload; let result
    let message;

    searchPhrase = `Processed SQS message`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert(result.body.rawResponse.hits.total >=1, `Log not found for : Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"EMAIL":{"notify_id":`)
    message = result.body.rawResponse.hits.hits[0]._source["trace.sqs.payload"]
    addContext(this, `${message} \n\n`)
    assert.include(message,      `${accountId}`,                         `account_id does not match`)
    assert.include(message,      `${outboundSubscriptionId}`,       `subscription_id does not match`)
    assert.include(message,      `"fax_direction":"OUTBOUND"`,                              `direction does not match`)
    assert.include(message,      `${repositoryIdOut}`,                `repository_id does not match`)
    assert.include(message,      `"repository_status":"NEW"`,                           `repository_status does not match`)
    assert.include(message,      `"transmission_status":"ERROR"`,                       `transmission_status does not match`)
    const originatingFaxNumber = getOriginatingFaxNumber(message, resultIris)


    searchPhrase = `Processed SQS message`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"WEBHOOK":{"notify_id":`)
    message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
    addContext(this, message)
        assert.include(message, `"${accountId}"`, `account_id does not match`)
        assert.include(message, `"${outboundSubscriptionId}"`, `subscription_id does not match`)
        assert.include(message, `"fax_direction":"OUTBOUND"`, `direction does not match`)
        assert.include(message, `"${repositoryIdOut}"`, `repository_id does not match`)
        assert.include(message, `"repository_status":"NEW"`, `repository_status does not match`)
        assert.include(message, `"transmission_status":"ERROR"`, `transmission_status does not match`)
        assert.include(message, `"originating_fax_number":"${originatingFaxNumber}"`, `originating_fax_number does not match first notification payload`)
        assert.include(message, `"Error rasterizing the provided fax document"`, `error does not match`)
  })

  it('C66918: Webhook > OUTBOUND message > Failed fax > Validate SUCCESS - Notification is sent to client endpoint @regression ', async function () {
    addContext(this, `job_id: ${jobId} \n`)
    addContext(this, `repository_id: ${repositoryIdOut} \n`)
    addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

    let searchPhrase; let payload; let result;
    let message;

    /* Verify the webhook notification was sent to the client endpoint */
    searchPhrase = `Client Webhook response`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Client Webhook response`)
    message = result.body.rawResponse.hits.hits[0]._source.message
    addContext(this, `${message} \n\n`)
    // Accept both 200 OK and 201 CREATED as valid successful webhook responses
    assert(message.includes('CREATED') || message.includes('OK'), `Expected webhook response to contain 'CREATED' or 'OK', but got: ${message}`);

    assert.include(result.body.rawResponse.hits.hits[0]._source.repository_id,`${repositoryIdOut}`,             `repository_id does not match`)
    assert.include(result.body.rawResponse.hits.hits[0]._source.subscription_id,`${outboundSubscriptionId}`,    `subscription_id does not match`)
    assert.include(result.body.rawResponse.hits.hits[0]._source.event_type,`FSTOR_OUTBOUND_FAX_ERROR`,         `event_type does not match`)
    assert.include(result.body.rawResponse.hits.hits[0]._source.direction,       `OUTBOUND`,                           `direction does not match`)

    /* Verify the notification was processed */
    searchPhrase = `Processed SQS message`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Processed SQS message`)
    message = result.body.rawResponse.hits.hits[0]._source.message
    subscriptionID = result.body.rawResponse.hits.hits[0]._source.subscription_id
    eventType = result.body.rawResponse.hits.hits[0]._source.event_type
    transmissionStatus = result.body.rawResponse.hits.hits[0]._source.transmission_status
    repositoryID = result.body.rawResponse.hits.hits[0]._source.repository_id
    direction = result.body.rawResponse.hits.hits[0]._source.direction
    addContext(this, message)
    assert.include(repositoryID,      `${repositoryIdOut}`,              `repository_id does not match`)
    assert.include(subscriptionID,      `${outboundSubscriptionId}`,      `subscription_id does not match`)
    assert.include(eventType,      `FSTOR_OUTBOUND_FAX_ERROR`,           `event_type does not match`)
    assert.include(direction,      `OUTBOUND`,                            `direction does not match`)
    assert.include(transmissionStatus,      `ERROR`,                     `transmission_status does not match`)   
  })

  it('C66918: EMAIL > OUTBOUND message > Failed fax > Validate SUCCESS - Email Notification is sent @regression', async function () {
    addContext(this, `job_id: ${jobId} \n`)
    addContext(this, `repository_id: ${repositoryIdOut} \n`)
    addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

    let searchPhrase; let payload; let result;
    let message;

    searchPhrase = `Sending email message with repository_id:`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-email")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert(result.body.rawResponse.hits.total >= 1, `Log not found for : Sending email message with repository_id`)
    message = result.body.rawResponse.hits.hits[0]._source.message
    subscriptionID = result.body.rawResponse.hits.hits[0]._source.subscription_id
    eventType = result.body.rawResponse.hits.hits[0]._source.event_type
    transmissionStatus = result.body.rawResponse.hits.hits[0]._source.transmission_status
    addContext(this, `${message} \n\n`)
    assert.include(message,      `repository_id: ${repositoryIdOut}`,              `repository_id does not match`)
    assert.include(subscriptionID,      `${outboundSubscriptionId}`,      `subscription_id does not match`)
    assert.include(eventType,      `FSTOR_OUTBOUND_FAX_ERROR`,           `event_type does not match`)
    assert.include(message,      `direction: OUTBOUND`,                            `direction does not match`)
    assert.include(transmissionStatus,      `ERROR`,                     `transmission_status does not match`)
    
    searchPhrase = `Processed SQS message`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-email")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payload}),
      300000,
      10000
    )
    assert(result.body.rawResponse.hits.total >= 1, `Log not found for : Processed SQS message`)
    message = result.body.rawResponse.hits.hits[0]._source.message
    subscriptionID = result.body.rawResponse.hits.hits[0]._source.subscription_id
    eventType = result.body.rawResponse.hits.hits[0]._source.event_type
    transmissionStatus = result.body.rawResponse.hits.hits[0]._source.transmission_status
    repositoryID = result.body.rawResponse.hits.hits[0]._source.repository_id
    direction = result.body.rawResponse.hits.hits[0]._source.direction
    addContext(this, message)
    assert.include(repositoryID,      `${repositoryIdOut}`,              `repository_id does not match`)
    assert.include(subscriptionID,      `${outboundSubscriptionId}`,      `subscription_id does not match`)
    assert.include(eventType,      `FSTOR_OUTBOUND_FAX_ERROR`,           `event_type does not match`)
    assert.include(direction,      `OUTBOUND`,                            `direction does not match`)
    assert.include(transmissionStatus,      `ERROR`,                     `transmission_status does not match`)    
  })
})
