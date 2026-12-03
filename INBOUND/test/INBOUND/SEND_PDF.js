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
		"testrail_id": "C54383",
		"test_name": "Send Fax > PDF Image > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_PDF_Image_1Pages",
    "pages": 1,
    "enable": false,
    "tsid": "C54383"
	},
  {
		"testrail_id": "C54090",
		"test_name": "Send Fax > PDF High Resolution Image > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_PDF_HighResolution_1Pages",
    "pages": 1,
    "enable": false,
    "tsid": "C54090"
	},
  {
		"testrail_id": "C49827",
		"test_name": "SendFax > 0 Page PDF > Verify SUCCESS when metadata is sent to FSTOR",
    "file_name": "Sendfile_PDF_000Pages",
    "pages": 1,
    "enable": false,
    "tsid": "C49827"
	},
  {
		"testrail_id": "C53504",
		"test_name": "Send Fax > PDF with 5 Pages > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_PDF_005Pages",
    "pages": 5,
    "enable": true,
    "tsid": "C53504"
	},
  {
	  "testrail_id": "C53505",
		"test_name": "Send Fax > PDF with 30 Pages > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_PDF_025pages",
    "pages": 25,
    "enable": false,
    "tsid": "C53505"
	},
  {
		"testrail_id": "C53506",
		"test_name": "Send Fax > PDF with 50 Pages > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_PDF_051Pages",
    "pages": 51,
    "enable": false,
    "tsid": "C53506"
	},
  {
		"testrail_id": "C53507",
		"test_name": "Send Fax > PDF with 100 Pages > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_PDF_100Pages",
    "pages": 100,
    "enable": false,
    "tsid": "C53507"
	},
  {
	  "testrail_id": "C53508",
		"test_name": "Send Fax > PDF with 0.25 Margin > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_PDF_0.25inchMargin_SkipRastTest",
    "pages": 1,
    "enable": false,
    "tsid": "C53508"
	},
  {
		"testrail_id": "C53509",
		"test_name": "Send Fax > PDF with 0.26 Margin > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_PDF_0.26inchMargin_SkipRastTest",
    "pages": 1,
    "enable": false,
    "tsid": "C53509"
	},
  {
		"testrail_id": "C53510",
		"test_name": "Send Fax > PDF with No Margin > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_PDF_NoMargin_SkipRastTest",
    "pages": 1,
    "enable": false,
    "tsid": "C53510"
	},
  {
		"testrail_id": "C53511",
		"test_name": "Send Fax > PDF with Long Length > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_PDF_LongLength_SkipRastTest",
    "pages": 3,
    "enable": false,
    "tsid": "C53511"
	},
  {
		"testrail_id": "C53503",
		"test_name": "	Send Fax > PDF with Short Length > Validate SUCCESS message when Inbound receives and process it without errors",
    "file_name": "Sendfile_PDF_ShortLength_SkipRastTest",
    "pages": 1,
    "enable": false,
    "tsid": "C53503"
	},
  {
		"testrail_id": "C63671",
		"test_name": "	Send Fax > PDF 1000 pages > Validate SUCCESS > When INBOUND Processes ",
    "file_name": "",
    "pages": 1000,
    "enable": false,
    "tsid": "C63671"
	}
]

/**
 * Description : Send File > PDF > Compare images, Validate Inbound Logs
 * Testrail IDs: C54383, C54090, C53504, C53505, C53506, C53507, 
 *               C53508, C53509, C53510, C53511, C53503, C63671
 * JIRA Tickets: TFF-3984, TFF-3980, TFF-3988, TFF-3979, TFF-3981
* */
describe ('Send File > PDF > Compare images, Validate Inbound Logs ', () => {
    before(async() => {
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id');
      faxNumber = config.get('account_details.did');
      for (const test of testCases){
        if(test.enable === true) {
          /* Update outbound TSID for tracing fax */
          const tsidNew = `${ test.tsid }${ random(10000, 99999) }`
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
                "name":"Consensus Global LLC Inc.",
                "company":"Consensus Cloud Solutions  ",
                "fax_number":faxNumber,
                "cover_page": {
                  "subject": "Testing QA Auto",
                  "message": `${test.file_name} PDF send test message`
                }
              },
             "fax_documents" : [
                `${test.file_name}.pdf`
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
          const sendFile = `${process.cwd()}/helpers/datasources/SEND_FILE/PDF/${test.file_name}.pdf`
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
        it(`${test.testrail_id}: ${test.test_name} - Fax Sent Successfully  @regression `, async function SendSuccess() {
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

        /* TIFF Comparsion of Fax image */
        it(`${test.testrail_id}: ${test.test_name}  @tiff_comp  @func_tiff_comp `, async function Tif2Comp() {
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


        /* PDF Comparsion of Fax image */
        it(`${test.testrail_id}: ${test.test_name}  @pdf_comp  @func_pdf_comp `, async function PDF2Comp() {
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


            /* Inbound Logs verification */
            let searchPhrase; let result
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
      }
    })
})