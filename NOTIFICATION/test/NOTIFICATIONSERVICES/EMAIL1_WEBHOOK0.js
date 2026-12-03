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
// faxNumber (account DID) is populated at runtime by globalHooks; assigned inside before()
let faxNumber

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
 * Description  : Validate email notifications are sent when webhook notifications are disabled
 * JIRA Tickets : FREAPI-11
 * Testrail IDs : C51038, C51038
* */

describe ('Validate email notifications are sent when webhook notifications are disabled ', () => {
    let jobId
    let correlationIdIn; let repositoryIdIn;
    let correlationIdOut; let repositoryIdOut;
    let resultIn; let resultOut;
    let outboundSubscriptionId
    let inboundSubscriptionId
    let notifyoffwebhook
    
    before(async () => {
      faxNumber = config.get('account_details.did')  // read at runtime (populated by globalHooks)
      inboundSubscriptionId = config.get('account_details.inbound_subscription_id')
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
      notifyoffwebhook = { "attribute_name": "webhook_notifications_enabled", "new_value": false}
      await acs.patchSubscriptionGenericAttributes({subscriptionId: config.get('account_details.outbound_subscription_id'), reqPayload: notifyoffwebhook})
      await acs.patchSubscriptionGenericAttributes({subscriptionId: config.get('account_details.inbound_subscription_id'), reqPayload: notifyoffwebhook})
      /* Update Outbound TSID for tracing fax */
      const tsidNew = `testO${ random(10000, 99999) }`
      /* Send Fax from IRIS */
      console.log("***** Send Fax from IRIS API *****")
      faxMetadata.job_data.originator.subscription_id = outboundSubscriptionId
      faxMetadata.job_data.originator.tsid = tsidNew
      faxMetadata.job_data.originator.caller_id = faxNumber
      faxMetadata.job_data.fax_recipient.fax_number = faxNumber
      faxMetadata.job_data.fax_recipient.cover_page.subject = "Testing QA Auto Notification"
      faxMetadata.job_data.fax_recipient.cover_page.message = "Email notifications enabled Webhook disabled"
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
      assert.isAbove(result3.body.rawResponse.hits.total, 0, "No logs found with tracing CSID on ecfax-inbound-freeswitch-controller")
      repositoryIdIn = result3.body.rawResponse.hits.hits[0]._source.repository_id
      correlationIdIn = result3.body.rawResponse.hits.hits[0]._source.correlation_id
      console.log(`inbound repository_id: ${repositoryIdIn}`)
      console.log(`inbound correlation_id: ${correlationIdIn}`)


      /* Check Poller Logs for Inbound Notification */
      const searchPhraseIn = `Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`
      const payloadIn = opensearchFilter.returnLogs(repositoryIdIn, searchPhraseIn, "notify-poller")
      resultIn = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payloadIn}),
        300000,
        10000
      )
      assert.isAbove(resultIn.body.rawResponse.hits.total, 0, `Log not found for : Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`)


    /* Check Poller Logs for Outbound Notification */
      const searchPhraseOut = `Summary of notification configuration for subscriptionId: ${outboundSubscriptionId}`
      const payloadOut = opensearchFilter.returnLogs(repositoryIdOut, searchPhraseOut, "notify-poller")
      resultOut = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payloadOut}),
        300000,
        10000
      )
      assert.isAbove(resultOut.body.rawResponse.hits.total, 0, `Log not found for : Summary of notification configuration for subscriptionId: ${outboundSubscriptionId}`)
    })

    it('C51038: Validate SUCCESS - Email Notification is Sent for INBOUND - Webhook Notification is INACTIVE @regression ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n`)
      addContext(this, resultIn.body.rawResponse.hits.hits[0]._source.message)
      assert.include(resultIn.body.rawResponse.hits.hits[0]._source.message, `WEBHOOK=0`)
      const summaryIn = resultIn.body.rawResponse.hits.hits[0]._source.message
      const emailMatchIn = summaryIn.match(/EMAIL=(\d+)/)
      assert.isNotNull(emailMatchIn, `EMAIL count not found in summary: ${summaryIn}`)
      assert.isAtLeast(parseInt(emailMatchIn[1], 10), 1, `EMAIL count should be at least 1`)
    })

    it('C51039: Validate SUCCESS - Email Notification is Sent for OUTBOUND - Webhook Notification is INACTIVE @regression', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n`)
      addContext(this, resultOut.body.rawResponse.hits.hits[0]._source.message)
      assert.include(resultOut.body.rawResponse.hits.hits[0]._source.message, `WEBHOOK=0`)
      const summaryOut = resultOut.body.rawResponse.hits.hits[0]._source.message
      const emailMatchOut = summaryOut.match(/EMAIL=(\d+)/)
      assert.isNotNull(emailMatchOut, `EMAIL count not found in summary: ${summaryOut}`)
      assert.isAtLeast(parseInt(emailMatchOut[1], 10), 1, `EMAIL count should be at least 1`)
    })
    after(async () => {
          notifyoffwebhook = { "attribute_name": "webhook_notifications_enabled", "new_value": true}
          await acs.patchSubscriptionGenericAttributes({subscriptionId: config.get('account_details.outbound_subscription_id'), reqPayload: notifyoffwebhook})
          await acs.patchSubscriptionGenericAttributes({subscriptionId: config.get('account_details.inbound_subscription_id'), reqPayload: notifyoffwebhook})
          })
})