/* eslint-disable no-await-in-loop */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */
const delay = require('delay')
const { config, assert, addContext, uuid, lodash: { random }, moment } = require('../../helpers/common_libs')
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const FSSendSSH = require('../../helpers/ssh');
const { unixTimeGenerator } = require('../../helpers/utils')


/**
 * set Test Data account details into constant variables
* */
const faxNumber = config.get('account_details.did')
/**
 * FreeSwitch Connection details
 */
const fssendHost = config.get('fssend.host')
const fssendUsername = config.get('fssend.username')
const fssendPassword = config.get('fssend.password')

/**
 * Test Scenarios
* */
const testsTSID = [
  {
	  "send_tsid": `AA;,?:@&=+$-_.\\!TestCases`,
    "expected_tsid": `AA`
  },
  {
	  "send_tsid": `AA;,/?:@&=+$-_.~*()#%Test`,
    "expected_tsid": `AA`
  },
  {
	  "send_tsid": `{A[56]xx=91>xxxxxxA}`,
    "expected_tsid": `A56xx91xxxxxxA`
  },
  {
	  "send_tsid": `A[_A-0-]+Te/stCa\\ses`,
    "expected_tsid": `AA0TestCaes`
  },
  {
	  "send_tsid": `QAA-Za-z0-9;,/?:Test`,
    "expected_tsid": `QAAZaz09`
  },
  {
	  "send_tsid": `AA@&=+  $-_.AA `,
    "expected_tsid": `AAhimBHAA`
  },
  {
	  "send_tsid": `AA! ~*( )#%AA`,
    "expected_tsid": `AA202023AA`
  },
  {
	  "send_tsid": `QAtest#AA元気ですかAA`,
    "expected_tsid": `unknown`
  },
  {
	  "send_tsid": `AA어떻게 지내세요AA`,
    "expected_tsid": `unknown`
  },
  {
	  "send_tsid": `AA@&=+  himBH_.AA`,
    "expected_tsid": `AAhimBHAA`
  },
  {
	  "send_tsid": ``,
    "expected_tsid": `unknown`
  }
]

const testsCallerID = [
  {
	  "send_caller_id": `1205?6190179`,
    "expected_caller_id": `1205`
  },
  {
	  "send_caller_id": `1205+6190179`,
    "expected_caller_id": `1205`
  },
  {
	  "send_caller_id": `+12056190179`,
    "expected_caller_id": `12056190179`
  },
  {
	  "send_caller_id": `?12056190179`,
    "expected_caller_id": `12056190179`
  },
  {
	  "send_caller_id": ``,
    "expected_caller_id": `0000000000`
  }
]


