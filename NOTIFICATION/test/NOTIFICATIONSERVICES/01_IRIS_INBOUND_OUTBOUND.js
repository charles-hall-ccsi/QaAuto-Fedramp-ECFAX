/* eslint-disable prefer-destructuring */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */
const delay = require('delay')
const { config, assert, lodash: { random }, addContext } = require('../../helpers/common_libs')

const Opensearch = require('../../helpers/apis/OPENSEARCH')
const IRIS = require('../../helpers/apis/IRIS')
const EAPI = require('../../helpers/apis/EAPI')
const ACS = require('../../helpers/apis/ACS')

const opensearch = new Opensearch()
const iris = new IRIS()
const eapi = new EAPI();
const acs = new ACS()


const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const { createBoundDateTime, obfuscateSensitiveData, pollJobStatus, pollOpenSearchLogs } = require('../../helpers/utils');
const validateUtils = require('../../helpers/validation_schema/validations-utils');

/**
 * set Test Data account details into constant variables
* */
// NOTE: do not read account_details.did at module-load - globalHooks populates
// it from the subscription's fax_number attribute in beforeAll, which runs
// AFTER this file is required. Read it inside before() instead.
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
 * Description  : Tests Notification System OUTBOUND and INBOUND fax message end-to-end workflow
 * JIRA Tickets : FREAPI-11, FREAPI-39, FREAPI-200, FREAPI-219, FREAPI-230, FREAPI-231, FREAPI-251, 
 *                FREAPI-252, FREAPI-255, FREAPI-457, FREAPI-586, FREAPI-668, FREAPI-896, TFF-3984
 * Testrail IDs : C45395, C46736, C47472, C47476, C47478, C51798, C53289, C54532, C59015, C59016, C59017, C59018
* */

