/* eslint-disable prefer-destructuring */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
 * */
const { config, assert, addContext } = require('../../helpers/common_libs')
const { pollJobStatus, waitUntil, pollOpenSearchLogs } = require('../../helpers/utils')
const IRIS = require('../../helpers/apis/IRIS')

const iris = new IRIS()
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')

/**
 * set Test Data account details into constant variables
 * */
// Read inside before() - globalHooks populates account_details.did in beforeAll,
// which runs after this module is required.
let faxNumber


describe ('E02 > Invalid file type error > Validate Notifications  ', () => {
  let jobId
  let correlationIdOut;
  let repositoryIdOut
  // let accountId
  let outboundServicekey
  let outboundSubscriptionId
  // let defaultOriginatingDid
  // let email

  before(async () => {
    faxNumber = config.get('account_details.did')
    // accountId = config.get('account_details.account_id')
    outboundServicekey = config.get('account_details.outbound_servicekey')
    outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
    // defaultOriginatingDid = config.get('account_details.caller_id')
    // email = config.get('account_details.email')
    /* Send Fax from IRIS */
    console.log("***** Send Fax from IRIS API *****")
    const faxMetadata = {
      "workflow_name": "ecfax-send",
      "job_data": {
        "originator": {
          "service_key": outboundServicekey.toString()
        },
        "fax_recipient": {
          "name": "Consensus Global LLC Inc.",
          "company": "Consensus Cloud Solutions  ",
          "fax_number": faxNumber
        },
        "fax_documents": [
          "iris_outbound.json"
        ]
      }
    }
    const sendFile = [
      {
        name: 'file',
        path: `${process.cwd()}/helpers/datasources/iris_outbound.json`
      }
    ]
    const result = await iris.postFax({
      reqPayload: faxMetadata, attachFiles: sendFile
    })
    jobId = result.body.job_id
    // console.log(`jobId: ${jobId}`)


    /* Wait till IRIS send-fs event is complete (allow failure) */
    console.log("***** Polling for IRIS send-fs to complete (expecting failure)... *****")
    await pollJobStatus(() => iris.getJob({jobId}), 600000, 10000, true)
  })

  it('C67427: Validate description of failure Notification for invalid file type @regression ', async function() {
    addContext(this, `job_id: ${jobId} \n`)

    /* Poll until send_error_status is populated (written when send-fs fails) */
    const resultIris = await pollJobStatus(
      () => iris.getJob({ jobId }),
      300000,
      10000
    )
    /* Obtain outbound repository_id and correlation_id from Inbound logs */
    repositoryIdOut = resultIris.body.metadata.send_fstor.repository_id
    correlationIdOut = resultIris.body.metadata.correlation_id
    console.log(`outbound repository_id: ${repositoryIdOut}`)
    console.log(`outbound correlation_id: ${correlationIdOut}`)
    addContext(this, `repository_id: ${repositoryIdOut} \n`)
    addContext(this, `correlation_id: ${correlationIdOut} \n\n`)
    assert.isDefined(resultIris.body.metadata.send_error_status, 'send_error_status not present in job metadata')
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
      () => opensearch.getMessagesDashboard({ queryBody: payload }),
      300000,
      10000
    )
    assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"EMAIL":{"notify_id":`)
    message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
      addContext(this, message)
      assert.include(message,`"repository_id":"${repositoryIdOut}"`,`fax_id does not match`)
      assert.include(message,`"subscription_id":"${outboundSubscriptionId}"`,`subscription_id does not match`)
      assert.include(message,`"Unsupported attachment file type"`,`event_type does not match`)
      assert.include(message,`"fax_direction":"OUTBOUND"`,`direction does not match`)
      assert.include(message,`"transmission_status":"ERROR"`,`transmission_status does not match`)

    searchPhrase = `Processed SQS message`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({ queryBody: payload }),
      300000,
      10000
    )
    assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"WEBHOOK":{"notify_id":`)
    message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
      addContext(this, message)
      assert.include(message,`"repository_id":"${repositoryIdOut}"`,`fax_id does not match`)
      assert.include(message,`"subscription_id":"${outboundSubscriptionId}"`,`subscription_id does not match`)
      assert.include(message,`"Unsupported attachment file type"`,`event_type does not match`)
      assert.include(message,`"fax_direction":"OUTBOUND"`,`direction does not match`)
      assert.include(message,`"transmission_status":"ERROR"`,`transmission_status does not match`)

    addContext(this, `job_id: ${jobId} \n`)
    addContext(this, `repository_id: ${repositoryIdOut} \n`)
    addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

    let webhookSearchPhrase; let payloadWebhook; let resultWebhook;
    let messageWebhook;

    webhookSearchPhrase = `Processing SQS message from: ecfax-webhook-notify`
    payloadWebhook = opensearchFilter.returnLogs(repositoryIdOut, webhookSearchPhrase, "notify-worker-webhook")
    resultWebhook = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadWebhook}),
      60000,
      5000
    )
    assert.equal(resultWebhook.body.rawResponse.hits.total, 1, `Log not found for : Webhook successfully called`)
    messageWebhook = resultWebhook.body.rawResponse.hits.hits[0]._source
    addContext(this, `${messageWebhook} \n\n`)
    assert.include(messageWebhook.repository_id,`${repositoryIdOut}`,`repository_id does not match`)
    assert.include(messageWebhook.subscription_id,`${outboundSubscriptionId}`,`subscription_id does not match`)
    assert.include(messageWebhook.event_type,`FSTOR_OUTBOUND_FAX_ERROR`,`event_type does not match`)
    assert.include(messageWebhook.direction,`OUTBOUND`,`direction does not match`)
    assert.include(messageWebhook.transmission_status,`ERROR`,`transmission_status does not match`)

    webhookSearchPhrase = `Processed SQS message`
    payloadWebhook = opensearchFilter.returnLogs(repositoryIdOut, webhookSearchPhrase, "notify-worker-webhook")
    resultWebhook = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadWebhook}),
      60000,
      5000
    )
    assert.equal(resultWebhook.body.rawResponse.hits.total, 1, `Log not found for : Processed SQS message`)
    addContext(this, resultWebhook.body.rawResponse.hits.hits[0]._source.message)

    webhookSearchPhrase = `Processed SQS message`
    payloadWebhook = opensearchFilter.returnLogs(repositoryIdOut, webhookSearchPhrase, "notify-worker-webhook")
    resultWebhook = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadWebhook}),
      60000,
      5000
    )
    assert.equal(resultWebhook.body.rawResponse.hits.total, 1, `Log not found for : Updated notification status in dynamodb`)
    messageWebhook = resultWebhook.body.rawResponse.hits.hits[0]._source
    addContext(this, `\n\n ${messageWebhook}`)
    assert.include(messageWebhook.repository_id,`${repositoryIdOut}`,`repository_id does not match`)
    assert.include(messageWebhook.subscription_id,`${outboundSubscriptionId}`,`subscription_id does not match`)
    assert.include(messageWebhook.event_type,`FSTOR_OUTBOUND_FAX_ERROR`,`event_type does not match`)
    assert.include(messageWebhook.direction,`OUTBOUND`,`direction does not match`)
    assert.include(messageWebhook.transmission_status,`ERROR`,`transmission_status does not match`)

    let emailSearchPhrase; let payloadEmail; let resultEmail;
    let messageEmail;

    emailSearchPhrase = `Sending email message with repository_id`
    payloadEmail = opensearchFilter.returnLogs(repositoryIdOut, emailSearchPhrase, "notify-worker-email")
    resultEmail = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadEmail}),
      60000,
      5000
    )
    assert(resultEmail.body.rawResponse.hits.total >= 1, `Log not found for : Sending email message with repository_id`)
    messageEmail = resultEmail.body.rawResponse.hits.hits[0]._source.message
    addContext(this, `${messageEmail} \n\n`)
    assert.include(messageEmail,      `repository_id: ${repositoryIdOut}`,              `repository_id does not match`)
    assert.include(messageEmail,`destination_fax_number: ${faxNumber}`,`destination_fax_number does not match`)
    assert.include(messageEmail,      `direction: OUTBOUND`,                            `direction does not match`)
    assert.include(messageEmail,`destination: ${config.get('account_details.email_address')}`)

    emailSearchPhrase = `Processed SQS message`
    payloadEmail = opensearchFilter.returnLogs(repositoryIdOut, emailSearchPhrase, "notify-worker-email")
    resultEmail = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadEmail}),
      60000,
      5000
    )
    assert(resultEmail.body.rawResponse.hits.total >= 1, `Log not found for : Processed SQS message`)
    messageEmail = resultEmail.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
    addContext(this, messageEmail)
    assert.include(messageEmail,`"repository_id":"${repositoryIdOut}"`,`fax_id does not match`)
    assert.include(messageEmail,`"subscription_id":"${outboundSubscriptionId}"`,`subscription_id does not match`)
    assert.include(messageEmail,`FSTOR_OUTBOUND_FAX_ERROR`,`event_type does not match`)
    assert.include(messageEmail,`OUTBOUND`,`direction does not match`)
    assert.include(messageEmail,`ERROR`,`transmission_status does not match`)
  })
})

