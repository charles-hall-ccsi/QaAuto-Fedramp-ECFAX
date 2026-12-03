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
// Read inside before() - globalHooks populates account_details.did in beforeAll,
// which runs after this module is required.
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
 * Description  : Validate email and webhook notifications are not sent when disabled
 * JIRA Tickets : FREAPI-668
 * Testrail IDs : C59021, C59022, C59557, C59559
* */

describe ('Validate email and webhook notifications are not sent when disabled ', () => {
    let jobId
    let correlationIdIn; let repositoryIdIn;
    let correlationIdOut; let repositoryIdOut;
    let resultIn; let resultOut;
    let notifyoffwebhook;
    let notifyemailoff;
    
    before(async () => {
      faxNumber = config.get('account_details.did')
      /* Update Outbound TSID for tracing fax */
      const tsidNew = `testO${ random(10000, 99999) }`
      /* Send Fax from IRIS */
      console.log("***** Send Fax from IRIS API *****")
      faxMetadata.job_data.originator.subscription_id = config.get('account_details.outbound_subscription_id')
      faxMetadata.job_data.originator.tsid = tsidNew
      faxMetadata.job_data.originator.caller_id = faxNumber
      faxMetadata.job_data.fax_recipient.fax_number = faxNumber
      faxMetadata.job_data.fax_recipient.cover_page.subject = "Testing QA Auto Notification"
      faxMetadata.job_data.fax_recipient.cover_page.message = "No notifications enabled"
      faxMetadata.job_data.fax_documents = ["Sendfile_PDF_001Pages.pdf"]
      notifyoffwebhook = { "attribute_name": "webhook_notifications_enabled", "new_value": false}
      notifyemailoff = { "attribute_name": "email_notifications_enabled", "new_value": false }
      await acs.patchSubscriptionGenericAttributes({subscriptionId: config.get('account_details.outbound_subscription_id'), reqPayload: notifyoffwebhook})
      await acs.patchSubscriptionGenericAttributes({subscriptionId: config.get('account_details.outbound_subscription_id'), reqPayload: notifyemailoff})
      await acs.patchSubscriptionGenericAttributes({subscriptionId: config.get('account_details.inbound_subscription_id'), reqPayload: notifyoffwebhook})
      await acs.patchSubscriptionGenericAttributes({subscriptionId: config.get('account_details.inbound_subscription_id'), reqPayload: notifyemailoff})
      const result = await iris.postFax({ reqPayload: faxMetadata, attachFiles: sendFile })
      jobId = result.body.job_id
      console.log(`jobId: ${jobId}`)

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
      const searchPhraseIn = `Inbound fax notifications are not configured for repositoryId: ${repositoryIdIn} and subscriptionId: ${config.get('account_details.inbound_subscription_id')}`
      const payloadIn = opensearchFilter.returnLogs(repositoryIdIn, searchPhraseIn, "notify-poller")
      resultIn = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payloadIn}),
        300000,
        10000
      )

      /* Check Poller Logs for Outbound Notification */
      const searchPhraseOut = `Outbound fax notifications are not configured for repositoryId: ${repositoryIdOut} and subscriptionId: ${config.get('account_details.outbound_subscription_id')}`
      const payloadOut = opensearchFilter.returnLogs(repositoryIdOut, searchPhraseOut, "notify-poller")
      resultOut = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payloadOut}),
        300000,
        10000
      )
    })

    it('C59021: ACS > Set subscription attributes email_notification_enabled = false for Inbound > Sendfax > Validate INBOUND Notifications are not Triggered @regression ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n`)
      assert.equal(resultIn.body.rawResponse.hits.total, 1, `Log not found for : Inbound fax notifications are not configured`)
      addContext(this, resultIn.body.rawResponse.hits.hits[0]._source.message)
    })

    it('C59557: ACS > Set subscription attributes webhook_notification_enabled = false for Inbound > Sendfax > Validate INBOUND Notifications are not Triggered @regression ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n`)
      assert(resultIn.body.rawResponse.hits.total >=1, `Log not found for : Inbound fax notifications are not configured`)
      addContext(this, resultIn.body.rawResponse.hits.hits[0]._source.message)
    })

    it('C59022: ACS > Set subscription attributes email_notification_enabled = false for Outbound > Sendfax > Validate OUTBOUND Notifications are Not Triggered @regression', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n`)
      assert.equal(resultOut.body.rawResponse.hits.total, 1, `Log not found for : Outbound fax notifications are not configured`)
      addContext(this, resultOut.body.rawResponse.hits.hits[0]._source.message)
    })

    it('C59559: ACS > Set subscription attributes webhook_notification_enabled = false for Outbound > Sendfax > Validate OUTBOUND Notifications are Not Triggered @regression', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n`)
      assert.equal(resultOut.body.rawResponse.hits.total, 1, `Log not found for : Outbound fax notifications are not configured`)
      addContext(this, resultOut.body.rawResponse.hits.hits[0]._source.message)
    })
      after(async () => {
      notifyoffwebhook = { "attribute_name": "webhook_notifications_enabled", "new_value": true}
      notifyemailoff = { "attribute_name": "email_notifications_enabled", "new_value": true }
      await acs.patchSubscriptionGenericAttributes({subscriptionId: config.get('account_details.outbound_subscription_id'), reqPayload: notifyoffwebhook})
      await acs.patchSubscriptionGenericAttributes({subscriptionId: config.get('account_details.outbound_subscription_id'), reqPayload: notifyemailoff})
      await acs.patchSubscriptionGenericAttributes({subscriptionId: config.get('account_details.inbound_subscription_id'), reqPayload: notifyoffwebhook})
      await acs.patchSubscriptionGenericAttributes({subscriptionId: config.get('account_details.inbound_subscription_id'), reqPayload: notifyemailoff})
    })
})