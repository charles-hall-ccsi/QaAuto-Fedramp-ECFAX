/* eslint-disable no-await-in-loop */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */

const { config, assert, lodash: { random }, addContext } = require('../../helpers/common_libs')

const IRIS = require('../../helpers/apis/IRIS')

const iris = new IRIS()
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const endpoints = require('../../helpers/apis/endpoints')

const { waitForJobCompletion, waitForLog } = require('../../helpers/utils')


/**
 * set AWS S3 links and names into constant variables
* */
const fstorReceivedFaxesUrl = config.get('apis.fstor_api.baseUrl') + endpoints.fstor.fmr.receivedfaxes
const sqsUsage = config.get('aws.sqs.usage')
let outboundSubscriptionId
let faxNumber


/**
 * set Test Data account details into constant variables
* */
// const outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
// const faxNumber = config.get('account_details.did')

/**
 * Test Cases
* */
const testCases = [
  {
    "testrail_id": "C44938",
    "test_name": "Send Fax > TIFF image > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_TIFF_Image",
    "pages": 1,
    "enable": true
  },
  {
    "testrail_id": "C53491",
    "test_name": "Send Fax > TIFF with Text > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_TIFF_Text",
    "pages": 1,
    "enable": true
  },
  {
    "testrail_id": "C53492",
    "test_name": "Send Fax > TIFF High Resolution Image > Validate SUCCESS > When INBOUND Processes",
    "file_name": "Sendfile_TIFF_HighResolutionImage",
    "pages": 1,
    "enable": true
  },
  {
    "testrail_id": "C53493",
    "test_name": "Send Fax > TIFF with 5 Pages > Validate SUCCESS > When INBOUND Processes",
    "file_name": "Sendfile_TIFF_005Pages",
    "pages": 5,
    "enable": true
  },
  {
    "testrail_id": "C53494",
    "test_name": "Send Fax > TIFF with 30 Pages > Validate SUCCESS > When INBOUND Processes ",
    "file_name": "",
    "pages": 30,
    "enable": false
  },
  {
    "testrail_id": "C53495",
    "test_name": "Send Fax > TIFF with 50 Pages > Validate SUCCESS > When INBOUND Processes",
    "file_name": "",
    "pages": 50,
    "enable": false
  },
  {
    "testrail_id": "C53496",
    "test_name": "Send Fax > TIFF with 100 Pages > Validate SUCCESS > When INBOUND Processes",
    "file_name": "",
    "pages": 100,
    "enable": false
  },
  {
    "testrail_id": "C53497",
    "test_name": "Send Fax > TIFF with 0.25 Margin > Validate SUCCESS > When INBOUND Processes",
    "file_name": "Sendfile_TIFF_0.25inchMargin",
    "pages": 1,
    "enable": true
  },
  {
    "testrail_id": "C53498",
    "test_name": "Send Fax > TIFF with 0.26 Margin > Validate SUCCESS > When INBOUND Processes",
    "file_name": "Sendfile_TIFF_0.26inchMargin",
    "pages": 1,
    "enable": true
  },
  {
    "testrail_id": "C53499",
    "test_name": "Send Fax > TIFF with No Margin > Validate SUCCESS > When INBOUND Processes",
    "file_name": "Sendfile_TIFF_No_Margin",
    "pages": 1,
    "enable": true
  },
  {
    "testrail_id": "C53500",
    "test_name": "Send Fax > TIFF with Long Length > Validate SUCCESS > When INBOUND Processes",
    "file_name": "Sendfile_TIFF_Long_Length",
    "pages": 3,
    "enable": true
  },
  {
    "testrail_id": "C53501",
    "test_name": "Send Fax > TIFF with Short Length > Validate SUCCESS > When INBOUND Processes",
    "file_name": "Sendfile_TIFF_Short_Length",
    "pages": 1,
    "enable": true
  },
  {
    "testrail_id": "C63672",
    "test_name": "Send Fax > TIFF 1000 pages > Validate SUCCESS > When INBOUND Processes",
    "file_name": "",
    "pages": 1000,
    "enable": false
  }
]


