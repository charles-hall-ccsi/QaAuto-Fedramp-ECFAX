/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */

const { config, assert, addContext } = require('../../helpers/common_libs')
const IRIS = require('../../helpers/apis/IRIS')

const iris = new IRIS()
// const EAPI = require('../../helpers/apis/EAPI')

// const eapi = new EAPI()
const { waitForJobCompletion } = require('../../helpers/utils')

let outboundServicekey
let unassignedDID = ''

/**
 * Description : UNASSIGNED DID Inbound Validation
 * TestRail IDs: C45897
 * JIRA Tickets: 
* */
describe ('UNASSIGNED DID Inbound Validation', () => {
  let jobId
  let jobResponse
    
    before(async () => {
      outboundServicekey = config.get('account_details.outbound_servicekey');

      /* Get an available unassigned DID */
      console.log("***** Fetching available unassigned DID *****")
      const faxNumbersResult = await iris.getFaxNumbers({
        queryParams: { status: 'AVAILABLE', include_subscription_info: true, size: 1000, sort: 'asc' }
      })
      assert.isAbove(faxNumbersResult.body.length, 0, 'No available unassigned DIDs found')
      unassignedDID = faxNumbersResult.body[0].fax_number.toString()
      console.log(`Using unassigned DID: ${unassignedDID}`)

      /* Send Fax from IRIS */
      console.log("***** Send Fax from IRIS API *****")
      const faxMetadata = {
        "workflow_name": "ecfax-send",
        "job_data":{
           "originator":{
              "service_key":outboundServicekey
            },
           "fax_recipient":{
              "name":"Consensus Global LLC Inc.",
              "company":"Consensus Cloud Solutions  ",
              "fax_number":unassignedDID,
              "cover_page":{
                 "subject": "Testing QA Auto",
                 "message": "Unassigned DID Test message"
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
      console.log(`jobId: ${jobId}`)
      

      /* Wait till IRIS workflow completes */
      console.log("***** Waiting for IRIS job to complete (smart polling)... *****")
      jobResponse = await waitForJobCompletion(iris, jobId)
    })
    
    it('C45897: SendFax > To DID > UNASSIGNED > Validate ERROR message is logged and sender is notified  @tiff_comp  @pdf_comp  @func_tiff_comp  @func_pdf_comp @regression  ', async function _() {
      addContext(this, `jobId: ${jobId}\n`)
      addContext(this, `unassigned DID: ${unassignedDID}\n`)

      /* Verify the job metadata shows sip_term_status: 404 for the unassigned DID */
      const { fssend } = jobResponse.body.metadata
      assert.exists(fssend, 'fssend metadata not found in job response')
      assert.isArray(fssend.attempt_logs, 'attempt_logs not found in fssend metadata')
      assert.isAbove(fssend.attempt_logs.length, 0, 'No attempt logs found')

      const sipStatus404Attempt = fssend.attempt_logs.find(a => a.sip_term_status === 404)
      assert.exists(sipStatus404Attempt, `No attempt with sip_term_status: 404 found for DID ${unassignedDID}`)
      addContext(this, `\nAttempt with sip_term_status 404: ${JSON.stringify(sipStatus404Attempt, null, 2)}\n`)

      /* Verify fax was not sent successfully */
      assert.isFalse(fssend.fax_sent, 'Fax should not have been sent to an unassigned DID')
      addContext(this, `fax_sent: ${fssend.fax_sent}\n`)
      addContext(this, `fax_status_code: ${fssend.fax_status_code}\n`)
    })
})