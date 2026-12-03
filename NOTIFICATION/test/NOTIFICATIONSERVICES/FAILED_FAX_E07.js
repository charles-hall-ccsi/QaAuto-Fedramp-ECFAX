/* eslint-disable prefer-destructuring */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */
const { config, assert, addContext } = require('../../helpers/common_libs')
const { pollJobStatus, pollOpenSearchLogs } = require('../../helpers/utils')
const IRIS = require('../../helpers/apis/IRIS')

const iris = new IRIS()
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')

/**
 * set Test Data account details into constant variables
* */


/**
 * Description  : E07 - Rasterization error > Validate Notifications
 * JIRA Tickets : FREAPI-577, FREAPI-799
 * Testrail IDs : C58968
* */
describe ('Rasterization error > Validate Notifications ', () => {
    let jobId
    let correlationIdOut; let repositoryIdOut
    let accountId
    let outboundServicekey
    let outboundSubscriptionId
    let faxNumber
    
    before(async () => {
       accountId = config.get('account_details.account_id')
       outboundServicekey = config.get('account_details.outbound_servicekey')
       outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
       faxNumber = config.get('account_details.did')
      /* Send Fax from IRIS */
      console.log("***** Send Fax from IRIS API *****")
      const faxMetadata = {
        "workflow_name": "ecfax-send",
        "job_data":{
           "originator":{
              "service_key":outboundServicekey.toString()
            },
           "fax_recipient":{
              "name":"Consensus Global LLC Inc.",
              "company":"Consensus Cloud Solutions  ",
              "fax_number":faxNumber
            },
           "fax_documents" : [
              "Sendfile_PDF_000Pages.pdf"
            ]
        }
      }
      const sendFile = [
        {
          name: 'file',
          path: `${process.cwd()}/helpers/datasources/Sendfile_PDF_000Pages.pdf`
        }
      ]
      const result = await iris.postFax({ reqPayload: faxMetadata, attachFiles: sendFile })
      jobId = result.body.job_id
      console.log(`jobId: ${jobId}`)

      /* Wait till IRIS send-fs event is complete and successful */
      console.log("***** Polling for IRIS send-fs to complete... *****")
      const jobResult = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000, true)

      /* Obtain outbound repository_id and correlation_id so all it() blocks have them,
         regardless of which tests run under a given filter */
      repositoryIdOut = jobResult.body.metadata.send_fstor.repository_id
      correlationIdOut = jobResult.body.metadata.correlation_id
      console.log(`outbound repository_id: ${repositoryIdOut}`)
      console.log(`outbound correlation_id: ${correlationIdOut}`)
    })
      
    // Previous error code was E07
    it('C58968: Validate description of failure Notification for RAST failure @regression @smoke', async function () {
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

      /* Wait for logs to propagate to OpenSearch */
      console.log("***** Waiting for logs to propagate to OpenSearch... *****")

      let searchPhrase; let payload; let result
      let message;

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"EMAIL":`)
      message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
      addContext(this, `${message} \n\n`)
      assert.include(message,      `"${accountId}"`,                         `account_id does not match`)
      assert.include(message,      `"${outboundSubscriptionId}"`,       `subscription_id does not match`)
      assert.include(message,      `"${repositoryIdOut}"`,                `repository_id does not match`)
      assert.include(message,      `"NEW"`,                           `repository_status does not match`)
      assert.include(message,      `"ERROR"`,                       `transmission_status does not match`)
      assert.include(message,      `"fax_direction":"OUTBOUND"`,                              `direction does not match`)
      /* The originating number is stamped by IRIS when the fax is sent by service_key (no explicit
         caller_id) and differs from the account_details.caller_id config fallback. Use the IRIS job
         metadata when it carries it (E07 fails early, so it may not); otherwise require a numeric
         value in the EMAIL payload and the same value in the WEBHOOK payload. */
      const meta = resultIris.body.metadata || {}
      const irisOriginatingNumber =
        (meta.disposition && meta.disposition.fax_summary && (meta.disposition.fax_summary.from_number || meta.disposition.fax_summary.caller_id))
        || (meta.send_properties && meta.send_properties.caller_id)
      const originatingMatch = message.match(/"originating_fax_number":"(\d+)"/)
      assert.isNotNull(originatingMatch, `originating_fax_number missing or not numeric`)
      const originatingFaxNumber = originatingMatch[1]
      if (irisOriginatingNumber) {
        assert.equal(originatingFaxNumber, String(irisOriginatingNumber), `originating_fax_number does not match IRIS job metadata`)
      }

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"WEBHOOK":`)
      message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
      addContext(this, message)
      assert.include(message,      `"${accountId}"`,                         `account_id does not match`)
      assert.include(message,      `"${outboundSubscriptionId}"`,       `subscription_id does not match`)
      assert.include(message,      `"${repositoryIdOut}"`,                `repository_id does not match`)
      assert.include(message,      `"NEW"`,                           `repository_status does not match`)
      assert.include(message,      `"ERROR"`,                       `transmission_status does not match`)
      assert.include(message,      `"fax_direction":"OUTBOUND"`,                              `direction does not match`)
      assert.include(message,      `"originating_fax_number":"${originatingFaxNumber}"`, `originating_fax_number does not match first notification payload`)
    })

    it('C45399: Webhook > OUTBOUND message > Failed fax > Validate SUCCESS - Notification is sent to client endpoint @regression ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

      let searchPhrase; let payload; let result; 
      let message;

      /* Verify the webhook notification was sent to the client endpoint (Client Webhook response log) */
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

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Processed SQS message`)
      message = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, `\n\n ${message}`)
      assert.include(message,      `Processed SQS message`,                                   `status: Processed SQS message not present`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.repository_id,`${repositoryIdOut}`,             `repository_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.subscription_id,`${outboundSubscriptionId}`,    `subscription_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.event_type,`FSTOR_OUTBOUND_FAX_ERROR`,         `event_type does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.direction,       `OUTBOUND`,                           `direction does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.transmission_status,`ERROR`)
    })

    it('C47481:	EMAIL > OUTBOUND message > Failed fax > Validate SUCCESS - Email Notification is sent @regression', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

      let searchPhrase; let payload; let result; 
      let message;

      searchPhrase = `Sending email message with repository_id`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-email")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert(result.body.rawResponse.hits.total >= 1, `Log not found for : Sending email message with repository_id`)
      message = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, `${message} \n\n`)
      assert.include(message,`repository_id: ${repositoryIdOut}`,`repository_id does not match`)
      assert.include(message,`destination_fax_number: ${faxNumber}`,`destination_fax_number does not match`)
      assert.include(message,`direction: OUTBOUND`,`direction does not match`)
      assert.include(message,`destination: ${config.get('account_details.email_address')}`)

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-email")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert(result.body.rawResponse.hits.total >= 1, `Log not found for : Processed SQS message`)
      message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
      addContext(this, message)
      assert.include(message,`"repository_id":"${repositoryIdOut}"`,`fax_id does not match`)
      assert.include(message,`"subscription_id":"${outboundSubscriptionId}"`,`subscription_id does not match`)
      assert.include(message,`"event_type":"FSTOR_OUTBOUND_FAX_ERROR"`,`event_type does not match`)
      assert.include(message,`"direction":"OUTBOUND"`,`direction does not match`)
      assert.include(message,`"transmission_status":"ERROR"`,`transmission_status does not match`)
    })
})