/**
 * Description : Send File > TIFF > Validate Inbound Logs
 * TestRail IDs: C44938, C53491, C53492, C53493, C53494, C53495, C53496, 
 *               C53497, C53498, C53499, C53500, C53501, C63672 
 * JIRA Tickets: TFF-3984, TFF-3980, TFF-3988, TFF-3979, TFF-3981
* */
describe('Send File > TIFF > Compare images, Validate Inbound Logs ', () => {
  before(async () => {
    outboundSubscriptionId = config.get('account_details.outbound_subscription_id');
    faxNumber = config.get('account_details.did');
    for (const test of testCases) {
      if (test.enable === true) {
        /* Update outbound TSID for tracing fax */
        const tsidNew = `${test.testrail_id}${random(10000, 99999)}`
        test.tsid = tsidNew

        /* Send Fax from IRIS */
        console.log("***** Send Fax from IRIS API *****")
        const faxMetadata = {
          "workflow_name": "ecfax-send",
          "job_data": {
            "originator": {
              "subscription_id": outboundSubscriptionId,
              "tsid": test.tsid,
              "caller_id": "18183701644"
            },
            "fax_recipient": {
              "name": "Consensus Global LLC Inc.",
              "company": "Consensus Cloud Solutions  ",
              "fax_number":  faxNumber,
              "cover_page": {
                "subject": "Testing QA Auto",
                "message": `${test.file_name} Test Message`
              }
            },
            "fax_documents": [
              `${test.file_name}.tiff`
            ],
            "retry_policy": {
              "interval_sec": 60,
              "max_retry": 1,
              "max_retry_connect": 1,
              "max_retry_noconnect": 1,
              "retry_page_policy": "RESUME_WITH_FIRST_PAGE"
            }
          }
        }
        const sendFile = `${process.cwd()}/helpers/datasources/SEND_FILE/TIFF/${test.file_name}.tiff`
        const resultI = await iris.postFax({ reqPayload: faxMetadata, filePath: sendFile })
        if (resultI.body) {
          test.job_id = resultI.body.job_id
        }
        else {
          test.error = JSON.stringify(resultI)
        }
      }
    }
    /* Wait till IRIS send-fs event is complete and successful */
    console.log("***** Waiting for IRIS send-fs to complete (smart polling)... *****")
    for (const test of testCases) {
      if (test.enable === true && test.job_id) {
        // eslint-disable-next-line no-await-in-loop
        await waitForJobCompletion(iris, test.job_id)
      }
    }
  })

  testCases.forEach((test) => {

    /* Validate fax was sent successfully */
    if (test.enable === true) {
      it(`${test.testrail_id}: ${test.test_name} - Fax Sent Successfully  @regression `, async function SendSuccess() {
        if (test.job_id) {
          const jobId = test.job_id
          addContext(this, `jobId: ${jobId}\n`)
          const jobResult = await waitForJobCompletion(iris, jobId)
          assert.equal(jobResult.body.status.workflow_state, 'COMPLETE', 'Job workflow did not complete')
          const { metadata } = jobResult.body
          assert.isUndefined(metadata.send_error_status, `Fax failed: ${metadata.send_error_status ? metadata.send_error_status.description : 'unknown error'}`)
          assert.exists(metadata.fssend, 'Fax did not reach send stage')
          assert.equal(metadata.fssend.fax_sent, true, `Fax was not delivered: status code ${metadata.fssend.fax_status_code}`)
          addContext(this, `Fax sent successfully - Pages: ${metadata.fssend.attempt_logs[0].total_pages}\n`)
        }
        else {
          assert.fail(`${test.error}`)
        }
      })

      /* TIFF Comparison of fax image */
      it(`${test.testrail_id}: ${test.test_name}  @tiff_comp  @func_tiff_comp `, async function TifComp() {
        if (test.job_id) {
          const jobId = test.job_id
          console.log(`jobId: ${jobId}`)
          addContext(this, `jobId: ${jobId}\n`)

          const jobResponse = await waitForJobCompletion(iris, jobId)

          /* Verify fax was delivered before checking inbound logs */
          const fssend = jobResponse.body.metadata && jobResponse.body.metadata.fssend
          if (!fssend || !fssend.fax_sent) {
            const lastAttempt = fssend && fssend.attempt_logs && fssend.attempt_logs[fssend.attempt_logs.length - 1]
            const failReason = lastAttempt ? `sip_term_status: ${lastAttempt.sip_term_status}, fax_result_text: ${lastAttempt.fax_result_text}` : 'unknown'
            assert.fail(`Fax was not delivered to inbound system (fax_sent: false). Last attempt: ${failReason}`)
          }

          /* Obtain inbound repository_id and correlation_id from Inbound logs */
          const result3 = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithCsid(test.tsid), {
            description: `inbound logs with TSID ${test.tsid}`
          })
          assert.isAbove(result3.body.rawResponse.hits.total, 0, "No logs found with tracing TSID on ecfax-inbound-fs-controller")
          const repositoryId = result3.body.rawResponse.hits.hits[0]._source.repository_id
          const correlationId = result3.body.rawResponse.hits.hits[0]._source.correlation_id
          console.log(`inbound repository_id: ${repositoryId}`)
          console.log(`inbound correlation_id: ${correlationId}`)
          addContext(this, `repository_id: ${repositoryId}\n`)
          addContext(this, `correlation_id: ${correlationId}\n`)

          /* Poll for Usage SQS log to ensure all inbound logs are indexed */
          let searchPhrase; let result
          searchPhrase = `Usage successfully submitted to SQS  url: ${sqsUsage}`
          await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'Usage submitted to SQS (all inbound logs indexed)'
          })

          /* Inbound Logs verification */
          searchPhrase = "New incoming call from sofia/external/"
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'New incoming call',
            pollInterval: 10000,
            maxWaitTime: 120000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : New incoming call`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

          searchPhrase = "Fax negotiated"
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'Fax negotiated',
            pollInterval: 10000,
            maxWaitTime: 120000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Fax negotiated`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n\n`)

          searchPhrase = `Received page #`
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'Received page',
            pollInterval: 10000,
            maxWaitTime: 120000
          })
          assert.isAbove(result.body.rawResponse.hits.total, 0, `Log Not Found for : Received page`)
          const pageCount = result.body.rawResponse.hits.total - 1
          addContext(this, `${result.body.rawResponse.hits.hits[pageCount]._source.message}\n`)

          searchPhrase = `callover`
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'callover log',
            pollInterval: 5000,
            maxWaitTime: 60000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : callover`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

          searchPhrase = `Fax Summary:`
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'Fax Summary',
            pollInterval: 10000,
            maxWaitTime: 120000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Fax Summary`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

          searchPhrase = `StoreInbFax.storeInbFax() Successfully uploaded file`
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'StoreInbFax upload log',
            pollInterval: 5000,
            maxWaitTime: 60000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : StoreInbFax upload`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

          searchPhrase = `NotifyFstor.notifyFstor() Successfully posted to Fstor url: ${fstorReceivedFaxesUrl}/${repositoryId}`
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'Successfully posted to Fstor url',
            pollInterval: 10000,
            maxWaitTime: 120000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Successfully posted to Fstor url`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

          searchPhrase = `Usage successfully submitted to SQS  url: ${sqsUsage}`
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'Usage successfully submitted to SQS',
            pollInterval: 10000,
            maxWaitTime: 120000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Usage successfully submitted to SQS  url: ${sqsUsage}`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)
        }
        else {
          assert.fail(`${test.error}`)
        }
      })


      /* PDF Comparison of fax image */
      it(`${test.testrail_id}: ${test.test_name}  @pdf_comp  @func_pdf_comp `, async function PDFComp() {
        if (test.job_id) {
          const jobId = test.job_id
          console.log(`jobId: ${jobId}`)
          addContext(this, `jobId: ${jobId}\n`)

          const jobResponse = await waitForJobCompletion(iris, jobId)

          /* Verify fax was delivered before checking inbound logs */
          const fssend = jobResponse.body.metadata && jobResponse.body.metadata.fssend
          if (!fssend || !fssend.fax_sent) {
            const lastAttempt = fssend && fssend.attempt_logs && fssend.attempt_logs[fssend.attempt_logs.length - 1]
            const failReason = lastAttempt ? `sip_term_status: ${lastAttempt.sip_term_status}, fax_result_text: ${lastAttempt.fax_result_text}` : 'unknown'
            assert.fail(`Fax was not delivered to inbound system (fax_sent: false). Last attempt: ${failReason}`)
          }

          /* Obtain inbound repository_id and correlation_id from Inbound logs */
          const result3 = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithCsid(test.tsid), {
            description: `inbound logs with TSID ${test.tsid}`
          })
          assert.isAbove(result3.body.rawResponse.hits.total, 0, "No logs found with tracing TSID on ecfax-inbound-fs-controller")
          const repositoryId = result3.body.rawResponse.hits.hits[0]._source.repository_id
          const correlationId = result3.body.rawResponse.hits.hits[0]._source.correlation_id
          console.log(`inbound repository_id: ${repositoryId}`)
          console.log(`inbound correlation_id: ${correlationId}`)
          addContext(this, `repository_id: ${repositoryId}\n`)
          addContext(this, `correlation_id: ${correlationId}\n`)

          /* Poll for Usage SQS log to ensure all inbound logs are indexed */
          let searchPhrase; let result
          searchPhrase = `Usage successfully submitted to SQS  url: ${sqsUsage}`
          await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'Usage submitted to SQS (all inbound logs indexed)'
          })

          /* Inbound Logs verification */
          searchPhrase = "New incoming call from sofia/external/"
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'New incoming call',
            pollInterval: 10000,
            maxWaitTime: 120000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : New incoming call`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

          searchPhrase = "Fax negotiated"
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'Fax negotiated',
            pollInterval: 10000,
            maxWaitTime: 120000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Fax negotiated`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n\n`)

          searchPhrase = `Received page #`
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'Received page',
            pollInterval: 10000,
            maxWaitTime: 120000
          })
          assert.isAbove(result.body.rawResponse.hits.total, 0, `Log Not Found for : Received page`)
          const pageCount = result.body.rawResponse.hits.total - 1
          addContext(this, `${result.body.rawResponse.hits.hits[pageCount]._source.message}\n`)

          searchPhrase = `callover`
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'callover log',
            pollInterval: 5000,
            maxWaitTime: 60000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : callover`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

          searchPhrase = `Fax Summary:`
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'Fax Summary',
            pollInterval: 10000,
            maxWaitTime: 120000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Fax Summary`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

          searchPhrase = `StoreInbFax.storeInbFax() Successfully uploaded file`
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'StoreInbFax upload log',
            pollInterval: 5000,
            maxWaitTime: 60000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : StoreInbFax upload`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

          searchPhrase = `NotifyFstor.notifyFstor() Successfully posted to Fstor url: ${fstorReceivedFaxesUrl}/${repositoryId}`
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'Successfully posted to Fstor url',
            pollInterval: 10000,
            maxWaitTime: 120000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Successfully posted to Fstor url`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

          searchPhrase = `Usage successfully submitted to SQS  url: ${sqsUsage}`
          result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
            description: 'Usage successfully submitted to SQS',
            pollInterval: 10000,
            maxWaitTime: 120000
          })
          assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Usage successfully submitted to SQS  url: ${sqsUsage}`)
          addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n\n`)
        }
        else {
          assert.fail(`${test.error}`)
        }
      })
    }
  })
})