/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */
const { config, assert } = require('../../helpers/common_libs')
const { pollJobStatus } = require('../../helpers/utils')
const IRIS = require('../../helpers/apis/IRIS')

const iris = new IRIS()
const EAPI = require('../../helpers/apis/EAPI')

const eapi = new EAPI()

const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')

/**
 * set request payloads for API requests into constant variables
* */
const requestBody = require('../../helpers/datasources/eapi_postfax.json')

/**
 * Description: Tests Notification System INBOUND fax message end-to-end workflow
 * 
* */

describe ('C66779 > Fedramp Notification System OUTBOUND/INBOUND (return characters) ', () => {
  let correlationIdOut; let repositoryIdOut;

  before(async () => {
    /* Send Fax from EAPI */
    console.log("***** Send Fax from EAPI *****")

    requestBody.destinations[0].fax_number = config.get('account_details.did')
    requestBody.destinations[0].to_name = `Test name \r \n \\`
    requestBody.fax_options.tsid = '1'
    const headers = {
      'service-key': config.get('account_details.outbound_servicekey')
    }
    const result = await eapi.postFax({
      additionalHeaders: headers, reqPayload: requestBody
    })
    const jobId = result.body[0].job_id
    console.log(`jobId: ${jobId}`)

    /* Obtain Outbound repository_id and correlation_id */
    console.log("***** Obtain Outbound repository_id and correlation_id *****")

    repositoryIdOut = result.body[0].fax_id
    correlationIdOut = result.headers['x-correlation-id']
    console.log(`outbound repository_id: ${repositoryIdOut}`)
    console.log(`outbound correlation_id: ${correlationIdOut}`)

    /* Wait till IRIS send-fs event is complete and successful */
    console.log("***** Polling for IRIS send-fs to complete... *****")

    const result2 = await pollJobStatus(() => iris.getJob({jobId}), 300000, 10000)

    assert.equal(result2.body.status.activity_state, "COMPLETE")
  })

  it('C66779: POLLER - OUTBOUND > Validate correct "to_name" was posted @regression ', async () => {
    console.log("***** Read and validate Poller Logs for Outbound Notifications - OPENSEARCH *****")

    const payloadP = opensearchFilter.returnLogswithRepoidandProgram(repositoryIdOut, "notify-poller")
    const resultP = await opensearch.getMessagesDashboard({queryBody: payloadP})
    const messagesPoller = resultP.body.rawResponse.hits.hits
    for(const hits of messagesPoller) {
      /* eslint no-underscore-dangle: ["error", { "allow": ["_source"] }] */
      const event = hits._source
      console.log(event.message)
      if(event.message.includes("Publishing message to 'ecfax-notifications' SNS topic: {\"notify_info\":{\"EMAIL\":")) {
        assert.include(event.message, `"to_name":"Test name`)
      }
    }
  })

  it('C66779: EMAIL > OUTBOUND message > Validate correct "to_name" was posted @regression', async () => {
    console.log("***** Read and validate Worker-Email Logs for Outbound Notifications - OPENSEARCH *****")

    const payloadE = opensearchFilter.returnLogswithRepoidandProgram(correlationIdOut, "notify-worker-email")
    const resultE = await opensearch.getMessagesDashboard({queryBody: payloadE})
    const messagesEmail = resultE.body.rawResponse.hits.hits

    for(const hits of messagesEmail) {
      const event = hits._source
      console.log(event.message)
      if (event.message.includes("Fstor Event Data attached is")) {
        assert.include(event.message, `repositoryId=${repositoryIdOut}`)
        assert.include(event.message, `repositoryStatus=STORED`)
        assert.include(event.message, `direction=OUTBOUND`)
        assert.include(event.message, `toName=Test name   \\`)
      }
    }
  })
})