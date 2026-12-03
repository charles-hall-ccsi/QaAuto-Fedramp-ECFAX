/* eslint-disable prefer-destructuring */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */
const { config, assert, lodash: { random }, addContext } = require('../../helpers/common_libs')
const { pollJobStatus } = require('../../helpers/utils')
const IRIS = require('../../helpers/apis/IRIS')

const iris = new IRIS()
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const validateUtils = require('../../helpers/validation_schema/validations-utils');

/**
 * set Test Data account details into constant variables
* */
const inboundSubscriptionId = config.get('account_details.principals_multiple_subscription_one.inbound_subscription_id')
const outboundSubscriptionId = config.get('account_details.principals_multiple_subscription_one.outbound_subscription_id')
const faxNumber = config.get('account_details.principals_multiple_subscription_one.did')
const emailPrincipal1 = config.get('account_details.principals_multiple_subscription_one.email_principal1')
const emailPrincipal2 = config.get('account_details.principals_multiple_subscription_one.email_principal2')
const externalEmailInboundSubscription = config.get('account_details.principals_multiple_subscription_one.external_email_inbound')
const externalEmailOutboundSubscription = config.get('account_details.principals_multiple_subscription_one.external_email_outbound')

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


const validateEmail = async (m1, m2, m3, direction) => {
  let externalEmailAddress
  let principal1Count = 0
  let principal2Count = 0
  let externalCount = 0
  if (direction === "in") {
    externalEmailAddress = externalEmailInboundSubscription
  }
  else if (direction === "out") {
    externalEmailAddress = externalEmailOutboundSubscription
  }

  const messages = [m1, m2, m3]
  for (const m of messages) {
    if (m.includes(emailPrincipal1)) {
      principal1Count += 1
    }
    else if (m.includes(emailPrincipal2)) {
      principal2Count += 1
    }
    else if (m.includes(externalEmailAddress)) {
      externalCount += 1
    }
  };
  assert.equal(principal1Count, 1, `No log for ${emailPrincipal1}`)
  assert.equal(principal2Count, 1, `No log for ${emailPrincipal2}`)
  assert.equal(externalCount, 1, `No log for ${externalEmailAddress}`)
}

