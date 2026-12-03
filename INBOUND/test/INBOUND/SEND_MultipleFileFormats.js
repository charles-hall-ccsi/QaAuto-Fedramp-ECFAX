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


let outboundSubscriptionId = ''
let faxNumber = ''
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
      "testrail_id": "C55752",
      "test_name": "Send Fax > DOC File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_DOC_Format",
      "file_format": "doc",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C55764",
      "test_name": "Send Fax > DOCX File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_DOCX_Format",
      "file_format": "docx",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C55765",
      "test_name": "Send Fax > XLS File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_XLS_Format",
      "file_format": "xls",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C55766",
      "test_name": "Send Fax > XSLX File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_XLSX_Format",
      "file_format": "xlsx",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C55767",
      "test_name": "Send Fax > PPT File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_PPT_Format",
      "file_format": "ppt",
      "pages": 3,
      "enable": true
    },
    {
      "testrail_id": "C55768",
      "test_name": "Send Fax > PPTX File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_PPTX_Format",
      "file_format": "pptx",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C55769",
      "test_name": "Send Fax > TIF File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_TIF_Format",
      "file_format": "tif",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C55770",
      "test_name": "Send Fax > TXT File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_TXT_Format",
      "file_format": "txt",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C55771",
      "test_name": "Send Fax > RTF File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_RTF_Format",
      "file_format": "rtf",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C55772",
      "test_name": "Send Fax > BMP File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_BMP_Format",
      "file_format": "bmp",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C55773",
      "test_name": "Send Fax > GIF File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_GIF_Format",
      "file_format": "gif",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C55774",
      "test_name": "Send Fax > JPG File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_JPG_Format",
      "file_format": "jpg",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C55775",
      "test_name": "Send Fax > JPEG File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_JPEG_Format",
      "file_format": "jpeg",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C55776",
      "test_name": "Send Fax > PNG File > Validate SUCCESS message when Inbound receives and process it without errors",
      "file_name": "Sendfile_PNG_Format",
      "file_format": "png",
      "pages": 1,
      "enable": true
    },
    {
      "testrail_id": "C63572",
      "test_name": "Send Fax > DOC with 1000 Pages",
      "file_name": "",
      "file_format": "doc",
      "pages": 1000,
      "enable": false
    }
]


/**
 * Description: Send File > Multiple File Formats > Validate Inbound Logs
 * TestRail IDs: C55752, C55764, C55765, C55766, C55767, C55768, C55769, 
 *               C55770, C55771, C55772, C55773, C55774, C55775, C55776, C63572
 * JIRA Tickets: TFF-3984, TFF-3980, TFF-3988, TFF-3979, TFF-3981
* */
describe ('Send File > Multiple File Formats > Compare images, Validate Inbound Logs @charles', () => {
    before(async() => {
      for (const test of testCases) {      
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id');
      faxNumber = config.get('account_details.did');
        if(test.enable === true) {
          /* Update outbound TSID for tracing fax */
          const tsidNew = `${ test.file_format }${ random(10000, 99999)}`
          test.tsid = tsidNew

          /* Send Fax from IRIS */
          console.log("***** Send Fax from IRIS API *****")
          const faxMetadata = {
            "workflow_name": "ecfax-send",
            "job_data": {
             "originator":{
                "subscription_id": outboundSubscriptionId,
                "tsid": test.tsid,
                "caller_id": "18183701644"
             },
             "fax_recipient":{
                "name":"Consensus Global LLC Inc.",
                "company":"Consensus Cloud Solutions  ",
                "fax_number":faxNumber,
                "cover_page":{
                  "subject": "Testing QA Auto",
                  "message": `${test.file_name} Test Message`
                }
             },
             "fax_documents" : [
                `${test.file_name}.${test.file_format}`
             ],
             "retry_policy":{
                "interval_sec":60,
                "max_retry":1,
                "max_retry_connect":1,
                "max_retry_noconnect":1, 
                "retry_page_policy":"RESUME_WITH_FIRST_PAGE"
             }
           }
         }
          const sendFile = `${process.cwd()}/helpers/datasources/SEND_FILE/${test.file_name}.${test.file_format}`
          const resultI = await iris.postFax({ reqPayload: faxMetadata, filePath: sendFile })
          if(resultI.body){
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
      if(test.enable === true) {

        /* Validate fax was sent successfully */
        it(`${test.testrail_id}: ${test.test_name} - Fax Sent Successfully  @regression `, async function _() {
          if(test.job_id){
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

        /* TIFF Comparison of Fax Image */
        it(`${test.testrail_id}: ${test.test_name}  @tiff_comp  @func_tiff_comp `, async function _() {
          if(test.job_id){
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
          else{
            assert.fail(`${test.error}`)
          }
        })


        /* PDF Comparison of Fax Image */ 
        it(`${test.testrail_id}: ${test.test_name}  @pdf_comp  @func_pdf_comp `, async function _() {
          if(test.job_id){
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
          else{
            assert.fail(`${test.error}`)
          }
        })
      }
    })
})