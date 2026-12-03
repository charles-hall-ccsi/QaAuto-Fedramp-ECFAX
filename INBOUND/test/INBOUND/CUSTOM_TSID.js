/* eslint-disable no-await-in-loop */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */
const { config, assert, expect, lodash: { random }, addContext } = require('../../helpers/common_libs')

const IRIS = require('../../helpers/apis/IRIS')
// const ACS = require('../../helpers/apis/ACS')
const iris = new IRIS()
// const acs = new ACS()
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const { waitForJobCompletion, waitForLog } = require('../../helpers/utils')


/**
 * set Test Data account details into constant variables
* */
// const outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
// const tsid = config.get('account_details.outbound_csid')
// const faxNumber = config.get('account_details.did')

/**
 * Test Cases
* */
const testCases = [
  {
	  "testrail_id": "C58912",
	  "test_name": "SendFax > CSID > Validate SUCCESS message when FreeSwitch logs CSID with alphanumeric numeric value",
    "tsid": "AlphA0129",
    "expected_tsid": "AlphA0129",
    "enable": true
	},
  {
    "testrail_id": "C46595",
    "test_name": "SendFax > CSID > Validate SUCCESS message when FreeSwitch logs for Sender with special characters",
    "tsid": "!@#$%^&*()=-_:;,.?/",
    "expected_error": "does not match the regex pattern",
    "enable": true
  },
  {
    "testrail_id": "C57148",
    "test_name": "SendFax > CSID > Validate SUCCESS message when FreeSwitch logs for Sender in format Firstname Lastname",
    "tsid": "FirstName Last+Name",
    "expected_tsid": "FirstNameLastName",
    "enable": true
  },
  {
    "testrail_id": "C57149",
    "test_name": "SendFax > CSID > Validate SUCCESS message in FreeSwitch logs for Empty Sender CSID",
    "tsid": "",
    "expected_tsid": "",
    "enable": true
  },
  {
    "testrail_id": "C46594",
    "test_name": "SendFax > CSID > Validate SUCCESS message when FreeSwitch logs for Sender with a long string ( >50 chars)",
    "tsid": "This is a 22 size tsid",
    "expected_error": "does not match the regex pattern",
    "enable": true
  }
]


