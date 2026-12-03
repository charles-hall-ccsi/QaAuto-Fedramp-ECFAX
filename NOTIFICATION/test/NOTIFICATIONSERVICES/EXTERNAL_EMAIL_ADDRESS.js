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
 * External email addresses to configure for this test
* */
const externalEmailsInbound = [
  'qaautomation+ext_inbound1@consensus.com',
  'qaautomation+ext_inbound2@consensus.com'
]
const externalEmailsOutbound = [
  'qaautomation+ext_outbound1@consensus.com',
  'qaautomation+ext_outbound2@consensus.com'
]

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
 * Validate that the three messages contain the principal email and both external emails.
* */
const validateEmail = async (m1, m2, m3, principalEmail, extEmail1, extEmail2) => {
    let principalCount = 0
    let external1Count = 0
    let external2Count = 0

    const messages = [m1, m2, m3]

    for (const m of messages) {
      if (m.includes(principalEmail)) {
        principalCount += 1
      }
      else if (m.includes(extEmail1)) {
        external1Count += 1
      }
      else if (m.includes(extEmail2)) {
        external2Count += 1
      }
    };
    assert(principalCount >=1, `No log for principal email: ${principalEmail}`)
    assert(external1Count >=1, `No log for external email 1: ${extEmail1}`)
    assert(external2Count >=1, `No log for external email 2: ${extEmail2}`)
}

