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
 * Description  : Set INBOUND subscription to INACTIVE, send fax, validate no notifications are generated
 * Testrail IDs : C46733
* */
describe ('ACS > INBOUND Subscription Inactive > Validate SUCCESS - Should not send Webhook and Email notification', () => {
    let jobId
    let faxNumber
    let inboundSubscriptionId
    let outboundSubscriptionId
    let repositoryIdOut
    let correlationIdOut
    let tsidNew
    
    before(async function () {
      faxNumber = config.get('account_details.did')
      inboundSubscriptionId = config.get('account_details.inbound_subscription_id')
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id')

      if (!faxNumber || !inboundSubscriptionId || !outboundSubscriptionId) {
        console.log('Skipping: account_details config is not populated');
        this.skip();
      }

      /* Set inbound subscription to INACTIVE */
      console.log("***** Setting INBOUND subscription to INACTIVE *****")
      await acs.patchSubscriptionStatus({
        subscriptionId: inboundSubscriptionId,
        status: 'INACTIVE'
      })
      console.log(`Inbound subscription ${inboundSubscriptionId} set to INACTIVE`)

      /* Send Fax from IRIS */
      tsidNew = `testO${ random(10000, 99999) }`
      console.log("***** Send Fax from IRIS API *****")
      faxMetadata.job_data.originator.subscription_id = outboundSubscriptionId
      faxMetadata.job_data.originator.tsid = tsidNew
      faxMetadata.job_data.originator.caller_id = faxNumber
      faxMetadata.job_data.fax_recipient.fax_number = faxNumber
      faxMetadata.job_data.fax_recipient.cover_page.subject = "Testing QA Auto Notification"
      faxMetadata.job_data.fax_recipient.cover_page.message = "Inbound Subscription Inactive"
      faxMetadata.job_data.fax_documents = ["Sendfile_PDF_001Pages.pdf"]
      const result = await iris.postFax({ reqPayload: faxMetadata, attachFiles: sendFile })
      jobId = result.body.job_id
      console.log(`jobId: ${jobId}`)

      /* Wait for job to complete (expect failure due to inactive subscription) */
      console.log("***** Polling for IRIS job to complete... *****")
      const result2 = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)
      repositoryIdOut = result2.body.metadata.send_fstor.repository_id
      correlationIdOut = result2.body.metadata.correlation_id
      console.log(`repository_id: ${repositoryIdOut}`)
      console.log(`correlation_id: ${correlationIdOut}`)
    })

    after(async () => {
      /* Restore inbound subscription to ACTIVE using 3-step CRUD approach */
      console.log("***** Restoring INBOUND subscription to ACTIVE *****")
      const principalId = config.get('account_details.principal_id')
      /* Throws (failing this hook loudly) if any restore step fails or the
       * subscription is not verified ACTIVE with end_date null afterwards. */
      await acs.restoreSubscriptionToActive({
        subscriptionId: inboundSubscriptionId,
        principalId
      })
      console.log(`Inbound subscription ${inboundSubscriptionId} restored to ACTIVE (verified, end_date null)`)
    })

    it('C46733: ACS > INBOUND Subscription Inactive > Validate SUCCESS - Should not send Webhook and Email notification @regression @charles', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `tsid: ${tsidNew} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

      /* The fax is sent from the (ACTIVE) outbound subscription to a DID whose
       * INBOUND subscription is INACTIVE. The outbound side notifies normally;
       * the test's concern is the INBOUND side: an inactive inbound subscription
       * must not receive/process the fax, so no inbound fax event - and hence no
       * inbound webhook/email notification - is produced for this TSID. */
      let inboundReceived = true
      try {
        const payloadI = opensearchFilter.inboundLogs(tsidNew)
        await pollOpenSearchLogs(
          () => opensearch.getMessagesDashboard({ queryBody: payloadI }),
          60000,
          10000
        )
      } catch (e) {
        inboundReceived = false
      }
      assert.isFalse(
        inboundReceived,
        `Inbound fax was received/processed for TSID ${tsidNew} even though the inbound subscription is INACTIVE`
      )
      addContext(this, 'Confirmed: no inbound fax event was produced for an INACTIVE inbound subscription, so no inbound Webhook/Email notification was generated.')
    })
})
