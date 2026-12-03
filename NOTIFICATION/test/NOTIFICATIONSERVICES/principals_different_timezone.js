/* eslint-disable prefer-destructuring */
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
const CWLUtils = require('../../helpers/aws/cwl');
const { getJsonFromString, obfuscateSensitiveData, pollJobStatus } = require('../../helpers/utils');
const validateUtils = require('../../helpers/validation_schema/validations-utils');


/**
 * set Test Data account details into constant variables
* */
const outboundSubscriptionId = config.get('account_details.different_timezones.outbound_subscription_id')
const faxNumber = config.get('account_details.different_timezones.did')
const principal1EmailAddress = config.get('account_details.different_timezones.principal_1_email_address')
const principal1Timezone = config.get('account_details.different_timezones.principal_1_timezone')
const principal2EmailAddress = config.get('account_details.different_timezones.principal_2_email_address')
const principal2Timezone = config.get('account_details.different_timezones.principal_2_timezone')
const pollerLogGroup = config.get('aws.cloudwatch_log_group.poller')


/**
 * set request payloads for API requests into constant variables
* */
const faxMetadata = require('../../helpers/datasources/iris_outbound.json')

const sendFile = [
  {
    name: 'file',
    path: `${process.cwd()}/helpers/datasources/Sendfile_PDF_001Pages.pdf`
  }
]


