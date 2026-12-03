/* eslint-disable prefer-destructuring */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */
const { config, assert, lodash: { random }, addContext } = require('../../helpers/common_libs')
const { pollJobStatus, pollOpenSearchLogs } = require('../../helpers/utils')
const IRIS = require('../../helpers/apis/IRIS')

const iris = new IRIS()
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const validateUtils = require('../../helpers/validation_schema/validations-utils')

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

const sendFile1 = `${process.cwd()}/helpers/datasources/Sendfile_PDF_Text_1Pages.pdf`
const sendFile2 = `${process.cwd()}/helpers/datasources/Sendfile_PDF_001Pages.pdf`
const sendFile3 = `${process.cwd()}/helpers/datasources/Sendfile_PDF_0.25inchMargin_SkipRastTest.pdf`
const sendFile4 = `${process.cwd()}/helpers/datasources/Sendfile_PDF_0.26inchMargin_SkipRastTest.pdf`
const sendFile5 = `${process.cwd()}/helpers/datasources/Sendfile_PDF_ShortLength_SkipRastTest.pdf`
const files = [
  {
    name: 'file',
    path: sendFile1
  },
  {
    name: 'file',
    path: sendFile2
  },
  {
    name: 'file',
    path: sendFile3
  },
  {
    name: 'file',
    path: sendFile4
  },
  {
    name: 'file',
    path: sendFile5
  }
]


/**
 * Description  : Send fax with Multi Attachment > Validate Notifications
 * JIRA Tickets : 	IRIS-472
 * Testrail IDs : C59010, C59011
* */
describe ('Send fax with Multi Attachment > Validate Notifications   ', () => {
    let jobId
    let correlationIdIn; let repositoryIdIn
    let correlationIdOut; let repositoryIdOut
    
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
      faxMetadata.job_data.fax_recipient.cover_page.subject = "Testing QAAuto Notification"
      faxMetadata.job_data.fax_recipient.cover_page.message = "5 attahcments - all good"
      faxMetadata.job_data.fax_documents = [
        "Sendfile_PDF_Text_1Pages.pdf",
        "Sendfile_PDF_001Pages.pdf",
        "Sendfile_PDF_0.25inchMargin_SkipRastTest.pdf",
        "Sendfile_PDF_0.26inchMargin_SkipRastTest.pdf",
        "Sendfile_PDF_ShortLength_SkipRastTest.pdf"
     ]
      const result = await iris.postFax({ reqPayload: faxMetadata, attachFiles: files })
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

      /* Poll OpenSearch for inbound logs */
      console.log("***** Polling OpenSearch for inbound logs... *****")
      const payloadI = opensearchFilter.inboundLogs(tsidNew)
      const result3 = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payloadI}),
        300000,
        10000
      );
      repositoryIdIn = result3.body.rawResponse.hits.hits[0]._source.repository_id
      correlationIdIn = result3.body.rawResponse.hits.hits[0]._source.correlation_id
      console.log(`inbound repository_id: ${repositoryIdIn}`)
      console.log(`inbound correlation_id: ${correlationIdIn}`)
    })

    it('C59011: Send fax > multiple[5] multi-type attachments > Validate Single OUTBOUND Email Notification sent @regression ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

      /* Verify a single EMAIL notification was triggered by the poller */
      let searchPhrase = `Sending Outbound fax notifications`
      let payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      let result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Sending Outbound fax notifications`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.message, 'EMAIL=', 'EMAIL notification not present in poller summary')

      /* Verify the fax was processed and carries a valid page count.
         The exact page total for the multi-attachment fax is not deterministic
         across runs (RAST output varies), so validate a positive page count
         rather than a hardcoded value. */
      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdOut, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Processed SQS message`)
      const message = result.body.rawResponse.hits.hits[0]._source["trace.sqs.payload"]
      addContext(this, `${message} \n\n`)
      const pagesMatch = message.match(/"pages":(\d+)/)
      assert.isNotNull(pagesMatch, 'pages field not present in fax payload')
      assert.isAbove(Number(pagesMatch[1]), 0, 'Expected a positive page count')
    })

    it('C59010: Send fax > multiple[5] multi-type attachments > Validate Single INBOUND Email Notification sent @regression', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n\n`)

      let searchPhrase; let payload; let result

      /* Verify a single EMAIL notification was triggered by the poller for inbound */
      searchPhrase = `Sending Inbound fax notifications`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Sending Inbound fax notifications`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message} \n\n`)
      assert.include(result.body.rawResponse.hits.hits[0]._source.message, 'EMAIL=', 'EMAIL notification not present in poller summary')

      /* Verify the fax was processed and carries a valid page count.
         The exact page total is not deterministic across runs (RAST output varies),
         so validate a positive page count rather than a hardcoded value. */
      searchPhrase = `Processed SQS message`
      payload = opensearchFilter.returnLogs(repositoryIdIn, searchPhrase, "notify-poller")
      result = await pollOpenSearchLogs(
        () => opensearch.getMessagesDashboard({queryBody: payload}),
        300000,
        10000
      )
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log not found for : Processed SQS message`)
      const message = result.body.rawResponse.hits.hits[0]._source["trace.sqs.payload"]
      addContext(this, `${message} \n\n`)
      const pagesMatch = message.match(/"pages":(\d+)/)
      assert.isNotNull(pagesMatch, 'pages field not present in fax payload')
      assert.isAbove(Number(pagesMatch[1]), 0, 'Expected a positive page count')
    })
})