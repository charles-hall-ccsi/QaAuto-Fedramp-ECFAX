/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */

// const jsonpath = require('jsonpath')
const path = require('path')
const FSTOR = require('../../helpers/apis/FSTOR')
const { waitForJobCompletion, waitForLog, obfuscateSensitiveData } = require('../../helpers/utils')
const { config, assert, lodash: { toNumber }, addContext } = require('../../helpers/common_libs')
const metadataJsonContent = require('../../helpers/datasource/iris_send_api.json')
const IRIS = require('../../helpers/apis/IRIS')
const USAGE = require('../../helpers/apis/USAGE')
const Opensearch = require('../../helpers/apis/OPENSEARCH')
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const endpoints = require('../../helpers/apis/endpoints')
const { createBoundDateTime } = require('../../helpers/utils')

const iris = new IRIS()

const validPdf = 'validPdf.pdf';
const fstor = new FSTOR()
const usage = new USAGE()
const opensearch = new Opensearch()

/**
 * set API endpoints, AWS SQS, S3 links and names into constant variables
* */
const inboundSubscriptionbyFaxnumber = config.get('apis.acs_api.baseUrl') + endpoints.psrv.inboundsubscriptionbyfaxnumber
const s3Bucket = config.get('aws.s3.inbound_fir_images')
const fstorReceivedFaxesUrl = config.get('apis.fstor_api.baseUrl') + endpoints.fstor.fmr.receivedfaxes
const sqsUsage = config.get('aws.sqs.usage')

let totalPages = 0;
let serviceKey = ''
let faxNumber = ''
let inboundSubscriptionId = ''
let csid = ''
let tenantId = ''
let accountId = ''
let inboundServicekey = ''
// const TSID = ''
const TSID_NEW = `auto${Math.floor((Math.random() * (99999 - 10000 + 1) + 10000))}`
let NAMER = ''
let jobId = ''
let repositoryId = ''
let correlationId = ''
let metadataToFstor = ''
let fstorApiResponse = ''
let metadataToUsage = ''
let usageApiSummary = ''
// const endTime = ''
let startTime = ''


async function metadata(json, pdf) {
  const filePath = path.join(`${process.cwd()}`, 'helpers', 'datasource', 'irisAPI', `${pdf}`);
  const res = await iris.postIRISSend({
    additionalHeaders: {},
    allowErrors: false,
    payload: { metadata: json },
    type: 'multipart',
    attach: { file: filePath }
  })

  return res;
}