/**
 * Description  : Multiple Principals Subscribed to a Subscription > Validate Notifications
 * JIRA Tickets : 
 * Testrail IDs : C67215, C67216
* */
describe ('Multiple Principals Subscribed to a Subscription > Validate Notifications ', () => {
    let jobId
    let correlationIdIn; let repositoryIdIn
    let correlationIdOut; let repositoryIdOut
    
    before(async function () {
      /* DISABLED scenario (invalid: principals cannot share this subscription).
       * The it() cases are it.skip, but the before hook still runs, so guard it
       * to skip when the dedicated config is not populated - otherwise it posts
       * a fax with an empty subscription_id and IRIS returns Bad Request. */
      if (!outboundSubscriptionId || !faxNumber) {
        console.log('Skipping: account_details.principals_multiple_subscription_one config is not populated')
        this.skip()
      }
      /* Update Outbound TSID for tracing fax */
      const tsidNew = `testO${ random(10000, 99999) }`
      /* Send Fax from IRIS */
      console.log("***** Send Fax from IRIS API *****")
      faxMetadata.job_data.originator.subscription_id = outboundSubscriptionId
      faxMetadata.job_data.originator.tsid = tsidNew
      faxMetadata.job_data.originator.caller_id = faxNumber
      faxMetadata.job_data.fax_recipient.fax_number = faxNumber
      faxMetadata.job_data.fax_recipient.cover_page.subject = "Testing QA Auto Notification"
      faxMetadata.job_data.fax_recipient.cover_page.message = "Testing Multiple Principals 1 Subscription"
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
      const payloadI = opensearchFilter.inboundLogs(tsidNew)
      const result3 = await opensearch.getMessagesDashboard({queryBody: payloadI})
      assert.isAbove(result3.body.rawResponse.hits.total, 0, "No logs found with tracing TSID on ecfax-inbound-freeswitch-controller")
      repositoryIdIn = result3.body.rawResponse.hits.hits[0]._source.repository_id
      correlationIdIn = result3.body.rawResponse.hits.hits[0]._source.correlation_id
      console.log(`inbound repository_id: ${repositoryIdIn}`)
      console.log(`inbound correlation_id: ${correlationIdIn}`)
    })

    // DISABLED: invalid scenario - kept as it.skip for traceability rather than deleted.
    it.skip('C67215: ACS > Multiple Principal > subscribed to 1 INBOUND Subscription > Disable one Principal > Validate Notifications @regression', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n\n`)

      let searchPhrase; let payload; let result

      searchPhrase = `Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Summary of notification configuration for subscriptionId: ${inboundSubscriptionId}`)
      addContext(this, result.body.rawResponse.hits.hits[0]._source.message)
      assert.include(result.body.rawResponse.hits.hits[0]._source.message, `EMAIL=3`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.message, `WEBHOOK=1`)

      searchPhrase = `Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"EMAIL":{"notify_id":`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 3, `Log not found for : Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"EMAIL":{"notify_id":`)
      const messagePIn1 = result.body.rawResponse.hits.hits[0]._source.message
      const messagePIn2 = result.body.rawResponse.hits.hits[1]._source.message
      const messagePIn3 = result.body.rawResponse.hits.hits[2]._source.message
      addContext(this, `${messagePIn1} \n\n`)
      addContext(this, `${messagePIn2} \n\n`)
      addContext(this, `${messagePIn3} \n\n`)
      await validateEmail(messagePIn1, messagePIn2, messagePIn3, "in")

      searchPhrase = `Sending email message with repository_id`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-worker-email")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 3, `Log not found for : Sending email message with repository_id`)
      const messageEIn1 = result.body.rawResponse.hits.hits[0]._source.message
      const messageEIn2 = result.body.rawResponse.hits.hits[1]._source.message
      const messageEIn3 = result.body.rawResponse.hits.hits[2]._source.message
      addContext(this, `${messageEIn1} \n\n`)
      addContext(this, `${messageEIn2} \n\n`)
      addContext(this, `${messageEIn3} \n\n`)
      await validateEmail(messageEIn1, messageEIn2, messageEIn3, "in")
    })

    // DISABLED: invalid scenario - kept as it.skip for traceability rather than deleted.
    it.skip('C67216: ACS > Multiple Principal > subscribed to 1 OUTBOUND Subscription > Disable one Principal > Validate Notifications @regression', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

      let searchPhrase; let payload; let result

      searchPhrase = `Summary of notification configuration for subscriptionId: ${outboundSubscriptionId}`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 1, `Log not found for : Summary of notification configuration for subscriptionId: ${outboundSubscriptionId}`)
      addContext(this, result.body.rawResponse.hits.hits[0]._source.message)
      assert.include(result.body.rawResponse.hits.hits[0]._source.message, `EMAIL=3`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.message, `WEBHOOK=1`)

      searchPhrase = `Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"EMAIL":{"notify_id":`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 3, `Log not found for : Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"EMAIL":{"notify_id":`)
      const messagePOut1 = result.body.rawResponse.hits.hits[0]._source.message
      const messagePOut2 = result.body.rawResponse.hits.hits[1]._source.message
      const messagePOut3 = result.body.rawResponse.hits.hits[2]._source.message
      addContext(this, `${messagePOut1} \n\n`)
      addContext(this, `${messagePOut2} \n\n`)
      addContext(this, `${messagePOut3} \n\n`)
      await validateEmail(messagePOut1, messagePOut2, messagePOut3, "out")

      searchPhrase = `Sending email message with repository_id`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-worker-email")
      result = await opensearch.getMessagesDashboard({queryBody: payload})
      assert.equal(result.body.rawResponse.hits.total, 3, `Log not found for : Email successfully sent`)
      const messageEOut1 = result.body.rawResponse.hits.hits[0]._source.message
      const messageEOut2 = result.body.rawResponse.hits.hits[1]._source.message
      const messageEOut3 = result.body.rawResponse.hits.hits[2]._source.message
      addContext(this, `${messageEOut1} \n\n`)
      addContext(this, `${messageEOut2} \n\n`)
      addContext(this, `${messageEOut3}`)
      await validateEmail(messageEOut1, messageEOut2, messageEOut3, "out")
    })
})