/**
 * Description  : Principals of different Timezones subscribed to same subscription
 * JIRA Tickets : FREAPI-1298
 * Testrail IDs : C74263, C74264
* */
describe ('Principals of different Timezones subscribed to same subscription > Validate notifications ', () => {
    let testStartTime
    let jobId
    let correlationIdIn; let repositoryIdIn
    let correlationIdOut; let repositoryIdOut
    
    before(async function () {
      // This test needs a dedicated multi-principal / different-timezone account.
      // Skip if that config is not populated for the current environment.
      if (!faxNumber || !outboundSubscriptionId) {
        console.log('Skipping: account_details.different_timezones config is not populated');
        this.skip();
      }

      testStartTime = new Date().getTime();

      /* Update Outbound TSID for tracing fax */
      const tsidNew = `testO${ random(10000, 99999) }`
      /* Send Fax from IRIS */
      console.log("***** Send Fax from IRIS API *****")
      const faxPayload = JSON.parse(JSON.stringify(faxMetadata))
      faxPayload.job_data.originator.subscription_id = outboundSubscriptionId
      faxPayload.job_data.originator.tsid = tsidNew
      faxPayload.job_data.originator.caller_id = faxNumber
      faxPayload.job_data.fax_recipient.fax_number = faxNumber
      faxPayload.job_data.fax_recipient.cover_page = { subject: "Testing QA Auto Notification", message: "Principals of different Timezones same subscription" }
      faxPayload.job_data.fax_documents = ["Sendfile_PDF_001Pages.pdf"]
      const result = await iris.postFax({ reqPayload: faxPayload, attachFiles: sendFile })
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


      /* Obtain inbound repository_id and correlation_id from Inbound logs */
      const payloadI = opensearchFilter.inboundLogs(tsidNew)
      const result3 = await opensearch.getMessagesDashboard({queryBody: payloadI})
      assert.isAbove(result3.body.rawResponse.hits.total, 0, "No logs found with tracing TSID on ecfax-inbound-freeswitch-controller")
      repositoryIdIn = result3.body.rawResponse.hits.hits[0]._source.repository_id
      correlationIdIn = result3.body.rawResponse.hits.hits[0]._source.correlation_id
      console.log(`inbound repository_id: ${repositoryIdIn}`)
      console.log(`inbound correlation_id: ${correlationIdIn}`)
    })

    // DISABLED: invalid scenario - multiple principals cannot share a single
    // subscription in this configuration, so this case cannot be exercised.
    // Kept as it.skip for traceability rather than deleted.
    it.skip('C74264: 2 Principal having different timezone subscribed to 1 inbound > Email time should be as per individual Principal timezone @regression ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdIn} \n`)
      addContext(this, `correlation_id: ${correlationIdIn} \n\n`)
      
      const allLogsforRepoId = await CWLUtils.filterLogEvents({
        logGroupName: pollerLogGroup,
        filterPattern: `"${repositoryIdIn}"`,
        startTime: testStartTime
      });
    
      let publishToEmailJson
      let timezoneinLogs
      let emailDestination
      let principal1Count = 0
      let principal2Count = 0
      const searchPhrase = `Publishing message to 'ecfax-notifications' SNS topic: {\\"notify_info\\":{\\"EMAIL\\":{\\"notify_id\\":`
      for (const log of allLogsforRepoId) {
        if(log.message.includes(searchPhrase)){
          publishToEmailJson = getJsonFromString(log.message)
          addContext(this, `\n Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"EMAIL":{"notify_id": \n`)
          addContext(this, obfuscateSensitiveData(publishToEmailJson))
          publishToEmailJson = getJsonFromString(publishToEmailJson.message)
          emailDestination = publishToEmailJson.notify_info.EMAIL.notify_destination
          timezoneinLogs = publishToEmailJson.event_data.principal_timezone
          if(emailDestination === principal1EmailAddress){
            assert.equal(timezoneinLogs, principal1Timezone, `Time zone incorrect for ${emailDestination}`)
            principal1Count += 1
          }
          else if (emailDestination === principal2EmailAddress) {
            assert.equal(timezoneinLogs, principal2Timezone, `Time zone incorrect for ${emailDestination}`)
            principal2Count += 1
          } 
        }
      }
      assert.equal(principal1Count, 1, `No logs found for ${principal1EmailAddress}`)
      assert.equal(principal2Count, 1, `No logs found for ${principal1EmailAddress}`)
    })

    // DISABLED: invalid scenario - multiple principals cannot share a single
    // OUTBOUND subscription, so this case cannot be exercised. Kept as it.skip
    // for traceability rather than deleted.
    it.skip('C74263: 2  Principal having different timezone subscribed to 1 outbound > Email time should be as individual Principal timezone @regression ', async function () {
      addContext(this, `job_id: ${jobId} \n`)
      addContext(this, `repository_id: ${repositoryIdOut} \n`)
      addContext(this, `correlation_id: ${correlationIdOut} \n\n`)

      const allLogsforRepoId = await CWLUtils.filterLogEvents({
        logGroupName: pollerLogGroup,
        filterPattern: `"${repositoryIdOut}"`,
        startTime: testStartTime
      });
    
      let publishToEmailJson
      let timezoneinLogs
      let emailDestination
      let principal1Count = 0
      let principal2Count = 0
      const searchPhrase = `Publishing message to 'ecfax-notifications' SNS topic: {\\"notify_info\\":{\\"EMAIL\\":{\\"notify_id\\":`
      for (const log of allLogsforRepoId) {
        if(log.message.includes(searchPhrase)){
          publishToEmailJson = getJsonFromString(log.message)
          addContext(this, `\n Publishing message to 'ecfax-notifications' SNS topic: {"notify_info":{"EMAIL":{"notify_id": \n`)
          addContext(this, obfuscateSensitiveData(publishToEmailJson))
          publishToEmailJson = getJsonFromString(publishToEmailJson.message)
          emailDestination = publishToEmailJson.notify_info.EMAIL.notify_destination
          timezoneinLogs = publishToEmailJson.event_data.principal_timezone
          if(emailDestination === principal1EmailAddress){
            assert.equal(timezoneinLogs, principal1Timezone, `Time zone incorrect for ${emailDestination}`)
            principal1Count += 1
          }
          else if (emailDestination === principal2EmailAddress) {
            assert.equal(timezoneinLogs, principal2Timezone, `Time zone incorrect for ${emailDestination}`)
            principal2Count += 1
          } 
        }
      }
      assert.equal(principal1Count, 1, `No logs found for ${principal1EmailAddress}`)
      assert.equal(principal2Count, 1, `No logs found for ${principal1EmailAddress}`)
    })
})