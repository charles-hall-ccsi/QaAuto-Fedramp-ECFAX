/* eslint-disable no-await-in-loop */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */

const { config, assert, lodash: { random }, addContext } = require('../../helpers/common_libs')
// const EAPI = require('../../helpers/apis/EAPI')
// const eapi = new EAPI()

const IRIS = require('../../helpers/apis/IRIS')

const iris = new IRIS()
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const { waitForJobCompletion, waitForLog } = require('../../helpers/utils')
/**
 * set Test Data account details into constant variables
* */

 let outboundSubscriptionId = ''
 let faxNumber = ''

/**
 * Test Cases
* */
const testCases = [
  {
	  "testrail_id": "C58907",
  	"test_name": "Send Fax > Coverpage Message with MultiByte > Validate INBOUND Process pages correctly",
    "request_body": {
      "workflow_name":"ecfax-send",
      "job_data": {
        "originator": {
          "subscription_id": '',
          "tsid": "tsidC58907",
          "caller_id": ''
        },
        "fax_recipient": {
          "name":"Bruce Wayne",
          "company":"Wayne Industries",
          "fax_number":'',
          "cover_page": {
            "subject":"Coverpage Message with MultiByte",
            "message":"の, は, でした#asdf123&",
            "suppress_cover_page":true
          }
        },
        "fax_documents": [
          "Sendfile_PDF_001Pages.pdf"
        ],
        "retry_policy":{
           "interval_sec":60,
           "max_retry":1,
           "max_retry_connect":1,
           "max_retry_noconnect":1, 
           "retry_page_policy":"RESUME_WITH_FIRST_PAGE"
        }
      }
    },
    "expected_pages_count":1,
    "enable": true
  },
  {
    "testrail_id": "C58908",
    "test_name": "Send Fax > Coverpage Subject with MultiByte > Validate INBOUND Process pages correctly",
    "request_body": {
      "workflow_name":"ecfax-send",
      "job_data": {
        "originator": {
          "subscription_id": '',
          "tsid": "tsidC58908",
          "caller_id": ''
        },
        "fax_recipient": {
          "name":"Bruce Wayne",
          "company":"Wayne Industries",
          "fax_number":'',
          "cover_page": {
            "subject":"の, は, でした#asdf123&",
            "message":"Coverpage Subject with MultiByte",
            "suppress_cover_page":true
          }
        },
        "fax_documents": [
          "Sendfile_PDF_001Pages.pdf"
        ],
        "retry_policy":{
           "interval_sec":60,
           "max_retry":1,
           "max_retry_connect":1,
           "max_retry_noconnect":1, 
           "retry_page_policy":"RESUME_WITH_FIRST_PAGE"
        }
      }   
    },
    "expected_pages_count":1,
    "enable": true
  },
  {
    "testrail_id": "C58909",
    "test_name": "Send Fax > Supress Cover Page Method1 > Validate INBOUND Process pages correctly when suppress_cover_page is true",
    "request_body": {
      "workflow_name":"ecfax-send",
      "job_data": {
        "originator": {
          "subscription_id": '',
          "tsid": "tsidC58909",
          "caller_id": ''
        },
        "fax_recipient": {
          "name":"Bruce Wayne",
          "company":"Wayne Industries",
          "fax_number":'',
          "cover_page": {
            "subject":"Supress Cover Page Method1",
            "message":"Message goes here",
            "suppress_cover_page":true
          }
        },
        "fax_documents": [
          "Sendfile_PDF_001Pages.pdf"
        ],
        "retry_policy":{
           "interval_sec":60,
           "max_retry":1,
           "max_retry_connect":1,
           "max_retry_noconnect":1, 
           "retry_page_policy":"RESUME_WITH_FIRST_PAGE"
        }  
      }
    },
    "expected_pages_count":1,
    "enable": true
  },
  {
    "testrail_id": "C58910",
    "test_name": "Send Fax >Supress Cover Page Method2 > Validate INBOUND Process pages correctly when cover_page is empty",
    "request_body": {
      "workflow_name":"ecfax-send",
      "job_data": {
        "originator": {
          "subscription_id": '',
          "tsid": "tsidC58910",
          "caller_id": ''
        },
        "fax_recipient": {
          "name":"Bruce Wayne",
          "company":"Wayne Industries",
          "fax_number":'',
          "cover_page": {
          },
        },
        "fax_documents": [
          "Sendfile_PDF_001Pages.pdf"
        ],
        "retry_policy":{
           "interval_sec":60,
           "max_retry":1,
           "max_retry_connect":1,
           "max_retry_noconnect":1, 
           "retry_page_policy":"RESUME_WITH_FIRST_PAGE"
        }      
      }
    },
    "expected_pages_count":2,
    "enable": false
  }
]


/**
 * Description : Coverpage Tests
 * TestRail IDs: C58907, C58908, C58909, C58910
 * JIRA Tickets: FREAPI-522
* */
describe ('Coverpage Tests ', () => {
    
       
  before(async() => {
      let tsidNew;
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id');
      faxNumber = config.get('account_details.did');
      for (const test of testCases) {
        if(test.enable === true) {
          /* Update outbound TSID for tracing fax */
          tsidNew = `test${  random(10000, 99999)}`
          /* Send Fax from IRIS */
          console.log("***** Send Fax from IRIS API *****")
          test.request_body.job_data.originator.tsid = tsidNew
          test.request_body.job_data.originator.subscription_id = outboundSubscriptionId
          test.request_body.job_data.originator.caller_id = faxNumber
          test.request_body.job_data.fax_recipient.fax_number = faxNumber
          const faxMetadata = test.request_body
          const sendFile = `${process.cwd()}/helpers/datasources/SEND_FILE/PDF/Sendfile_PDF_001Pages.pdf`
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
          await waitForJobCompletion(iris, test.job_id)
        }
      }
    })


    testCases.forEach((test) => {
      if(test.enable === true) {
        it(`${test.testrail_id}: ${test.test_name}  @regression `, async function _() {
          if(test.job_id){
            const jobId = test.job_id
            // console.log(`jobId: ${jobId}`)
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
            const searchWithTsid = test.request_body.job_data.originator.tsid
            const result3 = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithCsid(searchWithTsid), {
              description: `inbound logs with TSID ${searchWithTsid}`
            })
            assert.isAbove(result3.body.rawResponse.hits.total, 0, "No logs found with tracing TSID on ecfax-inbound-fs-controller")
            const repositoryId = result3.body.rawResponse.hits.hits[0]._source.repository_id
            const correlationId = result3.body.rawResponse.hits.hits[0]._source.correlation_id
            // console.log(`inbound repository_id: ${repositoryId}`)
            // console.log(`inbound correlation_id: ${correlationId}`) 
            addContext(this, `repository_id : ${repositoryId}\n`)
            addContext(this, `correlation_id : ${correlationId}\n`)
  
            /* Inbound Logs verification for number of pages transmitted */
            let searchPhrase; let result

            searchPhrase = `Received page #${test.expected_pages_count}`
            result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
              description: `Received page #${test.expected_pages_count}`,
              pollInterval: 10000,
              maxWaitTime: 120000
            })
            assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Received page : expected_pages_count`)
            addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

            searchPhrase = `Received page #${(test.expected_pages_count+1)}`
            const payload = opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase)
            result = await opensearch.getMessagesDashboard({queryBody: payload})
            assert.equal(result.body.rawResponse.hits.total, 0, `Log Found for : Received page : expected_pages_count + 1`)
          }
          else{
            assert.fail(`${test.error}`)
          }
        })
      }
    })
})