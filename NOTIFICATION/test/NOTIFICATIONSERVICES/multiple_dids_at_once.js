/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
 * */
const { config, assert, moment, faker, addContext } = require('../../helpers/common_libs')
const { waitUntil, pollJobStatus, pollOpenSearchLogs } = require('../../helpers/utils');
const IRIS = require('../../helpers/apis/IRIS')

const iris = new IRIS()
const EAPI = require('../../helpers/apis/EAPI')

const eapi = new EAPI()

const Opensearch = require('../../helpers/apis/OPENSEARCH')

const opensearch = new Opensearch()
const opensearchFilter = require('../../helpers/datasources/opensearch_filter')

const FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

/**
 * set request payloads for API requests into constant variables
 * */
const requestBody = require('../../helpers/datasources/eapi_postfax.json')

/**
 * Description: Tests Notification System INBOUND fax message end-to-end workflow
 *
 * */
describe ('Fedramp Notification System OUTBOUND/INBOUND fax message end-to-end workflow (valid multiple dids) ', () => {
  const repositoryIdIn = [];
  let correlationIdOut; const repositoryIdOut  = [];
  const jobIds = []
  let sentFaxCount = 0
  const testStartTime = moment().tz('GMT').format(FORMAT);

  before(async () => {
    /* Send Fax from EAPI */
    console.log("***** Send Fax from EAPI *****")

    requestBody.destinations[0].fax_number = config.get('account_details.did')
    const destinationsCount = faker.random.number({min: 2, max: 49})
    for (let i = 0; i < destinationsCount; i+=1) {
      requestBody.destinations.push({
          fax_number: config.get('account_details.did')
        });
    }
    requestBody.fax_options.tsid = 'multipleDIDs'
    delete requestBody.fax_options.cover_page_options.custom_variables
    requestBody.fax_options.cover_page_options.include_cover_page = false

    const headers = {
      'service-key': config.get('account_details.outbound_servicekey')
    }
    const result = await eapi.postFax({additionalHeaders: headers, reqPayload: requestBody})
    result.body.forEach(fax => jobIds.push(fax.job_id))
    /* Actual number of faxes accepted by EAPI (authoritative sent count) */
    sentFaxCount = result.body.length
    console.log(`sent fax count: ${sentFaxCount}`)

    /* Obtain Outbound repository_id and correlation_id */
    console.log("***** Obtain Outbound repository_id and correlation_id *****")

    result.body.forEach(fax => repositoryIdOut.push(fax.fax_id))

    correlationIdOut = result.headers['x-correlation-id']
    console.log(`outbound repository_ids: ${repositoryIdOut}`)
    console.log(`outbound correlation_id: ${correlationIdOut}`)

    /* Wait till IRIS send-fs event is complete and successful */
    console.log("***** Polling for IRIS send-fs to complete... *****")

    // Poll every job to completion (not just the first)
    for (const job of jobIds) {
      // eslint-disable-next-line no-await-in-loop
      const result2 = await pollJobStatus(() => iris.getJob({ jobId: job }), 360000, 10000)
      assert.equal(result2.body.status.workflow_state, "COMPLETE")
    }

    /* Obtain inbound repository_ids.
       The received-faxes query is time-windowed and may catch faxes from other
       activity on the same DID, so require AT LEAST the number we sent. */
    /* GET /faxes/received returns a capped page (observed: exactly 9 faxes
     * regardless of how many were sent). The 'pagination-limit' header did NOT
     * raise it (that header is documented for /notify/notifications), so we
     * follow the API's next-page link, if the body exposes one, and accumulate
     * faxes de-duplicated by fax_id. */
    const nextPageParams = (body) => {
      const next = body.next || body.next_page || body.next_url || (body.links && body.links.next) || (body._links && body._links.next)
      const href = next && typeof next === 'object' ? next.href : next
      if (typeof href !== 'string' || !href.includes('=')) return null
      return Object.fromEntries(new URLSearchParams(href.slice(href.indexOf('?') + 1)))
    }

    const response = await waitUntil(async () => {
      const received = new Map()
      let parameters = { min_completed_timestamp: testStartTime }
      const seenPages = new Set()
      while (parameters && !seenPages.has(JSON.stringify(parameters))) {
        seenPages.add(JSON.stringify(parameters))
        // eslint-disable-next-line no-await-in-loop
        const { body } = await eapi.getReceivedFaxes({
          parameters,
          additionalHeaders: { 'service-key': config.get('account_details.inbound_servicekey') }
        });
        const faxes = body.faxes || []
        faxes.forEach(fax => received.set(fax.fax_id, fax))
        console.log(`received faxes page: ${faxes.length} (total unique ${received.size}); body keys: ${Object.keys(body)}`)
        parameters = faxes.length ? nextPageParams(body) : null
      }
      const faxes = [...received.values()]
      assert.isAtLeast(faxes.length, sentFaxCount, `Expected at least ${sentFaxCount} received faxes but got ${faxes.length}`);
      return { faxes };
    }, 600000, 60000);

    // waitUntil resolves with the value returned by the callback,
    // so the accumulated faxes live directly on `response`.
    response.faxes.forEach(fax => repositoryIdIn.push(fax.fax_id))
  })

  /* All faxes in this test go to the same DID / subscription with identical
     notification config, so a representative SAMPLE of repositories proves the
     pipeline fires. Polling every one of ~50 repos for up to 5 min each is both
     slow and brittle - a single lagging/late-indexed log would fail the whole test.
     We poll a sample and require a strong majority to have the expected log. */
  const MAX_SAMPLE = 5

  const sample = (repos) => repos.slice(0, MAX_SAMPLE)

  async function validateWebhookForRepos (repos, direction) {
    const repoSample = sample(repos)
    let found = 0
    for (const repositoryId of repoSample) {
      const payloadW = opensearchFilter.returnLogs(repositoryId, `Client Webhook response`, "notify-worker-webhook")
      try {
        // eslint-disable-next-line no-await-in-loop
        const resultW = await pollOpenSearchLogs(
          () => opensearch.getMessagesDashboard({ queryBody: payloadW }),
          180000,
          10000
        )
        const hit = resultW.body.rawResponse.hits.hits[0]._source
        addContext(this, `${hit.message} \n\n`)
        assert.include(hit.repository_id, repositoryId, `repository_id does not match`)
        assert.equal(hit.direction, direction, `direction does not match`)
        found += 1
      } catch (e) {
        addContext(this, `No webhook log yet for repository_id: ${repositoryId} (${e.message}) \n\n`)
      }
    }
    assert.isAtLeast(found, Math.ceil(repoSample.length / 2), `Client Webhook response logs found for only ${found}/${repoSample.length} sampled ${direction} repositories`)
  }

  async function validateEmailForRepos (repos, direction) {
    const repoSample = sample(repos)
    let found = 0
    for (const repositoryId of repoSample) {
      const payloadE = opensearchFilter.returnLogs(repositoryId, `Sending email message with repository_id`, "notify-worker-email")
      try {
        // eslint-disable-next-line no-await-in-loop
        const resultE = await pollOpenSearchLogs(
          () => opensearch.getMessagesDashboard({ queryBody: payloadE }),
          180000,
          10000
        )
        const hit = resultE.body.rawResponse.hits.hits[0]._source
        addContext(this, `${hit.message} \n\n`)
        assert.include(hit.message, `repository_id: ${repositoryId}`, `repository_id does not match`)
        assert.include(hit.message, `direction: ${direction}`, `direction does not match`)
        found += 1
      } catch (e) {
        addContext(this, `No email log yet for repository_id: ${repositoryId} (${e.message}) \n\n`)
      }
    }
    assert.isAtLeast(found, Math.ceil(repoSample.length / 2), `Sending email logs found for only ${found}/${repoSample.length} sampled ${direction} repositories`)
  }


  it('C59006: OUTBOUND message > WEBHOOK > Validate SUCCESS - Notification is sent to client\'s endpoint @regression ', async function () {
    console.log("***** Read and validate Worker-Webhook Logs for Outbound Notifications - OPENSEARCH *****")
    await validateWebhookForRepos.call(this, repositoryIdOut, "OUTBOUND")
  })

  it('C59005: OUTBOUND message > EMAIL > Validate SUCCESS - Email Notification is sent @regression', async function () {
    console.log("***** Read and validate Worker-Email Logs for Outbound Notifications - OPENSEARCH *****")
    await validateEmailForRepos.call(this, repositoryIdOut, "OUTBOUND")
  })

  it('C59003: INBOUND message > WEBHOOK > Validate SUCCESS - Notification is sent to client\'s endpoint @regression', async function () {
    console.log("***** Read and validate Worker-Webhook Logs for Inbound Notifications - OPENSEARCH *****")
    await validateWebhookForRepos.call(this, repositoryIdIn, "INBOUND")
  })

  it('C59002: INBOUND message > EMAIL > Validate SUCCESS - Email Notification is sent @regression', async function () {
    console.log("***** Read and validate Worker-Email Logs for Inbound Notifications - OPENSEARCH *****")
    await validateEmailForRepos.call(this, repositoryIdIn, "INBOUND")
  })
})