/**
 * Description : Send fax from FS : Custom TSID and Caller ID Tests
 * TestRail IDs: C74155, C75060
 * JIRA Tickets: IRIS-473
* */
describe ('Send fax from FreeSwitch : Custom TSID and CallerId Tests', () => {
    let gteTimestamp
    let startTime
    let originationUUID
    let attemptId
    let originationCallerIdNumber
    let tsid
    const originationCallerIdName = faxNumber
    const toDID = faxNumber
    const fileName = '/tmp/b93046b1-1be6-4f3a-87e8-b64527d4a7a8.tif'
    let command
    let commandStatus
    let repositoryId

    before(async() => {
        await FSSendSSH.getSSHConnection({ ipAddress: fssendHost, user: fssendUsername, secret: fssendPassword })
    })

    testsTSID.forEach((test) => {
      it(`C74155: SendFax via FSSend > Validate fax successfully received with different CSID combination  @tiff_comp  @pdf_comp  @func_tiff_comp  @func_pdf_comp`, async function () {
        gteTimestamp = await unixTimeGenerator(0)
        startTime = moment().utc().format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
        originationUUID = uuid.v4()
        attemptId = uuid.v4()
        originationCallerIdNumber = faxNumber
        command = `fs_cli -x "originate {origination_uuid=${originationUUID},fax_enable_t38=false,fax_enable_t38_request=false,start_time=${startTime},ignore_early_media=true,fax_verbose=true,fax_use_ecm=true,origination_caller_id_number='${originationCallerIdNumber}',origination_caller_id_name='${originationCallerIdName}',fax_ident='${test.send_tsid}',attemptId=${attemptId}_0,sip_h_X-FaxID=b93046b1-1be6-4f3a-87e8-b64527d4a7a8}sofia/gateway/efaxsend/${toDID} &txfax(${fileName})"`
        addContext(this, `Case : Send tsid : ${test.send_tsid} \n` )
        addContext(this, command)

        await delay(20000)
        commandStatus = await FSSendSSH.excuteCommand(command)
        console.log(commandStatus)
        assert.include(commandStatus, "OK", `fs_cli not successful`)  
        await delay(20000)

        let searchPhrase; let payload; let result
        /* Obtain inbound repository_id from Inbound logs */
        searchPhrase = `to ${toDID}. Authenticating call...`
        payload = opensearchFilter.inboundLogsWithTimestamp(gteTimestamp, searchPhrase)
        result = await opensearch.getMessagesDashboard({queryBody: payload})
        assert.isAbove(result.body.rawResponse.hits.total, 0, "Log not found on ecfax-inbound-freeswitch-controller")
        addContext(this, `\n\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)
        repositoryId = result.body.rawResponse.hits.hits[0]._source.repository_id
        console.log(`repository_id: ${repositoryId}`)
        await delay(20000)

        /* Inbound Logs verification for TSID */
        searchPhrase = `Fax negotiated with rate: 9600, ecm status: on, TSID: ${test.expected_tsid}`
        payload = opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase)
        result = await opensearch.getMessagesDashboard({queryBody: payload})
        assert.isAbove(result.body.rawResponse.hits.total, 0, `Log Not Found for : Fax negotiated with rate: 9600, ecm status: on, TSID: ${test.expected_tsid}`)
        addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)
        await delay(20000)

        searchPhrase = `Fax Summary:`
        payload = opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase)
        result = await opensearch.getMessagesDashboard({queryBody: payload})
        assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Fax Summary`)
        const vaLogging = result.body.rawResponse.hits.hits[0]._source.message
        addContext(this, `\n${vaLogging}\n`)
        const vaLog = vaLogging.toString().split("Fax Summary: ")
        const va = JSON.parse(vaLog[1].trim())
        assert.equal(va.tsid,    test.expected_tsid)
        await delay(20000)

        searchPhrase = "Fstor body: "
        payload = opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase)
        result = await opensearch.getMessagesDashboard({queryBody: payload})
        assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : FSTOR body`)
        const metadataToFstorMessage = result.body.rawResponse.hits.hits[0]._source.message
        addContext(this, `\n${metadataToFstorMessage}\n`)
        const metadataToFstorMessageArray = metadataToFstorMessage.toString().split("body: ")
        const metadataToFstor = JSON.parse(metadataToFstorMessageArray[1].trim())
        assert.equal(metadataToFstor.originating_fax_tsid,   test.expected_tsid)
        await delay(20000)

        searchPhrase = "SQS SendToSQS() sendToSQSParams:"
        payload = opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase)
        result = await opensearch.getMessagesDashboard({queryBody: payload})
        assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : USAGE params`)
        const metadataToUsageMessage = result.body.rawResponse.hits.hits[0]._source.message
        addContext(this, `\n${metadataToUsageMessage}`)
        const metadataToUsagerMessageArray = metadataToUsageMessage.toString().split("SQS SendToSQS() sendToSQSParams: ")
        const metadataToUsageMessageBody = JSON.parse(metadataToUsagerMessageArray[1].trim())
        const metadataToUsage = JSON.parse(metadataToUsageMessageBody.MessageBody)
        assert.equal(metadataToUsage.fax_summary.tsid,    test.expected_tsid)
      })
    })
  
    testsCallerID.forEach((test) => {
      it(`C75060: SendFax via FSSend > Validate fax successfully received with different caller id combination  @tiff_comp  @pdf_comp  @func_tiff_comp  @func_pdf_comp`, async function () {
        gteTimestamp = await unixTimeGenerator(0)
        startTime = moment().utc().format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
        originationUUID = uuid.v4()
        attemptId = uuid.v4()
        tsid = `C75060${  random(10000, 99999)}`
        originationCallerIdNumber = test.send_caller_id
        command = `fs_cli -x "originate {origination_uuid=${originationUUID},fax_enable_t38=false,fax_enable_t38_request=false,start_time=${startTime},ignore_early_media=true,fax_verbose=true,fax_use_ecm=true,origination_caller_id_number='${originationCallerIdNumber}',origination_caller_id_name='${originationCallerIdName}',fax_ident='${tsid}',attemptId=${attemptId}_0,sip_h_X-FaxID=b93046b1-1be6-4f3a-87e8-b64527d4a7a8}sofia/gateway/efaxsend/${toDID} &txfax(${fileName})"`
        addContext(this, `Case : Send callerid : ${test.send_caller_id} \n` )
        addContext(this, command)

        await delay(20000)
        commandStatus = await FSSendSSH.excuteCommand(command)
        console.log(commandStatus)
        assert.include(commandStatus, "OK", `fs_cli not successful`)
        await delay(20000)

        let searchPhrase; let payload; let result
        /* Obtain inbound repository_id from Inbound logs */
        searchPhrase = `to ${toDID}. Authenticating call...`
        payload = opensearchFilter.inboundLogsWithTimestamp(gteTimestamp, searchPhrase)
        result = await opensearch.getMessagesDashboard({queryBody: payload})
        assert.isAbove(result.body.rawResponse.hits.total, 0, "Log not found on ecfax-inbound-freeswitch-controller")
        addContext(this, `\n\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)
        repositoryId = result.body.rawResponse.hits.hits[0]._source.repository_id
        console.log(`repository_id: ${repositoryId}`)
        await delay(20000)

        /* Inbound Logs verification for CallerID */
        searchPhrase = `Fax negotiated with rate: 9600, ecm status: on, TSID: ${tsid}`
        payload = opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase)
        result = await opensearch.getMessagesDashboard({queryBody: payload})
        assert.isAbove(result.body.rawResponse.hits.total, 0, `Log Not Found for : Fax negotiated with rate: 9600, ecm status: on, TSID: ${tsid}`)
        addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)
        await delay(20000)
        
        searchPhrase = `Fax Summary:`
        payload = opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase)
        result = await opensearch.getMessagesDashboard({queryBody: payload})
        assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Fax Summary`)
        const vaLogging = result.body.rawResponse.hits.hits[0]._source.message
        addContext(this, `\n${vaLogging}\n`)
        const vaLog = vaLogging.toString().split("Fax Summary: ")
        const va = JSON.parse(vaLog[1].trim())
        assert.equal(va.caller_id, `+${test.expected_caller_id}`, `caller_id does not match for VA Fax Summary`)
        await delay(20000)    

        searchPhrase = "Fstor body: "
        payload = opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase)
        result = await opensearch.getMessagesDashboard({queryBody: payload})
        assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : FSTOR body`)
        const metadataToFstorMessage = result.body.rawResponse.hits.hits[0]._source.message
        addContext(this, `\n${metadataToFstorMessage}\n`)
        const metadataToFstorMessageArray = metadataToFstorMessage.toString().split("body: ")
        const metadataToFstor = JSON.parse(metadataToFstorMessageArray[1].trim())
        assert.equal(metadataToFstor.originating_fax_number, `+${test.expected_caller_id}`, `Incorrect originating_fax_number/caller_id posted to FSTOR`)
        await delay(20000)

        searchPhrase = "SQS SendToSQS() sendToSQSParams:"
        payload = opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase)
        result = await opensearch.getMessagesDashboard({queryBody: payload})
        assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : USAGE params`)
        const metadataToUsageMessage = result.body.rawResponse.hits.hits[0]._source.message
        addContext(this, `\n${metadataToUsageMessage}`)
        const metadataToUsagerMessageArray = metadataToUsageMessage.toString().split("SQS SendToSQS() sendToSQSParams: ")
        const metadataToUsageMessageBody = JSON.parse(metadataToUsagerMessageArray[1].trim())
        const metadataToUsage = JSON.parse(metadataToUsageMessageBody.MessageBody)
        assert.equal(metadataToUsage.fax_summary.caller_id, `+${test.expected_caller_id}`, `Incorrect caller_id posted to USAGE`)
    })
  })
})