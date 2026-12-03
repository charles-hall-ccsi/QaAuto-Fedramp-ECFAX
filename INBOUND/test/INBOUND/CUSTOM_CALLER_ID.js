/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */

const { config, assert, expect, lodash: { random }, addContext } = require('../../helpers/common_libs')

const IRIS = require('../../helpers/apis/IRIS')

const iris = new IRIS()
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const { waitForJobCompletion, waitForLog } = require('../../helpers/utils')


/**
 * set Test Data account details into constant variables
* */
// const outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
// const faxNumber = config.get('account_details.did')
const callerId = ('18183701644')

/**
 * Test Cases
* */
const testCases = [
  {
	  "testrail_id": "C59026",
	  "test_name": "SendFax > CallerID > Special Characters > Should fail at IRIS-API",
    "caller_id": "18065%^*+-_",
    "expected_error": "does not match the regex pattern",
    "enable": true
	},
  {
    "testrail_id": "C59027",
    "test_name": "SendFax > CallerID > FirstName LastName > Should fail at IRIS-FS",
    "caller_id": "FirstName LastName",
    "expected_error": "does not match the regex pattern",
    "enable": true
  },
  {
    "testrail_id": "C59030",
    "test_name": "SendFax > CallerID > Validate CallerID is correct in FreeSwitch logs for CallerID sent with numeric value",
    "caller_id": callerId,
    "enable": true
  }
]



/**
 * Description : Custom Caller_ID Tests
 * TestRail IDs: C59026, C59027, C59030
 * JIRA Tickets: IRIS-473
* */
describe ('Custom Caller Id Tests', () => {
   
    let tsidNew;
    let correlationId; let repositoryId= "junkvalue";
    let outboundSubscriptionId = ''
    let faxNumber = ''
    before('set latest data from config file', async () => {
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id');
      faxNumber = config.get('account_details.did');
    });

    testCases.forEach((test) => {
      if(test.enable === true) {
        it(`${test.testrail_id}: ${test.test_name}  @regression `, async function _() {
          /* Update outbound CSID for tracing fax */
          tsidNew = `CallerID${  random(10000, 99999)}`

          /* Send Fax from IRIS */
          console.log("***** Send Fax from IRIS API *****")
          const faxMetadata = {
            "workflow_name": "ecfax-send",
            "job_data": {
              "originator": {
                "subscription_id": outboundSubscriptionId,
                "tsid": tsidNew,
                "caller_id": test.caller_id
              },
              "fax_recipient": {
                "name": "Fax Recipient",
                "company": "Company Name",
                "fax_number": faxNumber,
                "cover_page": {
                  "subject": "Testing QA Auto",
                  "message": "Custom Caller ID Test Message"
                }
              },
              "fax_documents": [
                "Sendfile_PDF_001Pages.pdf"
              ],
              "retry_policy":{
                 "interval_sec":20,
                 "max_retry":3,
                 "max_retry_connect":3,
                 "max_retry_noconnect":3, 
                 "retry_page_policy":"RESUME_WITH_FIRST_PAGE"
              }
            }
          }
          const sendFile = `${process.cwd()}/helpers/datasources/SEND_FILE/PDF/Sendfile_PDF_001Pages.pdf`
          const resultI = await iris.postFax({ reqPayload: faxMetadata, filePath: sendFile })
          if(test.test_name.includes("fail")){
            const errorMessage = (resultI.response && resultI.response.text) || resultI.text || JSON.stringify(resultI)
            // assert.equal(errorMessage, test.expected_error)
            expect(errorMessage, 'what we got').to.contain(test.expected_error)
            console.log(`${errorMessage}`)
            addContext(this, `${errorMessage}`)
          }
          else{
            const jobId = resultI.body.job_id
            // console.log(`jobId: ${jobId}`)
            addContext(this, `jobId: ${jobId}\n`)
            addContext(this, `Expected CALLER_ID: ${test.caller_id}\n`)
  
            /* Wait till IRIS send-fs event is complete and successful */
            console.log("***** Waiting for IRIS send-fs to complete (smart polling)... *****")
            const jobResult = await waitForJobCompletion(iris, jobId)
  
            /* Verify fax was actually delivered before checking inbound logs */
            const { metadata } = jobResult.body
            assert.exists(metadata.fssend, 'Fax did not reach send stage')
            assert.equal(metadata.fssend.fax_sent, true, `Fax was not delivered - no inbound logs expected. Error: ${metadata.send_error_status ? metadata.send_error_status.description : `status code ${metadata.fssend.fax_status_code}`}`)

            /* Obtain inbound repository_id and correlation_id from Inbound logs */
            const result3 = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithCsid(tsidNew), {
              description: `inbound logs with TSID ${tsidNew}`,
              pollInterval: 10000,
              maxWaitTime: 180000
            })
            assert.isAbove(result3.body.rawResponse.hits.total, 0, "No logs found with tracing CSID on ecfax-inbound-fs-controller")
            repositoryId = result3.body.rawResponse.hits.hits[0]._source.repository_id
            correlationId = result3.body.rawResponse.hits.hits[0]._source.correlation_id
            if ( result3.body.rawResponse.hits.hits[0]._source.correlation_id === ''){
              correlationId = result3.body.rawResponse.hits.hits[1]._source.correlation_id
            }
            else {
              correlationId = result3.body.rawResponse.hits.hits[0]._source.correlation_id
            } 
            // console.log(`inbound repository_id: ${repositoryId}`)
            // console.log(`inbound correlation_id: ${correlationId}`) 
            addContext(this, `repository_id: ${repositoryId}\n`)
            addContext(this, `correlation_id: ${correlationId}\n`)
  
  
            /* Inbound Logs verification for Caller_ID */
            let searchPhrase; let result
  
            searchPhrase = `Fax Summary:`
            result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
              description: 'Fax Summary'
            })
            assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Fax Summary`)
            const vaLogging = result.body.rawResponse.hits.hits[0]._source.message
            addContext(this, `\n${vaLogging}\n`)
            const vaLog = vaLogging.toString().split("Fax Summary: ")
            const va = JSON.parse(vaLog[1].trim())
            assert.include([test.caller_id, `+${test.caller_id}`], va.caller_id, `Incorrect caller_id in Fax Summary`)

            searchPhrase = "SQS SendToSQS() sendToSQSParams:"
            result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
              description: 'Usage SQS params'
            })
            assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : USAGE params`)
            const metadataToUsageMessage = result.body.rawResponse.hits.hits[0]._source.message
            addContext(this, `\n${metadataToUsageMessage}`)
            const metadataToUsagerMessageArray = metadataToUsageMessage.toString().split("SQS SendToSQS() sendToSQSParams: ")
            const metadataToUsageMessageBody = JSON.parse(metadataToUsagerMessageArray[1].trim())
            const metadataToUsage = JSON.parse(metadataToUsageMessageBody.MessageBody)
            assert.include([test.caller_id, `+${test.caller_id}`], metadataToUsage.fax_summary.caller_id, `Incorrect caller_id posted to Usage`)
          }
        })
      }
    })
})