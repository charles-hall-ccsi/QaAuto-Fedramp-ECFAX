/* eslint-disable prefer-destructuring */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
 */
const { config, assert, lodash: { random }, addContext } = require('../../helpers/common_libs')
const { pollJobStatus, pollOpenSearchLogs, sleep } = require('../../helpers/utils')
const { request } = require('../../helpers/http')
const IRIS = require('../../helpers/apis/IRIS')
const ACS = require('../../helpers/apis/ACS')

const iris = new IRIS()
const acs = new ACS()
const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')
const validateUtils = require('../../helpers/validation_schema/validations-utils')
const { verifyEcfaxWebhook, extractSignatureHeader } = require('../../helpers/hmac')

const faxMetadata = require('../../helpers/datasources/iris_outbound.json')

const sendFile = [
  {
    name: 'file',
    path: `${process.cwd()}/helpers/datasources/Sendfile_PDF_001Pages.pdf`
  }
]

/** Case-insensitive lookup of a header value in Postman's [{key,value}] array. */
const headerValue = (headers, name) => {
  const entry = (headers || []).find(h => h && typeof h.key === 'string' && h.key.toLowerCase() === name.toLowerCase())
  return entry ? entry.value : undefined
}

/**
 * Fetch the mock server's most recent call logs (with request headers + body)
 * from the Postman API.  Docs: /mocks/{mockId}/call-logs
 *
 * @returns {Array<Object>} call-log entries (may be empty)
 */
async function fetchMockCallLogs ({ apiBase, mockId, apiKey, limit = 20 }) {
  const result = await request({
    method: 'GET',
    url: `${apiBase}/mocks/${mockId}/call-logs?limit=${limit}&include=request.headers,request.body`,
    headers: { 'X-Api-Key': apiKey },
    allowErrors: true
  })
  return (result && result.body && Array.isArray(result.body['call-logs'])) ? result.body['call-logs'] : []
}

/**
 * Poll the Postman mock call logs until a delivery matching `correlationId`
 * (via its x-correlation-id request header) appears.
 *
 * @returns {{signature: string, rawBody: string, raw: Object}|null}
 */
async function waitForDeliveredRequest ({ apiBase, mockId, apiKey, correlationId, maxTimeout = 180000, checkInterval = 10000 }) {
  const startTime = Date.now()
  while (Date.now() - startTime < maxTimeout) {
    /* eslint-disable no-await-in-loop */
    const logs = await fetchMockCallLogs({ apiBase, mockId, apiKey })
    const match = logs.find(entry => {
      const req = entry && entry.request
      if (!req) return false
      return headerValue(req.headers, 'x-correlation-id') === correlationId
    })
    if (match) {
      return {
        signature: extractSignatureHeader(match.request.headers),
        rawBody: (match.request.body && match.request.body.data) || '',
        raw: match
      }
    }
    await sleep(checkInterval)
    /* eslint-enable no-await-in-loop */
  }
  return null
}

/**
 * Description  : Webhook - Verify the LIVE HMAC signature the service delivered
 *                (Layer 2, end-to-end). Reads the delivered webhook request
 *                (headers + raw body) from the Postman mock's call-log API,
 *                recomputes HMAC-SHA256 over the raw body with the subscription
 *                hmac_key, and compares it to the X-HMAC-Signature header, per
 *                ECFax webhook spec 5.2.
 *
 * Skips cleanly when mock_capture.api_key or mock_capture.mock_id is not set.
 * */
describe('Webhook HMAC signature verifier > live delivered signature @regression', () => {
  let jobId
  let repositoryIdOut
  let correlationIdOut
  let outboundHmacKey
  let apiBase; let mockId; let apiKey

  before(async function () {
    apiBase = config.has('mock_capture.api_base') ? config.get('mock_capture.api_base') : ''
    mockId = config.has('mock_capture.mock_id') ? config.get('mock_capture.mock_id') : ''
    apiKey = config.has('mock_capture.api_key') ? config.get('mock_capture.api_key') : ''

    if (!apiBase || !mockId || !apiKey) {
      console.log('Skipping live HMAC signature verification: mock_capture.api_base / mock_id / api_key not configured.')
      this.skip()
    }

    const outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
    const faxNumber = config.get('account_details.did')

    /* Read the outbound subscription's hmac_key - the secret used to sign. */
    const outboundSub = await acs.getSUBinfo({ boundSub: outboundSubscriptionId })
    outboundHmacKey = outboundSub.body.attributes.webhook_data[0].hmac_key

    /* Send a fax; the completed webhook is delivered to the Postman mock. */
    const tsidNew = `testO${random(10000, 99999)}`
    faxMetadata.job_data.originator.subscription_id = outboundSubscriptionId
    faxMetadata.job_data.originator.tsid = tsidNew
    faxMetadata.job_data.originator.caller_id = faxNumber
    faxMetadata.job_data.fax_recipient.fax_number = faxNumber
    faxMetadata.job_data.fax_recipient.cover_page.subject = 'HMAC signature e2e'
    faxMetadata.job_data.fax_recipient.cover_page.message = 'HMAC signature e2e'
    faxMetadata.job_data.fax_documents = ['Sendfile_PDF_001Pages.pdf']
    const result = await iris.postFax({ reqPayload: faxMetadata, attachFiles: sendFile })
    jobId = result.body.job_id

    const result2 = await pollJobStatus(() => iris.getJob({ jobId }), 300000, 10000)
    repositoryIdOut = result2.body.metadata.send_fstor.repository_id
    correlationIdOut = result2.body.metadata.correlation_id
    await validateUtils.validateSendfsSuccess(jobId)
    console.log(`e2e outbound repository_id: ${repositoryIdOut}`)
    console.log(`e2e outbound correlation_id: ${correlationIdOut}`)

    /* Confirm the webhook worker actually delivered a notification for this
     * fax before we go looking for it in the mock's call log. */
    const payload = opensearchFilter.returnLogs(repositoryIdOut, 'Client Webhook response', 'notify-worker-webhook')
    await pollOpenSearchLogs(
      () => opensearch.getMessagesDashboard({ queryBody: payload }),
      300000,
      10000
    )
  })

  it('C172088: verifies the delivered X-HMAC-Signature matches HMAC-SHA256(rawBody, hmac_key) @regression', async function () {
    addContext(this, `job_id: ${jobId} \n`)
    addContext(this, `correlation_id: ${correlationIdOut} \n`)

    /* Find this fax's delivered webhook request in the Postman mock call log. */
    const delivered = await waitForDeliveredRequest({
      apiBase,
      mockId,
      apiKey,
      correlationId: correlationIdOut,
      maxTimeout: 180000,
      checkInterval: 10000
    })
    assert.isOk(delivered, `No delivered webhook request found in the Postman mock call log for correlation_id ${correlationIdOut}`)

    addContext(this, `received X-HMAC-Signature: ${delivered.signature}`)
    addContext(this, `raw body: ${delivered.rawBody}`)
    assert.isOk(delivered.signature, 'Delivered request is missing the X-HMAC-Signature header')
    assert.isOk(delivered.rawBody, 'Delivered request has no body to verify')

    /* Recompute HMAC-SHA256 over the raw delivered body with the subscription
     * hmac_key and confirm it matches the signature the service sent. */
    const valid = verifyEcfaxWebhook(delivered.rawBody, outboundHmacKey, delivered.signature)
    assert.isTrue(
      valid,
      `Delivered X-HMAC-Signature did not match HMAC-SHA256(rawBody, hmac_key). signature=${delivered.signature}`
    )
  })
})