describe ('E44 > Invalid DID > Validate Notifications  ', () => {
  let jobId
  let correlationIdOut;
  let repositoryIdOut
  let accountId
  let outboundServicekey
  let outboundSubscriptionId
  let completedJobResult  // store result from before() to reuse in it()

  before(async () => {
    faxNumber = config.get('account_details.did')
    accountId = config.get('account_details.account_id')
    outboundServicekey = config.get('account_details.outbound_servicekey')
    outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
    /* Send Fax from IRIS */
    console.log("***** Send Fax from IRIS API *****")
    const faxMetadata = {
      "workflow_name": "ecfax-send",
      "job_data": {
        "originator": {
          "service_key": outboundServicekey.toString()
        },
        "fax_recipient": {
          "name": "Consensus Global LLC Inc.",
          "company": "Consensus Cloud Solutions  ",
          "fax_number": '123456789'
        },
        "fax_documents": [
          "Sendfile_PDF_001Pages.pdf"
        ],
        "retry_policy": {
            "interval_sec": 20,
            "max_retry": 5,
            "max_retry_connect": 3,
            "max_retry_noconnect": 2,
            "retry_page_policy": "RESUME"
          }
      }
    }
    const sendFile = [
      {
        name: 'file',
        path: `${process.cwd()}/helpers/datasources/Sendfile_PDF_001Pages.pdf`
      }
    ]
    const result = await iris.postFax({ reqPayload: faxMetadata, attachFiles: sendFile })
    jobId = result.body.job_id

    /* Wait till IRIS send-fs event is complete (allow failure) - needs longer timeout for retries */
    console.log("***** Polling for IRIS send-fs to complete (expecting failure)... *****")
    completedJobResult = await pollJobStatus(() => iris.getJob({jobId}), 600000, 10000, true)
    
    // Verify job reached COMPLETE state
    if (completedJobResult.body.status.activity_state !== 'COMPLETE' ||
        completedJobResult.body.status.workflow_state !== 'COMPLETE') {
      throw new Error(
        `Job ${jobId} did not reach COMPLETE state. ` +
        `activity=${completedJobResult.body.status.activity_state} workflow=${completedJobResult.body.status.workflow_state}`
      );
    }

    // Verify send_error_status is populated before proceeding to tests
    if (!completedJobResult.body.metadata || !completedJobResult.body.metadata.send_error_status) {
      throw new Error(
        `Job ${jobId} completed but send_error_status not populated. ` +
        `Job status: ${JSON.stringify(completedJobResult.body.status)}. ` +
        `fax_status_code: ${completedJobResult.body.metadata?.fssend?.fax_status_code}`
      );
    }

    // Extract IDs in before() so they're available for all it() blocks
    repositoryIdOut = completedJobResult.body.metadata.send_fstor.repository_id;
    correlationIdOut = completedJobResult.body.metadata.correlation_id;
    console.log(`outbound repository_id: ${repositoryIdOut}`);
    console.log(`outbound correlation_id: ${correlationIdOut}`);
  })

  it('C66605: Validate description of failure Notification for invalid DID @regression @smoke ', async function() {
    addContext(this, `job_id: ${jobId} \n`)

    /* Poll until send_error_status is populated (written when send-fs fails) */
    const resultIris = await pollJobStatus(
      () => iris.getJob({ jobId }),
      300000,
      10000
    )
    /* Obtain outbound repository_id and correlation_id from Inbound logs */
    repositoryIdOut = resultIris.body.metadata.send_fstor.repository_id
    correlationIdOut = resultIris.body.metadata.correlation_id
    console.log(`outbound repository_id: ${repositoryIdOut}`)
    console.log(`outbound correlation_id: ${correlationIdOut}`)
    addContext(this, `repository_id: ${repositoryIdOut} \n`)
    addContext(this, `correlation_id: ${correlationIdOut} \n\n`)
    assert.isDefined(resultIris.body.metadata.send_error_status, 'send_error_status not present in job metadata')
    assert.equal(resultIris.body.metadata.send_error_status.status, "E44")
    assert.equal(resultIris.body.metadata.send_error_status.description, "No response to RR after three tries")
    assert.equal(resultIris.body.metadata.send_error_status.send_error_type, "CONNECTION")

    /* Derive the originating fax number this fax actually used from its own
     * IRIS metadata rather than the account_details.caller_id config fallback,
     * which does not match what IRIS stamps when the fax is sent by service_key
     * (no explicit caller_id) and varies by environment. */
    const meta = resultIris.body.metadata || {}
    const irisOriginatingNumber =
      (meta.disposition && meta.disposition.fax_summary && (meta.disposition.fax_summary.from_number || meta.disposition.fax_summary.caller_id))
      || (meta.send_properties && meta.send_properties.caller_id)
    console.log(`originating fax number (from IRIS metadata, may be absent): ${irisOriginatingNumber}`)

    /* Wait for logs to propagate to OpenSearch */
    console.log("***** Polling for logs to appear in OpenSearch... *****")
    
    let searchPhrase;
    let payload;
    let result;
    let message;

    searchPhrase = `Processed SQS message`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
    
    result = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({ queryBody: payload }),
      300000,
      10000
    );
    
    assert(result.body.rawResponse.hits.total >=1, `Log not found for : Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"EMAIL":{"notify_id":`)
    message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
    addContext(this, `${message} \n\n`)
    assert.include(message, `"${accountId}"`, `account_id does not match`)
    assert.include(message, `"${outboundSubscriptionId}"`, `subscription_id does not match`)
    assert.include(message, `"fax_direction":"OUTBOUND"`, `direction does not match`)
    assert.include(message, `"${repositoryIdOut}"`, `repository_id does not match`)
    assert.include(message, `"repository_status":"STORED"`, `repository_status does not match`)
    assert.include(message, `"transmission_status":"ERROR"`, `transmission_status does not match`)
    /* Failed jobs may carry no originating number in IRIS metadata; fall back to requiring a numeric
     * value in the payload, then the same value in the following payload. */
    const originatingMatch = message.match(/"originating_fax_number":"(\d+)"/)
    assert.isNotNull(originatingMatch, `originating_fax_number missing or not numeric`)
    const originatingFaxNumber = originatingMatch[1]
    if (irisOriginatingNumber) {
      assert.equal(originatingFaxNumber, String(irisOriginatingNumber), `originating_fax_number does not match IRIS job metadata`)
    }
    assert.include(message, `"No response to RR after three tries"`, `error does not match`)

    searchPhrase = `Processed SQS message`
    payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
    // Poller emits a Processed SQS message per notify channel; these can index at
    // slightly different times, so poll rather than issue a single query.
    result = await waitUntil(async () => {
      const res = await opensearch.getMessagesDashboard({ queryBody: payload })
      if (res.body.rawResponse.hits.total >= 1) {
        return res;
      }
      throw new Error('Logs not yet available in OpenSearch');
    }, 120000, 10000);
    assert(result.body.rawResponse.hits.total >=1, `Log not found for : Processed SQS message (notify-poller)`)
    message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
    addContext(this, `${message} \n\n`)
    assert.include(message, `"${accountId}"`, `account_id does not match`)
    assert.include(message, `"${outboundSubscriptionId}"`, `subscription_id does not match`)
    assert.include(message, `"fax_direction":"OUTBOUND"`, `direction does not match`)
    assert.include(message, `"${repositoryIdOut}"`, `repository_id does not match`)
    assert.include(message, `"repository_status":"STORED"`, `repository_status does not match`)
    assert.include(message, `"transmission_status":"ERROR"`, `transmission_status does not match`)
    assert.include(message, `"originating_fax_number":"${originatingFaxNumber}"`, `originating_fax_number does not match first notification payload`)
    assert.include(message, `"No response to RR after three tries"`, `error does not match`)

    addContext(this, `job_id: ${jobId} \n`)
    addContext(this, `repository_id: ${repositoryIdOut} \n`)
    addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

    let webhookSearchPhrase; let payloadWebhook; let resultWebhook;
    let messageWebhook;

    webhookSearchPhrase = `Client Webhook response`
    payloadWebhook = opensearchFilter.returnLogs(repositoryIdOut, webhookSearchPhrase, "notify-worker-webhook")
    // The webhook worker runs after the poller publishes to SNS, so its logs land in
    // OpenSearch later. Poll instead of a single query that may run before indexing.
    resultWebhook = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadWebhook}),
      300000,
      10000
    )
    assert(resultWebhook.body.rawResponse.hits.total >=1, `Log not found for : Client Webhook response`)
    messageWebhook = resultWebhook.body.rawResponse.hits.hits[0]._source.message
    addContext(this, `${messageWebhook} \n\n`)

    assert.include(resultWebhook.body.rawResponse.hits.hits[0]._source.repository_id,`${repositoryIdOut}`,             `repository_id does not match`)
    assert.include(resultWebhook.body.rawResponse.hits.hits[0]._source.subscription_id,`${outboundSubscriptionId}`,    `subscription_id does not match`)
    assert.include(resultWebhook.body.rawResponse.hits.hits[0]._source.event_type,`FSTOR_OUTBOUND_FAX_ERROR`,         `event_type does not match`)
    assert.include(resultWebhook.body.rawResponse.hits.hits[0]._source.direction,       `OUTBOUND`,                           `direction does not match`)
    assert.include(resultWebhook.body.rawResponse.hits.hits[0]._source.transmission_status,`ERROR`)

    webhookSearchPhrase = `Processed SQS message`
    payloadWebhook = opensearchFilter.returnLogs(repositoryIdOut, webhookSearchPhrase, "notify-worker-webhook")
    resultWebhook = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadWebhook}),
      300000,
      10000
    )
    assert(resultWebhook.body.rawResponse.hits.total >=1, `Log not found for : Processed SQS message`)
    addContext(this, resultWebhook.body.rawResponse.hits.hits[0]._source.message)

    webhookSearchPhrase = `Processed SQS message`
    payloadWebhook = opensearchFilter.returnLogs(repositoryIdOut, webhookSearchPhrase, "notify-worker-webhook")
    resultWebhook = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadWebhook}),
      300000,
      10000
    )
    assert(resultWebhook.body.rawResponse.hits.total >=1, `Log not found for : Processed SQS message`)
    messageWebhook = resultWebhook.body.rawResponse.hits.hits[0]._source.message
    addContext(this, `\n\n ${messageWebhook}`)
    assert.include(resultWebhook.body.rawResponse.hits.hits[0]._source.repository_id,`${repositoryIdOut}`,             `repository_id does not match`)
    assert.include(resultWebhook.body.rawResponse.hits.hits[0]._source.subscription_id,`${outboundSubscriptionId}`,    `subscription_id does not match`)
    assert.include(resultWebhook.body.rawResponse.hits.hits[0]._source.event_type,`FSTOR_OUTBOUND_FAX_ERROR`,         `event_type does not match`)
    assert.include(resultWebhook.body.rawResponse.hits.hits[0]._source.direction,       `OUTBOUND`,                           `direction does not match`)
    assert.include(resultWebhook.body.rawResponse.hits.hits[0]._source.transmission_status,'ERROR')

    let emailSearchPhrase; let payloadEmail; let resultEmail;
    let messageEmail;

    emailSearchPhrase = `Sending email message with repository_id`
    payloadEmail = opensearchFilter.returnLogs(repositoryIdOut, emailSearchPhrase, "notify-worker-email")
    // The email worker is a separate worker with its own timing; poll for its log.
    resultEmail = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadEmail}),
      300000,
      10000
    )
    assert(resultEmail.body.rawResponse.hits.total >=1, `Log not found for : Sending email message with repository_id`)
    messageEmail = resultEmail.body.rawResponse.hits.hits[0]._source.message
    addContext(this, `${messageEmail} \n\n`)
    assert.include(messageEmail,      `repository_id: ${repositoryIdOut}`,             `repository_id does not match`)
    assert.include(messageEmail,      `destination_fax_number: 123456789`,     `destination_fax_number does not match`)
    assert.include(messageEmail,      `direction: OUTBOUND`,                           `direction does not match`)
    assert.include(messageEmail,      `destination: ${config.get('account_details.email_address')}`)

    emailSearchPhrase = `Processed SQS message`
    payloadEmail = opensearchFilter.returnLogs(repositoryIdOut, emailSearchPhrase, "notify-worker-email")
    resultEmail = await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({queryBody: payloadEmail}),
      300000,
      10000
    )
    assert(resultEmail.body.rawResponse.hits.total >=1, `Log for not for : Updated notification status in dynamodb`)
    messageEmail = resultEmail.body.rawResponse.hits.hits[0]._source["trace.sqs.payload"]
    addContext(this, messageEmail)
    assert.include(messageEmail,`${repositoryIdOut}`,             `repository_id does not match`)
    assert.include(messageEmail,`${outboundSubscriptionId}`,    `subscription_id does not match`)
    assert.include(messageEmail,`FSTOR_OUTBOUND_FAX_ERROR`,         `event_type does not match`)
    assert.include(messageEmail,       `OUTBOUND`,                           `direction does not match`)
    assert.include(messageEmail,`ERROR`, 'error missing')
    assert.include(messageEmail,` ${config.get('account_details.email_address')}`, 'email does not match')

  })
})
