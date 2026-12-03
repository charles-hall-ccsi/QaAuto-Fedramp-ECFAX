/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */

const { config, assert, addContext } = require('../../helpers/common_libs')
const IRIS = require('../../helpers/apis/IRIS')

const iris = new IRIS()
// const EAPI = require('../../helpers/apis/EAPI')

// const eapi = new EAPI()
// const ACS = require('../../helpers/apis/ACS')

// const acs = new ACS()
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const endpoints = require('../../helpers/apis/endpoints')
const { unixTimeGenerator, waitForJobCompletion, waitForLog, sleep } = require('../../helpers/utils')

/**
 * set API endpoint into constant variables
* */
const inboundSubscriptionbyFaxnumber = config.get('apis.acs_api.baseUrl') + endpoints.psrv.inboundsubscriptionbyfaxnumber

// let spanky;
// let principalsubId;
/**
 * set Test Data account details into constant variables
* */
// const outboundServicekey = config.get('account_details.outbound_servicekey')
// const inboundSubscriptionId = config.get('account_details.inbound_subscription_id')
// const faxNumber = config.get('account_details.did')

/**
 * set request payloads for API requests into constant variables
* */
// const requestBody = require('../../helpers/datasources/eapi_postfax.json')

/**
 * Description : INACTIVE Subscription Inbound Validation
 * TestRail IDs: C45902
 * JIRA Tickets: TFF-3980
* */
describe ('INACTIVE Subscription Inbound Validation', () => {
    let jobId
    let repositoryId;
    let inboundSubscriptionId = ''
    let outboundSubscriptionId = ''
    let faxNumber = ''    
    before(async () => {
      /* Update inbound subscription status = INACTIVE */
      inboundSubscriptionId = config.get('account_details.inbound_subscription_id');
      outboundSubscriptionId = config.get('account_details.outbound_subscription_id');
      faxNumber = config.get('account_details.did');
      const payloadStatus = {"status": "INACTIVE"}
      await iris.patchSubscription({subscriptionId: inboundSubscriptionId, reqPayload: payloadStatus})

      /* Verify subscription status is INACTIVE before proceeding */
      console.log("***** Verifying subscription status is INACTIVE... *****")
      const maxRetries = 10
      const retryInterval = 5000
      let verified = false
      for (let i = 0; i < maxRetries; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await sleep(retryInterval)
        // eslint-disable-next-line no-await-in-loop
        const subResult = await iris.getPSRVDID({ FAX_NUMBER: faxNumber, allowErrors: true })
        if (subResult && subResult.body && subResult.body.status === 'INACTIVE') {
          console.log(`Subscription confirmed INACTIVE after ${(i + 1) * retryInterval / 1000}s`)
          verified = true
          break
        }
        console.log(`Attempt ${i + 1}: Subscription status is still ${subResult && subResult.body ? subResult.body.status : 'unknown'}, retrying...`)
      }
      if (!verified) {
        throw new Error('Subscription status did not change to INACTIVE within timeout')
      }

      console.log("-----------------------------------------------")
      const gteTimestamp = await unixTimeGenerator(0)


      /* Send Fax from IRIS */
      console.log("***** Send Fax from IRIS API *****")
      const faxMetadata = {
        "workflow_name": "ecfax-send",
        "job_data":{
           "originator":{
              "subscription_id":outboundSubscriptionId
            },
           "fax_recipient":{
              "name":"Consensus Global LLC Inc.",
              "company":"Consensus Cloud Solutions  ",
              "fax_number":faxNumber,
              "cover_page":{
                 "subject": "Testing QA Auto",
                 "message": "Inactive Subscription Test message"
              }
            },
           "fax_documents" : [
              "Sendfile_PDF_001Pages.pdf"
            ]
        }
      }
      const sendFile = `${process.cwd()}/helpers/datasources/SEND_FILE/PDF/Sendfile_PDF_001Pages.pdf`
      const resultI = await iris.postFax({ reqPayload: faxMetadata, filePath: sendFile })
      jobId = resultI.body.job_id      

      /* Wait till IRIS send-fs event is complete and successful */
      console.log("***** Waiting for IRIS send-fs to complete (smart polling)... *****")
      await waitForJobCompletion(iris, jobId)
      

      /* Obtain inbound repository_id from Inbound logs */
      const searchPhrase = `to ${faxNumber}. Authenticating call...`
      const result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithTimestamp(gteTimestamp, searchPhrase), {
        description: 'Authenticating call (inbound freeswitch controller)',
        pollInterval: 10000,
        maxWaitTime: 120000
      })
      assert.isAbove(result.body.rawResponse.hits.total, 0, "Log not found on ecfax-inbound-freeswitch-controller")
      repositoryId = result.body.rawResponse.hits.hits[0]._source.repository_id
      // spanky = await iris.getPrincipalSubscription({subscriptionId: inboundSubscriptionId})
      // principalsubId = spanky.body._embedded.db_principal_subscriptions[0].principal_subscription_id
    })
    
    it('C45902: ACS > Subscription=INACTIVE > Validate INBOUND rejects the call  @regression ', async function _() {
      addContext(this, `jobId: ${jobId}\n`)
      addContext(this, `repository_id: ${repositoryId}\n`)

      let searchPhrase; let result

      searchPhrase = "New incoming call from sofia/external/"
      result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
        description: 'New incoming call',
        pollInterval: 10000,
        maxWaitTime: 120000
      })
      assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : New incoming call`)
      addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

      const acsEndpoint = inboundSubscriptionbyFaxnumber.replace("{fax_number}", faxNumber)
      searchPhrase = `Calling ACS with url: ${acsEndpoint}`
      result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
        description: 'Calling ACS',
        pollInterval: 10000,
        maxWaitTime: 120000
      })
      assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Calling ACS`)
      addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

      searchPhrase = "ACS returned: "
      result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
        description: 'ACS returned',
        pollInterval: 10000,
        maxWaitTime: 120000
      })
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log Not Found for : ACS returned`)
      const acsReturnedMessage = result.body.rawResponse.hits.hits[0]._source.message
      addContext(this, `\n${acsReturnedMessage}\n`)
      const acsReturnedMessageArray = acsReturnedMessage.toString().split("ACS returned:")
      const acsAccountDetails = JSON.parse(acsReturnedMessageArray[1].trim())
      assert.equal(acsAccountDetails.subscription_id,  inboundSubscriptionId)
      assert.equal(acsAccountDetails.status,           "INACTIVE")

      searchPhrase = "Rejecting call due to: DID_NOT_ACTIVE"
      result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
        description: 'Rejecting call due to: DID_NOT_ACTIVE',
        pollInterval: 10000,
        maxWaitTime: 120000
      })
      assert.isAbove(result.body.rawResponse.hits.total, 0, `Log Not Found for : Rejecting call due to: DID_NOT_ACTIVE `)
      addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n\n`)

      searchPhrase = "Rxfax was not called. Discarding call."
      result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
        description: 'Rxfax was not called. Discarding call.',
        pollInterval: 10000,
        maxWaitTime: 120000
      })
      assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Rxfax was not called. Discarding call.`)
      addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)
    })

    after(async () => {
      /* Update inbound subscription status = ACTIVE */
      const payloadStatus = {"status": "ACTIVE"}
        await iris.patchSubscription({subscriptionId: inboundSubscriptionId, reqPayload: payloadStatus})
      
    })
})