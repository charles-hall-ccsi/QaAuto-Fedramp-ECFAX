/* eslint-disable prefer-destructuring */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */
const { config, assert, lodash: { random }, addContext } = require('../../helpers/common_libs')
const { pollJobStatus, pollOpenSearchLogs } = require('../../helpers/utils')
const IRIS = require('../../helpers/apis/IRIS')
const ACS = require('../../helpers/apis/ACS')
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const iris = new IRIS()
const acs = new ACS()
const opensearch = new Opensearch()

const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const validateUtils = require('../../helpers/validation_schema/validations-utils');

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
 * Description  : Principal notification_enabled = false. Validate notifications to subscription addresses
 * JIRA Tickets : 
 * Testrail IDs : C67033, C67034
 *
 * This test disables EMAIL + WEBHOOK notifications on the real inbound/outbound
 * subscriptions, sends a fax, verifies that NO notifications are triggered,
 * then restores the original notification settings in the `after` hook.
* */
describe ('Principal notification_enabled = false. Validate notifications to subscription addresses ', () => {
    let jobId
    let correlationIdIn; let repositoryIdIn
    let correlationIdOut; let repositoryIdOut
    let inboundSubscriptionId
    let outboundSubscriptionId
    // Original notification-enabled flags, saved so they can be restored.
    let originalInbound = {}
    let originalOutbound = {}

    const setNotificationsEnabled = async (subscriptionId, enabled) => {
      await acs.patchSubscriptionGenericAttributes({
        subscriptionId,
        reqPayload: { attribute_name: 'email_notifications_enabled', new_value: enabled }
      })
      await acs.patchSubscriptionGenericAttributes({
        subscriptionId,
        reqPayload: { attribute_name: 'webhook_notifications_enabled', new_value: enabled }
      })
    }

    before(async function () {
      inboundSubscriptionId = config.get('account_details.inbound_subscription_id')
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
      const faxNumber = config.get('account_details.did')

      if (!inboundSubscriptionId || !outboundSubscriptionId || !faxNumber) {
        console.log('Skipping: inbound/outbound subscription or did not resolved from config')
        this.skip()
      }

      /* Save the current notification-enabled flags so we can restore them. */
      const inboundSub = await acs.getSUBinfo({ boundSub: inboundSubscriptionId })
      const outboundSub = await acs.getSUBinfo({ boundSub: outboundSubscriptionId })
      originalInbound = {
        email: inboundSub.body.attributes.email_notifications_enabled,
        webhook: inboundSub.body.attributes.webhook_notifications_enabled
      }
      originalOutbound = {
        email: outboundSub.body.attributes.email_notifications_enabled,
        webhook: outboundSub.body.attributes.webhook_notifications_enabled
      }

      /* Disable EMAIL + WEBHOOK notifications on both subscriptions. */
      console.log('***** Disabling email + webhook notifications on inbound + outbound subscriptions *****')
      await setNotificationsEnabled(inboundSubscriptionId, false)
      await setNotificationsEnabled(outboundSubscriptionId, false)

      /* Update Outbound TSID for tracing fax */
      const tsidNew = `testO${ random(10000, 99999) }`
      /* Send Fax from IRIS on the real, provisioned DID */
      console.log("***** Send Fax from IRIS API *****")
      faxMetadata.job_data.originator.subscription_id = outboundSubscriptionId
      faxMetadata.job_data.originator.tsid = tsidNew
      faxMetadata.job_data.originator.caller_id = faxNumber
      faxMetadata.job_data.fax_recipient.fax_number = faxNumber
      faxMetadata.job_data.fax_recipient.cover_page.subject = "Testing QA Auto Notification"
      faxMetadata.job_data.fax_recipient.cover_page.message = "Principal Notification disabled"
      faxMetadata.job_data.fax_documents = ["Sendfile_PDF_001Pages.pdf"]
      const result = await iris.postFax({ reqPayload: faxMetadata, attachFiles: sendFile })
      jobId = result.body.job_id

      /* Wait till IRIS send-fs event is complete and successful */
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

    // Always restore the original notification settings so this test does not
    // leave notifications disabled for other tests/runs.
    after(async () => {
      if (inboundSubscriptionId && originalInbound) {
        console.log('***** Restoring notification settings on inbound subscription *****')
        await acs.patchSubscriptionGenericAttributes({
          subscriptionId: inboundSubscriptionId,
          reqPayload: { attribute_name: 'email_notifications_enabled', new_value: originalInbound.email }
        })
        await acs.patchSubscriptionGenericAttributes({
          subscriptionId: inboundSubscriptionId,
          reqPayload: { attribute_name: 'webhook_notifications_enabled', new_value: originalInbound.webhook }
        })
      }
      if (outboundSubscriptionId && originalOutbound) {
        console.log('***** Restoring notification settings on outbound subscription *****')
        await acs.patchSubscriptionGenericAttributes({
          subscriptionId: outboundSubscriptionId,
          reqPayload: { attribute_name: 'email_notifications_enabled', new_value: originalOutbound.email }
        })
        await acs.patchSubscriptionGenericAttributes({
          subscriptionId: outboundSubscriptionId,
          reqPayload: { attribute_name: 'webhook_notifications_enabled', new_value: originalOutbound.webhook }
        })
      }
    })

    it('C67033: ACS > Principal notification INACTIVE > Validate SUCCESS - Subscription related INBOUND Notifications NOT sent @regression', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n\n`)

      let searchPhrase; let payload; let result;

      /* With notifications disabled, the poller logs that notifications are not
       * configured for this fax (it does NOT emit a "Summary of notification
       * configuration" line, which only appears when there is config to send). */
      searchPhrase = `Inbound fax notifications are not configured for repositoryId: ${repositoryIdIn} and subscriptionId: ${inboundSubscriptionId}`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Inbound fax notifications are not configured`)
      addContext(this, result.body.rawResponse.hits.hits[0]._source.message)

      searchPhrase = `Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"EMAIL":`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 0, `Unexpected EMAIL notification was published for a disabled subscription`)

      /* Verify no email was sent by notify-worker-email */
      searchPhrase = `Sending email message with repository_id`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-email")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 0, `Unexpected email was sent for a disabled subscription`)
    })

    it('C67034: ACS > Principal notification INACTIVE > Validate SUCCESS - Should NOT send OUTBOUND as per subscription @regression', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

      let searchPhrase; let payload; let result;

      searchPhrase = `Outbound fax notifications are not configured for repositoryId: ${repositoryIdOut} and subscriptionId: ${outboundSubscriptionId}`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for: Outbound fax notifications are not configured`)
      addContext(this, result.body.rawResponse.hits.hits[0]._source.message)

      searchPhrase = `Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"EMAIL":`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 0, `Unexpected EMAIL notification was published for a disabled subscription`)

      searchPhrase = `Sending email message with repository_id`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-email")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 0, `Unexpected email was sent for a disabled subscription`)
    })
})