describe ('Fedramp Notification System OUTBOUND and INBOUND fax message end-to-end workflow ', () => {
    let tsidNew
    // const pages = 1
    let jobId
    let correlationIdIn; let repositoryIdIn
    let correlationIdOut; let repositoryIdOut
    let resultIn; let resultOut;
    let correlationIdPIn1; let correlationIdPIn2;let correlationIdEIn1; let correlationIdEIn2; let correlationIdWIn1; let correlationIdWIn2; let correlationIdWIn3;
    let correlationIdPOut1; let correlationIdPOut2; let correlationIdEOut1; let correlationIdEOut2; let correlationIdWOut1; let correlationIdWOut2; let correlationIdWOut3;
    let notifyIdEmailIn; let notifyIdWebhookIn
    let notifyIdEmailOut; let notifyIdWebhookOut
    let inboundEmailNotificationsSent = false
    let outboundEmailNotificationsSent = false
    let accountId
    let email
    let csid
    let callerid
    let inboundServicekey; let outboundServicekey
    let inboundSubscriptionId; let outboundSubscriptionId
    let originalInboundWebhookEnabled; let originalOutboundWebhookEnabled

    // Restore the original webhook_notifications_enabled values even if the tests fail.
    after(async () => {
      const restore = async (subscriptionId, original) => {
        if (subscriptionId && typeof original === 'boolean' && original !== true) {
          await acs.patchSubscriptionGenericAttributes({
            subscriptionId,
            reqPayload: { attribute_name: 'webhook_notifications_enabled', new_value: original }
          })
        }
      }
      await restore(inboundSubscriptionId, originalInboundWebhookEnabled)
      await restore(outboundSubscriptionId, originalOutboundWebhookEnabled)
    })
    
    before(async () => {
      accountId = config.get('account_details.account_id')
      inboundServicekey = config.get('account_details.inbound_servicekey')
      outboundServicekey = config.get('account_details.outbound_servicekey')
      inboundSubscriptionId = config.get('account_details.inbound_subscription_id')
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
      faxNumber = config.get('account_details.did')
      callerid = faxNumber
      // fax_number = config.get('account_details.did')
      email = config.get('account_details.email')
      csid = config.get('account_details.csid')

      /* Webhook tests (C59017/C59018) require webhook_notifications_enabled = true on both
       * subscriptions. Save the original values, enable if needed, and restore in after().
       * This must happen BEFORE the fax is sent: the poller computes the summary on receipt. */
      const webhookEnabledPayload = { attribute_name: 'webhook_notifications_enabled', new_value: true }
      const inboundSub = await acs.getSUBinfo({ boundSub: inboundSubscriptionId })
      const outboundSub = await acs.getSUBinfo({ boundSub: outboundSubscriptionId })
      originalInboundWebhookEnabled = inboundSub.body.attributes.webhook_notifications_enabled
      originalOutboundWebhookEnabled = outboundSub.body.attributes.webhook_notifications_enabled
      if (originalInboundWebhookEnabled !== true) {
        console.log('***** Enabling webhook_notifications_enabled on inbound subscription *****')
        await acs.patchSubscriptionGenericAttributes({ subscriptionId: inboundSubscriptionId, reqPayload: webhookEnabledPayload })
      }
      if (originalOutboundWebhookEnabled !== true) {
        console.log('***** Enabling webhook_notifications_enabled on outbound subscription *****')
        await acs.patchSubscriptionGenericAttributes({ subscriptionId: outboundSubscriptionId, reqPayload: webhookEnabledPayload })
      }

      /* Update Outbound TSID for tracing fax */
      tsidNew = `testO${ random(10000, 99999) }`
      /* Send Fax from IRIS */
      console.log("***** 1 Send Fax from IRIS API *****")
      faxMetadata.job_data.originator.subscription_id = outboundSubscriptionId
      faxMetadata.job_data.originator.tsid = tsidNew
      faxMetadata.job_data.originator.caller_id = faxNumber
      faxMetadata.job_data.fax_recipient.fax_number = faxNumber
      faxMetadata.job_data.fax_recipient.cover_page.subject = "Testing QAAuto Notification"
      faxMetadata.job_data.fax_recipient.cover_page.message = "Notification e2e flow"
      faxMetadata.job_data.fax_documents = ["Sendfile_PDF_001Pages.pdf"]

      const result = await iris.postFax({ reqPayload: faxMetadata, attachFiles: sendFile })
      jobId = result.body.job_id
      console.log(`jobId1: ${jobId}`)

      /* Wait till IRIS send-fs event is complete and successful */
      console.log("***** Polling for IRIS send-fs to complete... *****")
      const result2 = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)
      /* Obtain outbound repository_id and correlation_id from Inbound logs */
      repositoryIdOut = result2.body.metadata.send_fstor.repository_id
      correlationIdOut = result2.body.metadata.correlation_id
      console.log(`outbound repository_id: ${repositoryIdOut}`)
      console.log(`outbound correlation_id: ${correlationIdOut}`)

      await validateUtils.validateSendfsSuccess(jobId)
      
      /* Wait for logs to propagate to OpenSearch */
      console.log("***** Waiting for logs to propagate to OpenSearch... *****")
      await delay(60000)

      /* Obtain inbound repository_id and correlation_id from Inbound logs */
      const payloadI = opensearchFilter.inboundLogs(tsidNew)
      const result3 = await opensearch.getMessagesDashboard({queryBody: payloadI })
      assert.isAbove(result3.body.rawResponse.hits.total, 0, "No logs found with tracing CSID on ecfax-inbound-freeswitch-controller")
      repositoryIdIn = result3.body.rawResponse.hits.hits[0]._source.repository_id
      correlationIdIn = result3.body.rawResponse.hits.hits[0]._source.correlation_id
      console.log(`inbound repository_id: ${repositoryIdIn}`)
      console.log(`inbound correlation_id: ${correlationIdIn}`)
    })

    it('C59017: ACS > Set subscription attribute webhook_notification_enabled = true for Inbound > Sendfax > Validate INBOUND Webhook Notifications are Triggered  @regression @smoke', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n\n`)
      const searchPhraseIn = `Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`
      const payloadIn = opensearchFilter.returnLogs(repositoryIdIn, searchPhraseIn, "notify-poller")
      resultIn = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payloadIn}),
        300000,
        10000
      )
      assert.isAbove(resultIn.body.rawResponse.hits.total, 0, `Log not found for : Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`)
      addContext(this, resultIn.body.rawResponse.hits.hits[0]._source.message) 
      assert.include(resultIn.body.rawResponse.hits.hits[0]._source.message, `WEBHOOK=1`)
    })
      
    it('C59015: ACS > Set subscription > email_notification_enabled = true for Inbound > Sendfax > Validate INBOUND Notifications  @regression @smoke ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n\n`)

      /* Query the notification-configuration summary independently (with
       * polling) rather than relying on a result cached by another test, so
       * this test doesn't crash when that shared state is empty. */
      const searchPhraseIn = `Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`
      const payloadIn = opensearchFilter.returnLogs(repositoryIdIn, searchPhraseIn, "notify-poller")
      const result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payloadIn}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`)
      const summaryMessage = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, summaryMessage)
      const emailMatch = summaryMessage.match(/EMAIL=(\d+)/)
      assert.isNotNull(emailMatch, `EMAIL count not found in summary message: ${summaryMessage}`)
      assert.isAtLeast(parseInt(emailMatch[1], 10), 1, `EMAIL count should be at least 1, got: ${emailMatch[1]}`)
    })

    it('C46736: C60217: POLLER - INBOUND > Validate messages are posted to correct SNS Topic @regression @smoke ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n\n`)

      let searchPhrase; let payload; let result
      let message;
      await delay(60000)
      searchPhrase = `Sending Inbound fax notifications`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Sending Inbound fax notifications EMAIL`)
      correlationIdPIn1 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      message = result.body.rawResponse.hits.hits[0]._source
      addContext(this, `${message} \n\n`)
      assert.include(message.message,    `${accountId}`,    `account_id does not match`)
      assert.include(message.message,    `${inboundSubscriptionId}`,    `subscription_id does not match`)
      assert.include(message.message,    `${repositoryIdIn}`,             `repository_id does not match`)
      assert.include(message.message,    `${email}`,             `email does not match`)
      assert.include(message.fax_direction,    `Inbound`,                           `direction does not match`)

      searchPhrase = `Sending Inbound fax notifications`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Sending Inbound fax notifications WEBHOOK`)
      correlationIdPIn2 = result.body.rawResponse.hits.hits[0]._source.correlation_id
 message = result.body.rawResponse.hits.hits[0]._source
      addContext(this, `${message} \n\n`)
      assert.include(message.message,    `${accountId}`,    `account_id does not match`)
      assert.include(message.message,    `${inboundSubscriptionId}`,    `subscription_id does not match`)
      assert.include(message.message,    `${repositoryIdIn}`,             `repository_id does not match`)
      assert.include(message.message,    `WEBHOOK=[https://`,             `Webhook missing`)
      assert.include(message.fax_direction,    `Inbound`,                           `direction does not match`)
    })

    it('C45395: WEBHOOK > INBOUND message > All parameters > Validate SUCCESS - Notification is sent to client\'s endpoint @regression @smoke ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n\n`)

      let searchPhrase; let payload; let result;

      searchPhrase = `Client Webhook response`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-webhook")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Webhook successfully called`)
      correlationIdWIn1 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      assert.include(result.body.rawResponse.hits.hits[0]._source.repository_id,`${repositoryIdIn}`,             `repository_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.subscription_id,`${inboundSubscriptionId}`,    `subscription_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.event_type,`FSTOR_INBOUND_FAX_STORED`,         `event_type does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.direction,       `INBOUND`,                           `direction does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.correlation_id,`${correlationIdIn}`)

      notifyIdWebhookIn = result.body.rawResponse.hits.hits[0]._source.notify_id

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-webhook")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Processed SQS message`)
      correlationIdWIn2 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.repository_id,`${repositoryIdIn}`,             `repository_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.subscription_id,`${inboundSubscriptionId}`,    `subscription_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.event_type,`FSTOR_INBOUND_FAX_STORED`,         `event_type does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.direction,       `INBOUND`,                           `direction does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.correlation_id,`${correlationIdIn}`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.notify_id,`${notifyIdWebhookIn}`)

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-webhook")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Updated notification status in data base`)
      correlationIdWIn3 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      assert.include(result.body.rawResponse.hits.hits[0]._source.repository_id,`${repositoryIdIn}`,             `repository_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.subscription_id,`${inboundSubscriptionId}`,    `subscription_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.event_type,`FSTOR_INBOUND_FAX_STORED`,         `event_type does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.direction,       `INBOUND`,                           `direction does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.correlation_id,`${correlationIdIn}`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.notify_id,`${notifyIdWebhookIn}`)
    })

    it('C47476: C60220:	EMAIL > INBOUND message > All parameters > Validate SUCCESS - Email Notification is sent @regression @smoke ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n\n`)

      let searchPhrase; let payload; let result; 
      let message;

      searchPhrase = `Sending email message with repository_id:`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-email")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert(result.body.rawResponse.hits.total >= 1, `Log not found for : Sending email message with repository_id`)
      correlationIdEIn1 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      message = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, `${message} \n\n`)
      assert.include(message, `repository_id: ${repositoryIdIn}`, `repository_id does not match`)
      assert.include(message, `destination_fax_number: ${faxNumber}`, `destination_fax_number does not match`)
      assert.include(message, `direction: INBOUND`, `direction does not match`)
      assert.include(message, `destination: ${config.get('account_details.email_address')}`,`email_address does not match`)

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-email")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert(result.body.rawResponse.hits.total >= 1, `Log not found for : Processed SQS message`)
      correlationIdEIn2 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
      addContext(this, message)
      assert.include(message, `"fax_id":"${repositoryIdIn}"`, `repository_id does not match`)
      assert.include(message, `"subscription_id":"${inboundSubscriptionId}"`, `subscription_id does not match`)
      assert.include(message, `"event_type":"FSTOR_INBOUND_FAX_STORED"`, `event_type does not match`)
      assert.include(message, `"direction":"INBOUND"`, `direction does not match`)
      const messageArray = message.split('"notify_id":')
      notifyIdEmailIn = ((messageArray[1].split(','))[0])
      inboundEmailNotificationsSent = true
    })
  
    it('C59018: ACS > Set subscription attribute webhook_notification_enabled = true for Outbound > Sendfax > Validate OUTBOUND Webhook Notifications are Triggered @regression @smoke ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

      const searchPhraseOut = `Summary of notification configuration for subscriptionId: ${outboundSubscriptionId}`
      const payloadOut = opensearchFilter.returnLogs(repositoryIdOut, searchPhraseOut, "notify-poller")
      resultOut = await opensearch.getMessagesDashboard({queryBody: payloadOut})
      assert.equal(resultOut.body.rawResponse.hits.total, 1, `Log not found for : Summary of notification configuration for subscriptionId: ${outboundSubscriptionId}`)
      addContext(this, resultOut.body.rawResponse.hits.hits[0]._source.message) 
      assert.include(resultOut.body.rawResponse.hits.hits[0]._source.message, `WEBHOOK=1`)
    })
  
    it('C59016: ACS > Set subscription > email_notification_enabled = true for Outbound > Sendfax > Validate OUTBOUND Notifications @regression @smoke ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)
      addContext(this, resultOut.body.rawResponse.hits.hits[0]._source.message) 
      const summaryMessage = resultOut.body.rawResponse.hits.hits[0]._source.message
      const emailMatch = summaryMessage.match(/EMAIL=(\d+)/)
      assert.isNotNull(emailMatch, `EMAIL count not found in summary message: ${summaryMessage}`)
      assert.isAtLeast(parseInt(emailMatch[1], 10), 1, `EMAIL count should be at least 1, got: ${emailMatch[1]}`)
    })

    it('C53289: C60218: POLLER - OUTBOUND > Validate messages are posted to correct SNS Topic @regression @smoke ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

      let searchPhrase; let payload; let result
      let message;

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Publishing message to SNS {"notify_info":{"EMAIL":`)
      correlationIdPOut1 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
      addContext(this, message)
      assert.include(message, `"${accountId}"`, `account_id does not match`)
      assert.include(message, `"${repositoryIdOut}"`, `repository_id does not match`)
      assert.include(message, `"${outboundSubscriptionId}"`, `subscription_id does not match`)
      assert.include(message, `"${faxNumber}"`, `to number does not match`)
      assert.include(message, `"fax_direction":"OUTBOUND"`, `direction does not match`)
      assert.include(message, `"transmission_status":"COMPLETE"`, `status does not match`)

      // message = result.body.rawResponse.hits.hits[0]._source.message
      // addContext(this, `${message} \n\n`)
      // assert.include(message, `"account_id":"${accountId}"`, `account_id does not match`)
      // assert.include(message, `"subscription_id":"${outboundSubscriptionId}"`,    `subscription_id does not match`)
      // assert.include(message, `"direction":"outbound"`,                           `direction does not match`)
      // assert.include(message, `"event_type":"FSTOR_OUTBOUND_FAX_COMPLETE"`,       `event_type does not match`)
      // assert.include(message, `"event_data":{"event_type":"FSTOR"`,               `event_type does not match`)
      // assert.include(message, `"repository_id":"${repositoryIdOut}"`,             `repository_id does not match`)
      // assert.include(message, `"repository_status":"STORED"`,                     `repository_status does not match`)
      // assert.include(message, `"transmission_status":"COMPLETE"`,                 `transmission_status does not match`)
      // assert.include(message, `"direction":"OUTBOUND"`,                           `direction does not match`)
      // assert.include(message, `"originating_fax_number":"${faxNumber}"`,          `originating_fax_number does not match`)
      // assert.include(message, `"destination_fax_number":"${faxNumber}"`,          `destination_fax_number does not match`)
      // assert.include(message, `"originating_fax_tsid":"${tsidNew}"`,              `originating_fax_tsid does not match`)
      // assert.include(message, `"destination_fax_csid":"${csid}"`,              `destination_fax_csid does not match`)
      // assert.include(message,`"pages":${(pages+1)}`,                           `pages does not match`)
      // assert.include(message,      `"transmitted_pages":${(pages+1)}`,               `transmitted_pages does not match`)

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert(result.body.rawResponse.hits.total >=1, `Log not found for : Publishing message to SNS {"notify_info":{"WEBHOOK":`)
      correlationIdPOut2 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
      addContext(this, message)
      assert.include(message,      `"${accountId}"`,                      `account_id does not match`)
      assert.include(message,      `"${outboundSubscriptionId}"`,    `subscription_id does not match`)
      assert.include(message,      `"fax_direction":"OUTBOUND"`,                           `direction does not match`)
      assert.include(message,      `"${repositoryIdOut}"`,             `repository_id does not match`)
      assert.include(message,      `"repository_status":"STORED"`,                     `repository_status does not match`)
      assert.include(message,      `"transmission_status":"COMPLETE"`,                 `transmission_status does not match`)
      assert.include(message,      `"${callerid}"`,          `originating_fax_number does not match`)
      assert.include(message,      `"${faxNumber}"`,          `destination_fax_number does not match`)
      assert.include(message,      `"${tsidNew}"`,              `originating_fax_tsid does not match`)
      assert.include(message,      `"${csid}`,                  `destination_fax_csid does not match`)
     // assert.include(message,      `"pages":${(pages+1)}`,                           `pages does not match`)
     // assert.include(message,      `"transmitted_pages":${(pages+1)}`,               `transmitted_pages does not match`)
    })

    it('C47472: WEBHOOK > OUTBOUND message > All parameters > Validate SUCCESS - Notification is sent to client\'s endpoint @regression @smoke', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

      let searchPhrase; let payload; let result;

      searchPhrase = `Client Webhook response`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Webhook successfully called`)
      correlationIdWOut1 = result.body.rawResponse.hits.hits[0]._source.correlation_id

      assert.include(result.body.rawResponse.hits.hits[0]._source.repository_id,`${repositoryIdOut}`,             `repository_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.subscription_id,`${outboundSubscriptionId}`,    `subscription_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.event_type,`FSTOR_OUTBOUND_FAX_COMPLETE`,         `event_type does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.direction,       `OUTBOUND`,                           `direction does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.correlation_id,`${correlationIdOut}`)

      notifyIdWebhookOut = result.body.rawResponse.hits.hits[0]._source.notify_id

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Processed SQS message`)
      correlationIdWOut2 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      addContext(this, result.body.rawResponse.hits.hits[0]._source.message)
      assert.include(result.body.rawResponse.hits.hits[0]._source.repository_id,`${repositoryIdOut}`,             `repository_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.subscription_id,`${outboundSubscriptionId}`,    `subscription_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.event_type,`FSTOR_OUTBOUND_FAX_COMPLETE`,         `event_type does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.direction,       `OUTBOUND`,                           `direction does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.correlation_id,`${correlationIdOut}`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.notify_id,`${notifyIdWebhookOut}`)

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-webhook")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Updated notification status in data base`)
      correlationIdWOut3 = result.body.rawResponse.hits.hits[0]._source.correlation_id

      assert.include(result.body.rawResponse.hits.hits[0]._source.repository_id,`${repositoryIdOut}`,             `repository_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.subscription_id,`${outboundSubscriptionId}`,    `subscription_id does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.event_type,`FSTOR_OUTBOUND_FAX_COMPLETE`,         `event_type does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.direction,       `OUTBOUND`,                           `direction does not match`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.correlation_id,`${correlationIdOut}`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.notify_id,`${notifyIdWebhookOut}`)
    })

    it('C47478: C60221: EMAIL > OUTBOUND message > All parameters > Validate SUCCESS - Email Notification is sent @regression @smoke', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

      let searchPhrase; let payload; let result; 
      let message;

      searchPhrase = `Sending email message with repository_id:`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-email")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert(result.body.rawResponse.hits.total >= 1, `Log not found for : Sending email message with repository_id`)
      correlationIdEOut1 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      message = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, `${message} \n\n`)
      assert.include(message,      `repository_id: ${repositoryIdOut}`,             `repository_id does not match`)
      assert.include(message,      `destination_fax_number: ${faxNumber}`,     `destination_fax_number does not match`)
      assert.include(message,      `direction: OUTBOUND`,                           `direction does not match`)
      assert.include(message,      `destination: ${config.get('account_details.email_address')}`)

      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-email")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert(result.body.rawResponse.hits.total >= 1, `Log for not for : Processed SQS message`)
      correlationIdEOut2 = result.body.rawResponse.hits.hits[0]._source.correlation_id
      message = result.body.rawResponse.hits.hits[0]._source['trace.sqs.payload']
      addContext(this, message)
      assert.include(message, `"repository_id":"${repositoryIdOut}"`, `repository_id does not match`)
      assert.include(message, `"subscription_id":"${outboundSubscriptionId}"`, `subscription_id does not match`)
      assert.include(message, `"event_type":"FSTOR_OUTBOUND_FAX_COMPLETE"`, `event_type does not match`)
      assert.include(message, `"direction":"OUTBOUND"`, `direction does not match`)
      const messageArray = message.split('"notify_id":')
      notifyIdEmailOut = ((messageArray[1].split(','))[0])
      outboundEmailNotificationsSent = true
    })

    it('C51798: Get Notification >E2E > Post fax and get notification for posted fax @regression @smoke ', async function () {
      addContext(this, `job_id: ${jobId} \n\n`)

      addContext(this, `notifyIdWebhookIn: ${notifyIdWebhookIn} \n`)
      addContext(this, `notifyIdEmailIn: ${notifyIdEmailIn} \n`)
      addContext(this, `notifyIdWebhookOut: ${notifyIdWebhookOut} \n`)
      addContext(this, `notifyIdEmailOut: ${notifyIdEmailOut} \n\n`)

      let countNotifyIdWebhookIn = 0; let countNotifyIdEmailIn = 0;
      let countNotifyIdWebhookOut = 0; let countNotifyIdEmailOut = 0;

      const afterTimeIn = await createBoundDateTime(1, 'd')
      const headersIn = {
        'service-key': inboundServicekey
      }
      const paramsIn = {
        'after': afterTimeIn
      }
      const resultNIn = await eapi.getNotifications({ additionalHeaders: headersIn, queryParams: paramsIn })
      addContext(this, obfuscateSensitiveData(resultNIn))
      assert.isAbove(resultNIn.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(resultNIn, paramsIn, headersIn)
      for (let i=0; i<resultNIn.body.count; i+=1){
        if (`"${resultNIn.body.items[i].notify_id}"` === notifyIdEmailIn){
          countNotifyIdEmailIn = 1
        } 
        if (`${resultNIn.body.items[i].notify_id}` === notifyIdWebhookIn){
          countNotifyIdWebhookIn = 1
        }
      }
      assert.equal(countNotifyIdEmailIn, 1, "Entry for Inbound Email Notification not found in Notification API")
      assert.equal(countNotifyIdWebhookIn, 1, "Entry for Inbound Webhook Notification not found in Notification API")

      const afterTimeOut = await createBoundDateTime(1, 'd')
      const headersOut = {
        'service-key': outboundServicekey
      }
      const paramsOut = {
        'after': afterTimeOut
      }
      const resultNOut = await eapi.getNotifications({ additionalHeaders: headersOut, queryParams: paramsOut })
      addContext(this, obfuscateSensitiveData(resultNOut))
      assert.isAbove(resultNOut.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(resultNOut, paramsOut, headersOut)
      for (let j=0; j<resultNOut.body.count; j+=1){
        if (`"${resultNOut.body.items[j].notify_id}"` === notifyIdEmailOut){
          countNotifyIdEmailOut = 1
        } 
        if (`${resultNOut.body.items[j].notify_id}` === notifyIdWebhookOut){
          countNotifyIdWebhookOut = 1
        }
      }
      assert.equal(countNotifyIdEmailOut, 1, "Entry for Outbound Email Notification not found in Notification API")
      assert.equal(countNotifyIdWebhookOut, 1, "Entry for Outbound Webhook Notification not found in Notification API")
    })

    it('C54532: SendFax > Validate Poller passes correct correlation_ID @regression @smoke', async function () {
      addContext(this, `job_id: ${jobId} \n\n`)
      addContext(this, `Outbound repository_id: ${repositoryIdOut} \n`)
      addContext(this, `Outbound correlation_id: ${correlationIdOut} \n\n`)
      addContext(this, `Inbound repository_id: ${repositoryIdIn} \n`)
      addContext(this, `Inbound correlation_id: ${correlationIdIn} \n\n`)

      assert.equal(correlationIdPIn1, correlationIdIn, `Same Inbound Corrleation_id is not passed to Poller`)
      assert.equal(correlationIdPIn2, correlationIdIn, `Same Inbound Corrleation_id is not passed to Poller`)
      assert.equal(correlationIdWIn1, correlationIdIn, `Same Inbound Corrleation_id is not passed to Webhook-Worker`)
      assert.equal(correlationIdWIn2, correlationIdIn, `Same Inbound Corrleation_id is not passed to Webhook-Worker`)
      assert.equal(correlationIdWIn3, correlationIdIn, `Same Inbound Corrleation_id is not passed to Webhook-Worker`)
      assert.equal(correlationIdEIn1, correlationIdIn, `Same Inbound Corrleation_id is not passed to Email-Worker`)
      assert.equal(correlationIdEIn2, correlationIdIn, `Same Inbound Corrleation_id is not passed to Email-Worker`)

      assert.equal(correlationIdPOut1, correlationIdOut, `Same Outbound Corrleation_id is not passed to Poller`)
      assert.equal(correlationIdPOut2, correlationIdOut, `Same Outbound Corrleation_id is not passed to Poller`)
      assert.equal(correlationIdWOut1, correlationIdOut, `Same Outbound Corrleation_id is not passed to Webhook-Worker`)
      assert.equal(correlationIdWOut2, correlationIdOut, `Same Outbound Corrleation_id is not passed to Webhook-Worker`)
      assert.equal(correlationIdWOut3, correlationIdOut, `Same Outbound Corrleation_id is not passed to Webhook-Worker`)
      assert.equal(correlationIdEOut1, correlationIdOut, `Same Outbound Corrleation_id is not passed to Email-Worker`)
      assert.equal(correlationIdEOut2, correlationIdOut, `Same Outbound Corrleation_id is not passed to Email-Worker`)
    })

    it('C48231: Send > To and From Principal > Subscribed to Subscription with No External Email > Should process all Notifications @regression @smoke', async function () {
      addContext(this, `job_id: ${jobId} \n\n`)
      addContext(this, `Outbound repository_id: ${repositoryIdOut} \n`)
      addContext(this, `Outbound correlation_id: ${correlationIdOut} \n\n`)
      addContext(this, `Inbound repository_id: ${repositoryIdIn} \n`)
      addContext(this, `Inbound correlation_id: ${correlationIdIn} \n\n`)
      addContext(this, `Check logs for test case ids: C47476, C47478`)

      assert.isTrue(inboundEmailNotificationsSent, "Inbound Email Notifications not successfully processed")
      assert.isTrue(outboundEmailNotificationsSent, "Outbound Email Notifications not successfully processed")
    })
})