describe('Fedramp INBOUND System end-to-end workflow', () => {

  before('set latest data from config file', async function beforeHook() {
    // Set timeout to 15 minutes for this hook (job processing can take time)
    this.timeout(900000);
    
    serviceKey = config.get('account_details.outbound_servicekey');
    faxNumber = config.get('account_details.did');
    inboundSubscriptionId = config.get('account_details.inbound_subscription_id');
    csid = config.get('account_details.csid');
    tenantId = config.get('account_details.tenant_id');
    accountId = config.get('account_details.account_id');
    inboundServicekey = config.get('account_details.inbound_servicekey');
    NAMER = config.get('account_details.did').toString();

    //  Send a fax
    metadataJsonContent.job_data.originator.service_key = serviceKey
    metadataJsonContent.job_data.originator.tsid = TSID_NEW
    metadataJsonContent.job_data.fax_recipient.fax_number = faxNumber
    metadataJsonContent.job_data.fax_recipient.name = NAMER
    const res = await metadata(metadataJsonContent, validPdf)

    jobId = res.body.job_id
    // module.exports.jobId = res.body.job_id;
    // console.log('job is ' + jobId)

    /* Wait till IRIS send-fs event is complete and successful using smart polling */
    console.log("***** Waiting for IRIS send-fs to complete (smart polling)... *****")
    const jobResult = await waitForJobCompletion(iris, jobId, {
      maxWaitTime: 720000  // 12 minutes max wait time
    })

    // Extract actual page count from job metadata
    if (jobResult.body && jobResult.body.metadata && jobResult.body.metadata.rast) {
      totalPages = jobResult.body.metadata.rast.pages
    } else if (jobResult.body && jobResult.body.metadata && jobResult.body.metadata.fssend) {
      totalPages = jobResult.body.metadata.fssend.attempt_logs[0].total_pages
    }
    console.log(`Total pages from job: ${totalPages}`)

    /* Verify fax was delivered before checking inbound logs */
    const fssend = jobResult.body.metadata && jobResult.body.metadata.fssend
    if (!fssend || !fssend.fax_sent) {
      const lastAttempt = fssend && fssend.attempt_logs && fssend.attempt_logs[fssend.attempt_logs.length - 1]
      const failReason = lastAttempt ? `sip_term_status: ${lastAttempt.sip_term_status}, fax_result_text: ${lastAttempt.fax_result_text}` : 'unknown'
      throw new Error(`Fax was not delivered to inbound system (fax_sent: false). Last attempt: ${failReason}`)
    }

    /* Obtain inbound repository_id and correlation_id from Inbound logs using polling */
    const result3 = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithCsid(TSID_NEW), {
      description: `inbound logs with TSID ${TSID_NEW}`,
      pollInterval: 10000,
      maxWaitTime: 180000
    })
    
    assert.isAbove(result3.body.rawResponse.hits.total, 0, "No logs found with tracing TSID on ecfax-inbound-fs-controller")
    repositoryId = result3.body.rawResponse.hits.hits[0]._source.repository_id
    if (result3.body.rawResponse.hits.hits[0]._source.correlation_id === '') {
      correlationId = result3.body.rawResponse.hits.hits[1]._source.correlation_id
    }
    else {
      correlationId = result3.body.rawResponse.hits.hits[0]._source.correlation_id
    }
    
  });

  it('C44937: Send Fax > PDF > Validate SUCCESS message when Inbound receives and Process Fax without errors @smoke @prod  @tiff_comp  @pdf_comp @regression @charles', async function _() {
    // Set timeout to 5 minutes for this test (inbound processing can take time)
    this.timeout(300000);
    
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)

    console.log("C44937-- Start")

    let searchPhrase; let result

    // Poll for callover first - this ensures all inbound logs are indexed before we check them
    searchPhrase = `"state":"callover"`
    result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: 'state:callover (inbound processing complete)'
    })
    assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : state:callover`)
    addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

    // Extract actual pages received from callover log
    const calloverMessage = result.body.rawResponse.hits.hits[0]._source.message
    const calloverData = JSON.parse(calloverMessage.substring(calloverMessage.indexOf('{')))
    const pagesReceived = calloverData.pages_received

    searchPhrase = "New incoming call from sofia/external/"
    result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: 'New incoming call',
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : New incoming call`)
    addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)

    searchPhrase = "Authenticating call..."
    result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: 'Authenticating call',
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Authenticating call`)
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
    assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : ACS returned`)
    const acsReturnedMessage = result.body.rawResponse.hits.hits[0]._source.message
    addContext(this, `\n${acsReturnedMessage}\n`)
    const acsReturnedMessageArray = acsReturnedMessage.toString().split("ACS returned:")
    const acsAccountDetails = JSON.parse(acsReturnedMessageArray[1].trim())
    assert.equal(acsAccountDetails.subscription_id, inboundSubscriptionId)
    assert.equal(acsAccountDetails.tenant_id, tenantId)
    assert.equal(acsAccountDetails.account_id, accountId)
    assert.equal(acsAccountDetails.servicekey, inboundServicekey)
    assert.equal(acsAccountDetails.service_type, "FAX_INBOUND")
    assert.equal(acsAccountDetails.fax_number, faxNumber)
    assert.equal(acsAccountDetails.attributes.csid, csid)
    assert.equal(acsAccountDetails.attributes.brand, "ECFAX")

    searchPhrase = "Fax negotiated"
    result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: 'Fax negotiated',
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert(result.body.rawResponse.hits.total >=1, `Log Not Found for : Fax negotiated`)
    addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n\n`)

    const repoId = repositoryId
    for (let i = 0; i < pagesReceived; i += 1) {
      const pagePhrase = `Received page #${i + 1}`
      // Poll: individual "Received page #N" log lines may be indexed after the
      // callover log, so a one-shot read can race OpenSearch indexing.
      // eslint-disable-next-line no-await-in-loop
      result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repoId, pagePhrase), {
        description: pagePhrase,
        pollInterval: 10000,
        maxWaitTime: 120000
      })
      assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : ${pagePhrase}`)
      addContext(this, `${result.body.rawResponse.hits.hits[0]._source.message}\n`)
    }
  })

  it('C45660 & C45898: Inbound CSID @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)

    const searchPhrase = `"csid":"${csid}"`
    const result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: `"csid":"${csid}"`,
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert.isAbove(result.body.rawResponse.hits.total, 0, `Log Not Found for : "csid":"${csid}"`)
    addContext(this, result.body.rawResponse.hits.hits[0]._source.message)
  })

  it('C45660 & C50537: send_csid  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)

    const searchPhrase = `TSID: ${TSID_NEW}`
    const result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: `TSID: ${TSID_NEW}`,
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert.isAbove(result.body.rawResponse.hits.total, 0, `Log Not Found for : TSID: ${TSID_NEW}`)
    addContext(this, result.body.rawResponse.hits.hits[0]._source.message)
  })


  /* ********************************** */
  /*      VA Logging Capabilities       */
  /* ********************************** */
  it('C54478: Send Fax > Validate VA Required Logging Capabilities  @smoke @prod  @tiff_comp  @pdf_comp  @regression ', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)

    const searchPhrase = `Fax Summary:`
    const result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: 'Fax Summary',
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Fax Summary`)

    const vaLogging = result.body.rawResponse.hits.hits[0]._source.message
    addContext(this, vaLogging)
    const vaLog = vaLogging.toString().split("Fax Summary: ")
    const va = JSON.parse(vaLog[1].trim())
    assert.hasAllKeys(va, ["fax_id", "did", "correlation_id", "caller_id", "tsid", "sip_call_id", "time", "pages", "duration"])
    assert.equal(va.fax_id, repositoryId, `fax_id does not match`)
    assert.equal(va.did, faxNumber, `did does not match`)
    assert.equal(va.correlation_id, correlationId, `correlation_id does not match`)
    //      assert.equal(va.caller_id,       faxNumber, `caller_id does not match`)
    assert.equal(va.tsid, TSID_NEW, `tsid does not match`)
    assert.equal(va.pages, totalPages, `pages does not match`)
    assert.isNotNaN(toNumber(va.duration))
  })


  /* ********************************** */
  /*    Upload file to S3 Validation    */
  /* ********************************** */
  it('C44799: Validate SUCCESS message when TIFF File is saved to S3 bucket  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)

    const searchPhrase = `StoreInbFax.storeInbFax() Successfully uploaded file: /tmp/${repositoryId}.tif to bucket ${s3Bucket} as key ${repositoryId}.TIFF`
    // Poll: the S3-upload log may be indexed after the callover gate.
    const result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: `StoreInbFax upload to ${s3Bucket}`,
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Fax successfully saved to S3 bucket: ${s3Bucket} key: ${repositoryId}.TIFF`)
    addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n`)
  })


  /* ********************************** */
  /*  Post metadata to FSTOR Validation */
  /* ********************************** */
  it('C44947: SendFax > Validate SUCCESS message when Inbound sends metadata and can store correctly in FSTOR  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)

    let searchPhrase; let result

    // Poll for the last inbound log (Usage SQS) to ensure all post-callover logs are indexed
    searchPhrase = `Usage successfully submitted to SQS`
    await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: 'Usage submitted to SQS (all inbound logs indexed)'
    })

    searchPhrase = "Fstor body: "
    result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: 'Fstor body',
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Fstor body:`)
    const metadataToFstorMessage = result.body.rawResponse.hits.hits[0]._source.message
    addContext(this, "Inbound POST metadata to FSTOR: \n")
    addContext(this, metadataToFstorMessage)
    const metadataToFstorMessageArray = metadataToFstorMessage.toString().split("body: ")
    metadataToFstor = JSON.parse(metadataToFstorMessageArray[1].trim())
    assert.equal(metadataToFstor.fax_system, "ECFAX")

    searchPhrase = `NotifyFstor.notifyFstor() Successfully posted to Fstor url: ${fstorReceivedFaxesUrl}/${repositoryId}`
    result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: 'Successfully posted to Fstor url',
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Successfully posted to Fstor url`)
    addContext(this, `\n\n${result.body.rawResponse.hits.hits[0]._source.message}`)

    fstorApiResponse = await fstor.getFaxesFaxId({ faxId: repositoryId })
    addContext(this, "\n\n FSTOR API : GET /faxes/{fax_id} : \n")
    addContext(this, obfuscateSensitiveData(fstorApiResponse))
    assert.equal(fstorApiResponse.body.fax_system, metadataToFstor.fax_system)
  })

  it('C53523: SendFax > TIFF Format > Validate SUCCESS when correct TIFF image_format is sent to FSTOR  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)
    addContext(this, "Inbound POST metadata to FSTOR: \n")
    addContext(this, obfuscateSensitiveData(metadataToFstor))
    addContext(this, "\n\n FSTOR API : GET /faxes/{fax_id} \n")
    addContext(this, obfuscateSensitiveData(fstorApiResponse.body))
    assert.equal(metadataToFstor.image_format, "TIFF")
    assert.equal(fstorApiResponse.body.image_format, metadataToFstor.image_format)
  })

  it('C53524: SendFax > Validate SUCCESS when correct DURATION is sent to FSTOR  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)
    addContext(this, "Inbound POST metadata to FSTOR: \n")
    addContext(this, obfuscateSensitiveData(metadataToFstor))
    addContext(this, "\n\n FSTOR API : GET /faxes/{fax_id} \n")
    addContext(this, obfuscateSensitiveData(fstorApiResponse.body))
    assert.equal(fstorApiResponse.body.duration, metadataToFstor.duration)
  })

  it('C44952: SendFax > Validate SUCCESS when PAGES are sent to FSTOR  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)
    addContext(this, "Inbound POST metadata to FSTOR: \n")
    addContext(this, obfuscateSensitiveData(metadataToFstor))
    addContext(this, "\n\n FSTOR API : GET /faxes/{fax_id} \n")
    addContext(this, obfuscateSensitiveData(fstorApiResponse.body))
    assert.equal(metadataToFstor.pages, totalPages)
    assert.equal(fstorApiResponse.body.pages, metadataToFstor.pages)
  })

  it('C44954: SendFax > Validate SUCCESS when correct FAX_DIRECTION is sent to FSTOR @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)
    addContext(this, "Inbound POST metadata to FSTOR: \n")
    addContext(this, obfuscateSensitiveData(metadataToFstor))
    addContext(this, "\n\n FSTOR API : GET /faxes/{fax_id} \n")
    addContext(this, obfuscateSensitiveData(fstorApiResponse.body))
    assert.equal(metadataToFstor.fax_direction, "INBOUND")
    assert.equal(fstorApiResponse.body.fax_direction, metadataToFstor.fax_direction)
  })

  it('C44955: SendFax > Validate SUCCESS when correct format for FAX_ID is sent to FSTOR  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)
    addContext(this, "Inbound POST metadata to FSTOR: \n")
    addContext(this, obfuscateSensitiveData(metadataToFstor))
    addContext(this, "\n\n FSTOR API : GET /faxes/{fax_id} \n")
    addContext(this, obfuscateSensitiveData(fstorApiResponse.body))
    assert.equal(metadataToFstor.fax_id, repositoryId)
    assert.equal(fstorApiResponse.body.fax_id, metadataToFstor.fax_id)
  })

  it('C44956: SendFax > Validate SUCCESS when correct value for REPOSITORY_STATUS is sent to FSTOR  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)
    addContext(this, "Inbound POST metadata to FSTOR: \n")
    addContext(this, obfuscateSensitiveData(metadataToFstor))
    addContext(this, "\n\n FSTOR API : GET /faxes/{fax_id} \n")
    addContext(this, obfuscateSensitiveData(fstorApiResponse.body))
    assert.equal(metadataToFstor.repository_status, "STORED")
    assert.equal(fstorApiResponse.body.repository_status, metadataToFstor.repository_status)
  })

  it('C53675: SendFax > Check FSTOR > Validate SUCCESS when timestamps and dates are saved in GMT format  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)
    addContext(this, "Inbound POST metadata to FSTOR: \n")
    addContext(this, obfuscateSensitiveData(metadataToFstor))
    addContext(this, "\n\n FSTOR API : GET /faxes/{fax_id} \n")
    addContext(this, obfuscateSensitiveData(fstorApiResponse.body))
    assert.equal(metadataToFstor.received_timestamp, fstorApiResponse.body.received_timestamp)
    // assert GMT formats
  })

  it('C53676: SendFax > Check FSTOR > Validate SUCCESS when correct Send and Receive CSID are posted  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)
    addContext(this, "Inbound POST metadata to FSTOR: \n")
    addContext(this, obfuscateSensitiveData(metadataToFstor))
    addContext(this, "\n\n FSTOR API : GET /faxes/{fax_id} \n")
    addContext(this, obfuscateSensitiveData(fstorApiResponse.body))

    assert.equal(metadataToFstor.originating_fax_tsid, TSID_NEW, `Incorrect TSID posted`)
    assert.equal(fstorApiResponse.body.originating_fax_tsid, metadataToFstor.originating_fax_tsid, `tsid does not match`)

    assert.equal(metadataToFstor.destination_fax_csid, csid, `Incorrect csid posted`)
    assert.equal(fstorApiResponse.body.destination_fax_csid, metadataToFstor.destination_fax_csid, `csid does not match`)
  })

  it('C46700: SendFax > Check FSTOR > Validate SUCCESS when correct originating_fax_number, destination_fax_number is posted @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)
    addContext(this, "Inbound POST metadata to FSTOR: \n")
    addContext(this, obfuscateSensitiveData(metadataToFstor))
    addContext(this, "\n\n FSTOR API : GET /faxes/{fax_id} \n")
    addContext(this, obfuscateSensitiveData(fstorApiResponse.body))
    // assert.equal(metadataToFstor.originating_fax_number, `+${faxNumber}`, `Incorrect originating_fax_number posted`)
    assert.equal(fstorApiResponse.body.originating_fax_number, metadataToFstor.originating_fax_number, `originating_fax_number does not match`)

    assert.equal(metadataToFstor.destination_fax_number, faxNumber, `Incorrect destination_fax_number posted`)
    assert.equal(fstorApiResponse.body.destination_fax_number, metadataToFstor.destination_fax_number, `destination_fax_number does not match`)
  })

  it('C48630: SendFax > Check FSTOR > Validate SUCCESS when Correlation_id is posted  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)
    addContext(this, `correlation_id: ${correlationId}\n\n`)

    const searchPhrase = "metadataObject: "
    const result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: 'metadataObject (Post correlation id to FSTOR)',
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : metadataObject: Post correlation id to FSTOR`)
    const metadataObjectToFstorMessage = result.body.rawResponse.hits.hits[0]._source.message
    addContext(this, metadataObjectToFstorMessage)
    const metadataObjectToFstorMessageArray = metadataObjectToFstorMessage.toString().split("metadataObject: ")
    const metadataObjectToFstor = JSON.parse(metadataObjectToFstorMessageArray[1].trim())
    assert.equal(metadataObjectToFstor.correlationId, correlationId, `Incorrect correlation_id posted`)

  })

  it('C63113: SendFax > Check FSTOR > Validate SUCCESS when correct file size is send  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)
    addContext(this, "Inbound POST metadata to FSTOR: \n")
    addContext(this, obfuscateSensitiveData(metadataToFstor))
    addContext(this, "\n\n FSTOR API : GET /faxes/{fax_id} \n")
    addContext(this, obfuscateSensitiveData(fstorApiResponse.body))
    assert.equal(fstorApiResponse.body.file_size, metadataToFstor.file_size)
  })


  /* ********************************** */
  /*          Usage Validation          */
  /* ********************************** */
  it('C44809: Usage > Validate SUCCESS message when Inbound logs Correct Data for Usage queue  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)

    let searchPhrase; let result

    searchPhrase = `sqsQueueName: ${sqsUsage}`
    result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: `sqsQueueName: ${sqsUsage}`,
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : sqsQueueName: ${sqsUsage}`)
    addContext(this, `\n${result.body.rawResponse.hits.hits[0]._source.message}\n\n`)

    searchPhrase = "SQS SendToSQS() sendToSQSParams:"
    result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: 'SQS SendToSQS() sendToSQSParams',
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : SQS SendToSQS() sendToSQSParams:`)
    const metadataToUsageMessage = result.body.rawResponse.hits.hits[0]._source.message
    addContext(this, metadataToUsageMessage)
    const metadataToUsagerMessageArray = metadataToUsageMessage.toString().split("SQS SendToSQS() sendToSQSParams: ")
    const metadataToUsageMessageBody = JSON.parse(metadataToUsagerMessageArray[1].trim())
    assert.equal(metadataToUsageMessageBody.QueueUrl, sqsUsage, `Incorrect sqs Usage url posted`)
    metadataToUsage = JSON.parse(metadataToUsageMessageBody.MessageBody)
    assert.equal(metadataToUsage.usage_type, "INBOUND", `Incorrect usage_type posted`)
    assert.equal(metadataToUsage.correlation_id, correlationId, `Incorrect correlation_id posted`)
    assert.equal(metadataToUsage.account.account_id, accountId, `Incorrect account_id posted`)
    assert.equal(metadataToUsage.account.servicekey, inboundServicekey, `Incorrect servicekey posted`)
    assert.equal(metadataToUsage.fax_summary.message_id, repositoryId, `Incorrect message_id posted`)
    assert.equal(metadataToUsage.fax_summary.repository_id, repositoryId, `Incorrect repository_id posted`)
    assert.equal(metadataToUsage.fax_summary.pages, totalPages, `Incorrect pages posted`)
    assert.equal(metadataToUsage.fax_summary.transmitted_pages, totalPages, `Incorrect transmitted_pages posted`)
    //      assert.equal(metadataToUsage.fax_summary.from_number,        faxNumber, `Incorrect from_number posted`)
    assert.equal(metadataToUsage.fax_summary.to_number, faxNumber, `Incorrect to_number posted`)
    assert.equal(metadataToUsage.fax_summary.csid, csid, `Incorrect csid posted`)
    assert.equal(metadataToUsage.fax_summary.tsid, TSID_NEW, `Incorrect tsid posted`)
    //      assert.equal(metadataToUsage.fax_summary.caller_id,          faxNumber, `Incorrect caller_id posted`)

    searchPhrase = `Usage successfully submitted to SQS  url: ${sqsUsage}`
    result = await waitForLog(opensearch, () => opensearchFilter.inboundLogsWithRepositoryIdAndPhrase(repositoryId, searchPhrase), {
      description: 'Usage successfully submitted to SQS',
      pollInterval: 10000,
      maxWaitTime: 120000
    })
    assert.equal(result.body.rawResponse.hits.total, 1, `Log Not Found for : Usage successfully submitted to SQS  url: ${sqsUsage}`)
    addContext(this, `\n\n${result.body.rawResponse.hits.hits[0]._source.message}\n\n`)

    const params = {
      servicekey: inboundServicekey
    }
    const usageApiResponse = await usage.getUsageSummary({ queryParams: params })
    assert.equal(usageApiResponse.body.account.account_id, metadataToUsage.account.account_id, `account_id does not match`)
    assert.equal(usageApiResponse.body.account.service_key, metadataToUsage.account.servicekey, `servicekey does not match`)
    assert.equal(usageApiResponse.body.account.service_type, "FAX_INBOUND", `service_type does not match`)
    let usageCount = 0
    for (const usageSummary of usageApiResponse.body.fax_summary) {
      if (usageSummary.repository_id === repositoryId) {
        usageApiSummary = usageSummary
        usageCount = 1
        break
      }
    }
    assert.equal(usageCount, 1, "Usage API does not have record of test fax")
    addContext(this, `Usage API : \n`)
    addContext(this, obfuscateSensitiveData(usageApiSummary))
    assert.equal(usageApiSummary.submitted_ts, `${(metadataToUsage.fax_summary.usage_timestamp).substring(0, 19)}Z`, `submitted_ts does not match`)
    assert.equal(usageApiSummary.usage_ts, `${(metadataToUsage.fax_summary.usage_timestamp).substring(0, 19)}Z`, `usage_ts does not match`)
    assert.equal(usageApiSummary.message_id, metadataToUsage.fax_summary.message_id, `message_id does not match`)
    assert.equal(usageApiSummary.repository_id, metadataToUsage.fax_summary.repository_id, `repository_id does not match`)
    assert.equal(usageApiSummary.duration, metadataToUsage.fax_summary.duration, `duration does not match`)
    assert.equal(usageApiSummary.total_duration, metadataToUsage.fax_summary.total_duration, `total_duration does not match`)
    assert.equal(usageApiSummary.pages, metadataToUsage.fax_summary.pages, `pages does not match`)
    assert.equal(usageApiSummary.transmitted_pages, metadataToUsage.fax_summary.transmitted_pages, `transmitted_pages does not match`)
    //      assert.equal(usageApiSummary.from_number,        metadataToUsage.fax_summary.from_number, `from_number does not match`)
    assert.equal(usageApiSummary.to_number, metadataToUsage.fax_summary.to_number, `to_number does not match`)
    assert.equal(usageApiSummary.tsid, metadataToUsage.fax_summary.tsid, `tsid does not match`)
    assert.equal(usageApiSummary.csid, metadataToUsage.fax_summary.csid, `csid does not match`)
    //      assert.equal(usageApiSummary.caller_id,          metadataToUsage.fax_summary.caller_id, `caller_id does not match`)
    assert.equal(usageApiSummary.status, metadataToUsage.fax_summary.status, `status does not match`)
    assert.equal(usageApiSummary.status_code, metadataToUsage.fax_summary.status_code, `status_code does not match`)
    assert.equal(usageApiSummary.attempt_count, metadataToUsage.fax_summary.retries + 1, `attempt count does not match`)
  })

  it('C61169: Usage > Validate Successful Inbound Fax Usage Attempt Logs  @smoke @prod  @tiff_comp  @pdf_comp  @regression', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)

    const usageId = usageApiSummary.usage_id
    const usageAttemptLogs = await usage.getUsageAttemptLogs({ usageId })
    addContext(this, `Usage Attempt Log:\n`)
    addContext(this, obfuscateSensitiveData(usageAttemptLogs))
    assert.equal(usageAttemptLogs.status, 200, `Attempt Log for usage_id ${usageId} not found. Status Code: ${usageAttemptLogs.status}`)
    let attemptLogsCount = 0
    for (const attemptLog of usageAttemptLogs.body) {
      attemptLogsCount += 1
      assert.equal(attemptLog.duration, metadataToUsage.fax_summary.duration, `Duration does not match`)
      assert.equal(attemptLog.message_id, metadataToUsage.fax_summary.message_id, `Message Id does not match`)
      assert.equal(attemptLog.pages, metadataToUsage.fax_summary.pages, `Pages does not match`)
      assert.equal(attemptLog.transmitted_page_count, metadataToUsage.fax_summary.transmitted_pages, `Transmitted Pages does not match`)
      assert.equal(attemptLog.servicekey, inboundServicekey, `servicekey does not match`)
      assert.equal(attemptLog.subscription_id, inboundSubscriptionId, `subscription id does not match`)
    }
    assert.equal(attemptLogsCount, usageApiSummary.attempt_count, `Attempt logs count does not match`)
  })

  it('C66606: Usage > Validate Successful Inbound Fax Usage Summary  @smoke @prod  @tiff_comp  @pdf_comp  @regression ', async function _() {
    addContext(this, `job_id: ${jobId}\n`)
    addContext(this, `repository_id: ${repositoryId}\n`)

    let params; let usageApiResponse; let usageCount

    // GET {{USAGE}}/usage/summary?servicekey={{SERVICE_KEY_IN}}&from_date=2022-08-28T17:34:53.153Z
    addContext(this, `\n GET {{USAGE}}/usage/summary?servicekey={SERVICE_KEY_IN}&from_date={from_date} \n`)
    params = {
      servicekey: inboundServicekey
    }
    usageApiResponse = await usage.getUsageSummary({ queryParams: params })
    addContext(this, obfuscateSensitiveData(usageApiResponse))
    assert.equal(usageApiResponse.body.account.account_id, accountId, `account_id does not match`)
    assert.equal(usageApiResponse.body.account.service_key, inboundServicekey, `servicekey does not match`)
    assert.equal(usageApiResponse.body.account.service_type, "FAX_INBOUND", `service_type does not match`)
    usageCount = 0
    for (const usageSummary of usageApiResponse.body.fax_summary) {
      if (usageSummary.repository_id === repositoryId) {
        usageApiSummary = usageSummary
        usageCount = 1
        break
      }
    }
    assert.equal(usageCount, 1, "Usage API does not have record of test fax")


    // GET {{USAGE}}/usage/summary?servicekey={{SERVICE_KEY_IN}}&from_date=2022-08-28T17:34:53.153Z&to_date=2022-10-28T17:34:53.153Z
    addContext(this, `\n\n GET {{USAGE}}/usage/summary?servicekey={SERVICE_KEY_IN}&from_date={from_date}&to_date={to_date} \n`)
    // endTime = await createBoundDateTime(0,'s')
    params = {
      servicekey: inboundServicekey
    }
    usageApiResponse = await usage.getUsageSummary({ queryParams: params })
    addContext(this, obfuscateSensitiveData(usageApiResponse))
    assert.equal(usageApiResponse.body.account.account_id, accountId, `account_id does not match`)
    assert.equal(usageApiResponse.body.account.service_key, inboundServicekey, `servicekey does not match`)
    assert.equal(usageApiResponse.body.account.service_type, "FAX_INBOUND", `service_type does not match`)
    usageCount = 0
    for (const usageSummary of usageApiResponse.body.fax_summary) {
      if (usageSummary.repository_id === repositoryId) {
        usageApiSummary = usageSummary
        usageCount = 1
        break
      }
    }
    assert.equal(usageCount, 1, "Usage API does not have record of test fax")


    // GET {{USAGE}}/usage/summary?servicekey={{SERVICE_KEY_IN}}&from_date=2022-08-28T17:34:53.153Z&to_date=2022-10-28T17:34:53.153Z&size=10&page=5
    addContext(this, `\n\n GET {{USAGE}}/usage/summary?servicekey={SERVICE_KEY_IN}&from_date={from_date}&to_date={to_date}&size=s&page=p \n`)
    startTime = await createBoundDateTime(1, 'd')
    const recordSize = 10
    const recordPage = 0
    params = {
      servicekey: inboundServicekey,
      from_date: startTime,
      size: recordSize,
      page: recordPage
    }
    usageApiResponse = await usage.getUsageSummary({ queryParams: params })
    addContext(this, obfuscateSensitiveData(usageApiResponse))
    // const expectedTotalRecords = usageApiResponse.body.total_pages * params.size
    // const actualRecords = (usageApiResponse.body.fax_summary).length
    assert.equal(usageApiResponse.body.current_page, params.page, `page number does not match`)
    // assert.equal(usageApiResponse.body.total_records,   expectedTotalRecords, `total records does not match`)
    // assert.equal(actualRecords,                         params.size, `records size does not match`)
  })
})