/**
 * Description  : Send > To and From Principal > With Multiple Emails in Subscription > Should process all Notifications
 * JIRA Tickets : FREAPI-215
 * Testrail IDs : C52943
* */
describe ('To Principal Subscribed to Subscription with External Email Addresses > Validate ', () => {
    let jobId
    let correlationIdIn; let repositoryIdIn
    let correlationIdOut; let repositoryIdOut
    let inboundSubscriptionId; let outboundSubscriptionId
    let faxNumber
    let principalEmailAddress
    let originalInboundExternalEmails
    let originalOutboundExternalEmails

    before(async function () {
      faxNumber = config.get('account_details.did')
      inboundSubscriptionId = config.get('account_details.inbound_subscription_id')
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
      principalEmailAddress = config.get('account_details.email')

      if (!faxNumber || !inboundSubscriptionId || !outboundSubscriptionId) {
        console.log('Skipping: account_details config is not populated');
        this.skip();
      }

      /* Save original external_email_addresses so we can restore them in after() */
      const inboundSub = await acs.getSUBinfo({ boundSub: inboundSubscriptionId })
      originalInboundExternalEmails = inboundSub.body.attributes.external_email_addresses || []
      const outboundSub = await acs.getSUBinfo({ boundSub: outboundSubscriptionId })
      originalOutboundExternalEmails = outboundSub.body.attributes.external_email_addresses || []

      /* Set external email addresses on inbound and outbound subscriptions */
      console.log("***** Adding external email addresses to subscriptions *****")
      await acs.patchSubscriptionGenericAttributes({
        subscriptionId: inboundSubscriptionId,
        reqPayload: { attribute_name: "external_email_addresses", new_value: externalEmailsInbound }
      })
      await acs.patchSubscriptionGenericAttributes({
        subscriptionId: outboundSubscriptionId,
        reqPayload: { attribute_name: "external_email_addresses", new_value: externalEmailsOutbound }
      })

      /* Update Outbound TSID for tracing fax */
      const tsidNew = `testO${ random(10000, 99999) }`
      /* Send Fax from IRIS */
      console.log("***** Send Fax from IRIS API *****")
      faxMetadata.job_data.originator.subscription_id = outboundSubscriptionId
      faxMetadata.job_data.originator.tsid = tsidNew
      faxMetadata.job_data.originator.caller_id = faxNumber
      faxMetadata.job_data.fax_recipient.fax_number = faxNumber
      faxMetadata.job_data.fax_recipient.cover_page.subject = "Testing QA Auto Notification"
      faxMetadata.job_data.fax_recipient.cover_page.message = "External Email Addresses"
      faxMetadata.job_data.fax_documents = ["Sendfile_PDF_001Pages.pdf"]
      const result = await iris.postFax({ reqPayload: faxMetadata, attachFiles: sendFile })
      jobId = result.body.job_id
      console.log(`jobId: ${jobId}`)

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

    after(async () => {
      /* Restore original external_email_addresses on both subscriptions */
      console.log("***** Restoring original external email addresses *****")
      if (inboundSubscriptionId) {
        await acs.patchSubscriptionGenericAttributes({
          subscriptionId: inboundSubscriptionId,
          reqPayload: { attribute_name: "external_email_addresses", new_value: originalInboundExternalEmails || [] }
        })
      }
      if (outboundSubscriptionId) {
        await acs.patchSubscriptionGenericAttributes({
          subscriptionId: outboundSubscriptionId,
          reqPayload: { attribute_name: "external_email_addresses", new_value: originalOutboundExternalEmails || [] }
        })
      }
    })

    it('C52943: Send > To and From Principal > With Multiple Emails in Subscription > Should process all Notifications @regression  ', async function () {
      addContext(this, `job_id: ${jobId} \n\n`)

      let searchPhrase; let payload; let result;

      /* ===== INBOUND Notifications ===== */
      addContext(this, `Inbound repository_id: ${repositoryIdIn} \n`)
      addContext(this, `Inbound correlation_id: ${correlationIdIn} \n\n`)

      /* Verify notification summary does NOT show EMAIL=0 (principal + 2 external) */
      searchPhrase = `Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for: Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`)
      addContext(this, result.body.rawResponse.hits.hits[0]._source.message)
      assert(!result.body.rawResponse.hits.hits[0]._source.message.includes('EMAIL=0'), 'Expected multiple emails but got EMAIL=0')

      /* Verify notification_emails response contains all 3 emails */
      searchPhrase = `Received accountConfig response`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      let inboundEmails
      for (const hit of result.body.rawResponse.hits.hits) {
        const rawBody = hit._source["downstream.res.body"]
        if (rawBody && rawBody.includes('"emails"')) {
          const cleanBody = rawBody.replace(/\}\}$/, '}')
          inboundEmails = JSON.parse(cleanBody).emails
          break
        }
      }
      assert.isDefined(inboundEmails, 'Could not find notification_emails response body in logs')
      addContext(this, `\n\nInbound notification emails: ${JSON.stringify(inboundEmails)}`)
      assert.equal(inboundEmails.length, 3, `Expected 3 inbound notification emails but got ${inboundEmails.length}`)
      await validateEmail(inboundEmails[0], inboundEmails[1], inboundEmails[2], principalEmailAddress, externalEmailsInbound[0], externalEmailsInbound[1])

      /* Verify 3 emails were sent by notify-worker-email. Wait for all 3 log
       * entries to be indexed (they arrive/index independently) so we don't
       * assert on a partial set. */
      searchPhrase = `Sending email message with repository_id:`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-email")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000,
        3
      )
      assert.equal(result.body.rawResponse.hits.total, 3, `Expected 3 inbound emails sent but got ${result.body.rawResponse.hits.total}`)
      const messageEIn1 = result.body.rawResponse.hits.hits[0]._source.message
      const messageEIn2 = result.body.rawResponse.hits.hits[1]._source.message
      const messageEIn3 = result.body.rawResponse.hits.hits[2]._source.message
      addContext(this, `\n\n ${messageEIn1}`)
      addContext(this, `\n\n ${messageEIn2}`)
      addContext(this, `\n\n ${messageEIn3} \n\n\n`)
      await validateEmail(messageEIn1, messageEIn2, messageEIn3, principalEmailAddress, externalEmailsInbound[0], externalEmailsInbound[1])


      /* ===== OUTBOUND Notifications ===== */
      addContext(this, `Outbound repository_id: ${repositoryIdOut} \n`)
      addContext(this, `Outbound correlation_id: ${correlationIdOut} \n\n`)

      /* Verify notification summary shows EMAIL=3 */
      searchPhrase = `Summary of notification configuration for subscriptionId: ${outboundSubscriptionId}`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for: Summary of notification configuration for subscriptionId: ${outboundSubscriptionId}`)
      addContext(this, result.body.rawResponse.hits.hits[0]._source.message)
      assert.include(result.body.rawResponse.hits.hits[0]._source.message, 'EMAIL=3', 'Expected EMAIL=3 in outbound notification summary')

      /* Verify the "Sending Outbound fax notifications" log contains all 3 email addresses */
      searchPhrase = `Sending Outbound fax notifications for accountId:`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for: Sending Outbound fax notifications`)
      const sendingOutboundMsg = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, `\n\n ${sendingOutboundMsg}`)
      assert.include(sendingOutboundMsg, principalEmailAddress, `Principal email not found in outbound notification log`)
      assert.include(sendingOutboundMsg, externalEmailsOutbound[0], `External email 1 not found in outbound notification log`)
      assert.include(sendingOutboundMsg, externalEmailsOutbound[1], `External email 2 not found in outbound notification log`)

      /* Verify 3 emails were sent by notify-worker-email. Wait for all 3 log
       * entries to be indexed so we don't assert on a partial set. */
      searchPhrase = `Sending email message with repository_id`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-email")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000,
        3
      )
      assert.equal(result.body.rawResponse.hits.total, 3, `Expected 3 outbound emails sent but got ${result.body.rawResponse.hits.total}`)
      const messageEOut1 = result.body.rawResponse.hits.hits[0]._source.message
      const messageEOut2 = result.body.rawResponse.hits.hits[1]._source.message
      const messageEOut3 = result.body.rawResponse.hits.hits[2]._source.message
      addContext(this, `\n\n ${messageEOut1}`)
      addContext(this, `\n\n ${messageEOut2}`)
      addContext(this, `\n\n ${messageEOut3}`)
      await validateEmail(messageEOut1, messageEOut2, messageEOut3, principalEmailAddress, externalEmailsOutbound[0], externalEmailsOutbound[1])
    })
})