/**
 * Description : Custom TSID Tests
 * TestRail IDs: C46594, C46595, C57148, C57149, C58912
 * JIRA Tickets: IRIS-473
* */
describe ('Custom TSID Tests ', () => {
    before(async() => {
      /* Update outbound TSID */ 
      const tsidNew = `testO${  random(10000, 99999)}`
      // console.log('tsid is ' + tsidNew)
      const payloadTsid = {
        "attribute_name": "tsid",
        "new_value": tsidNew
      }
      
      await iris.patchSubscriptionGenerciAttributes({subscriptionId: config.get('account_details.outbound_subscription_id'), reqPayload: payloadTsid})
      for(const test of testCases) {
        if(test.enable === true) {
          /* Send Fax from IRIS */
          console.log("***** Send Fax from IRIS API *****")
          const faxMetadata = {
            "workflow_name": "ecfax-send",
            "job_data": {
              "originator": {
                "subscription_id":  config.get('account_details.outbound_subscription_id'),
                "tsid": test.tsid,
                "caller_id":  config.get('account_details.did')
              },
              "fax_recipient": {
                "name": "Fax Recipient",
                "company": "Company Name",
                "fax_number":  config.get('account_details.did'),
                "cover_page": {
                  "subject": "Testing QA Auto",
                  "message": "Custom TSID Test message"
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
          }
          const sendFile = `${process.cwd()}/helpers/datasources/SEND_FILE/PDF/Sendfile_PDF_001Pages.pdf`
          const resultI = await iris.postFax({ reqPayload: faxMetadata, filePath: sendFile })
          if(resultI.body){
            test.job_id = resultI.body.job_id
          }
          else {
            test.error = resultI.response.text
          }

          if(test.tsid === ""){(
            test.expected_tsid = tsidNew
    )}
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
        it(`${test.testrail_id}: ${test.test_name}  @smoke @regression  `, async function _() {
          if(test.job_id) {
            const jobId = test.job_id
            // console.log(`jobId: ${jobId}`)
            addContext(this, `jobId: ${jobId}\n`)
            addContext(this, `Expected TSID: ${test.expected_tsid}\n`)

            const jobResponse = await waitForJobCompletion(iris, jobId)

            /* Verify fax was delivered before checking inbound logs */
            const fssend = jobResponse.body.metadata && jobResponse.body.metadata.fssend
            if (!fssend || !fssend.fax_sent) {
              const lastAttempt = fssend && fssend.attempt_logs && fssend.attempt_logs[fssend.attempt_logs.length - 1]
              const failReason = lastAttempt ? `sip_term_status: ${lastAttempt.sip_term_status}, fax_result_text: ${lastAttempt.fax_result_text}` : 'unknown'
              assert.fail(`Fax was not delivered to inbound system (fax_sent: false). Last attempt: ${failReason}`)
            }

            /* Obtain inbound repository_id and correlation_id from Inbound logs */
            const result3 = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithCsid(test.expected_tsid), {
              description: `inbound logs with TSID ${test.expected_tsid}`,
              pollInterval: 10000,
              maxWaitTime: 180000
            })
            assert.isAbove(result3.body.rawResponse.hits.total, 0, "No logs found with Expected TSID on ecfax-inbound-fs-controller")
            const repositoryId = result3.body.rawResponse.hits.hits[0]._source.repository_id
            const correlationId = result3.body.rawResponse.hits.hits[0]._source.correlation_id
            // console.log(`inbound repository_id: ${repositoryId}`)
            // console.log(`inbound correlation_id: ${correlationId}`) 
            addContext(this, `repository_id: ${repositoryId}\n`)
            addContext(this, `correlation_id: ${correlationId}\n`)

            /* Inbound Logs verification for TSID */
            let searchPhrase; let result

            searchPhrase = `Fax negotiated with rate: 9600, ecm status: on, TSID: `
            result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
              description: 'Fax negotiated',
              pollInterval: 10000,
              maxWaitTime: 120000
            })
            assert.isAbove(result.body.rawResponse.hits.total, 0, `Log Not Found for : Fax negotiated with rate: 9600, ecm status: on, TSID: ${test.expected_tsid}`)
            addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)
          
            searchPhrase = `Fax Summary:`
            result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
              description: 'Fax Summary'
            })
            assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Fax Summary`)
            const vaLogging = result.body.rawResponse.hits.hits[0]._source.message
            addContext(this, `\n${vaLogging}\n`)
            const vaLog = vaLogging.toString().split("Fax Summary: ")
            const va = JSON.parse(vaLog[1].trim())
            assert.equal(va.tsid,    test.expected_tsid)

            searchPhrase = "Fstor body: "
            result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
              description: 'Fstor body',
              pollInterval: 10000,
              maxWaitTime: 120000
            })
            assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : FSTOR body`)
            const metadataToFstorMessage = result.body.rawResponse.hits.hits[0]._source.message
            addContext(this, `\n${metadataToFstorMessage}\n`)
            const metadataToFstorMessageArray = metadataToFstorMessage.toString().split("body: ")
            const metadataToFstor = JSON.parse(metadataToFstorMessageArray[1].trim())
            assert.equal(metadataToFstor.originating_fax_tsid,   test.expected_tsid)

            searchPhrase = "SQS SendToSQS() sendToSQSParams:"
            result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
              description: 'USAGE params (SQS SendToSQS)',
              pollInterval: 10000,
              maxWaitTime: 120000
            })
            assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : USAGE params`)
            const metadataToUsageMessage = result.body.rawResponse.hits.hits[0]._source.message
            addContext(this, `\n${metadataToUsageMessage}`)
            const metadataToUsagerMessageArray = metadataToUsageMessage.toString().split("SQS SendToSQS() sendToSQSParams: ")
            const metadataToUsageMessageBody = JSON.parse(metadataToUsagerMessageArray[1].trim())
            const metadataToUsage = JSON.parse(metadataToUsageMessageBody.MessageBody)
            assert.equal(metadataToUsage.fax_summary.tsid,    test.expected_tsid)
          }
          else {
            // assert.equal(test.error, test.expected_error)
            expect(test.error, 'what we got').to.contain(test.expected_error)
            addContext(this, `${test.error}`)
          }
        })
      }
    })

    after(async () => {
      const payloadTsid = {
        "attribute_name": "tsid",
        "new_value": `${config.get('account_details.tsid')}`
      }
      await iris.patchSubscriptionGenerciAttributes({subscriptionId: config.get('account_details.outbound_subscription_id'), reqPayload: payloadTsid})
    })
})