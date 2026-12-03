const { addContext, expect, faker, config } = require('../../helpers/common_libs');
const { obfuscateSensitiveData, waitUntil } = require('../../helpers/utils');
const USAGE = require('../../helpers/apis/USAGE')

const usage = new USAGE()

let tenantId
let outboundServiceKey
let inboundServiceKey
let createdReportId

describe('Reports API (Legacy)', () => {

  before('set config data', async () => {
    tenantId = config.get('account_details.tenant_id');
    outboundServiceKey = config.get('account_details.outbound_servicekey');
    inboundServiceKey = config.get('account_details.inbound_servicekey');
  })

  describe('POST /reports - Get Report by Param Filter', () => {

    it('C200020: Verify successful report generation by tenant_id @smoke @regression', async function () {
      this.test.testRailIds = ['200020'];
      const correlationId = faker.random.uuid();
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - 30);
      const toDate = new Date();
      toDate.setDate(toDate.getDate() - 1);

      const payload = {
        report_type: 'BY_SERVICEKEY_LIST',
        service_type: 'FAX_OUTBOUND',
        servicekeys: [outboundServiceKey],
        tenant_id: tenantId,
        from_date: `${fromDate.toISOString().split('T')[0]}T00:00:00Z`,
        to_date: `${toDate.toISOString().split('T')[0]}T00:00:00Z`
      };

      // WHEN
      const response = await usage.postReports({
        payload,
        additionalHeaders: { 'X-Correlation-Id': correlationId },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: 'POST /reports response', value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body).to.be.an('array');
      if (response.body.length > 0) {
        expect(response.body[0]).to.have.property('count');
        expect(response.body[0]).to.have.property('date');
        expect(response.body[0]).to.have.property('status');
      }
    })

    it('C200021: Verify successful report generation with inbound service type @regression', async function () {
      this.test.testRailIds = ['200021'];
      const correlationId = faker.random.uuid();
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - 30);
      const toDate = new Date();
      toDate.setDate(toDate.getDate() - 1);

      const payload = {
        report_type: 'BY_SERVICEKEY_LIST',
        service_type: 'FAX_INBOUND',
        servicekeys: [inboundServiceKey],
        tenant_id: tenantId,
        from_date: `${fromDate.toISOString().split('T')[0]}T00:00:00Z`,
        to_date: `${toDate.toISOString().split('T')[0]}T00:00:00Z`
      };

      // WHEN
      const response = await usage.postReports({
        payload,
        additionalHeaders: { 'X-Correlation-Id': correlationId },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: 'POST /reports inbound response', value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body).to.be.an('array');
    })

    it('C200022: Verify error when posting report with invalid report_type @regression', async function () {
      this.test.testRailIds = ['200022'];
      const correlationId = faker.random.uuid();

      const payload = {
        report_type: 'INVALID_TYPE',
        tenant_id: tenantId,
        from_date: new Date().toISOString(),
        to_date: new Date().toISOString()
      };

      // WHEN
      const response = await usage.postReports({
        payload,
        additionalHeaders: { 'X-Correlation-Id': correlationId },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: 'POST /reports invalid type response', value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response, 'Response is not an Error').to.be.an('error');
      expect(response.status, 'Response status code is incorrect').to.equal(400);
    })

    it('C200023: Verify report generation with multiple servicekeys @regression', async function () {
      this.test.testRailIds = ['200023'];
      const correlationId = faker.random.uuid();
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - 30);
      const toDate = new Date();
      toDate.setDate(toDate.getDate() - 1);

      const payload = {
        report_type: 'BY_SERVICEKEY_LIST',
        service_type: 'FAX_OUTBOUND',
        servicekeys: [outboundServiceKey, inboundServiceKey],
        tenant_id: tenantId,
        from_date: `${fromDate.toISOString().split('T')[0]}T00:00:00Z`,
        to_date: `${toDate.toISOString().split('T')[0]}T00:00:00Z`
      };

      // WHEN
      const response = await usage.postReports({
        payload,
        additionalHeaders: { 'X-Correlation-Id': correlationId },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: 'POST /reports with service_type response', value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body).to.be.an('array');
    })

  })

  describe('GET /reports/v2/usage - List Usage Reports', () => {

    it('C200024: Verify successful retrieval of paginated usage reports list @smoke @regression @prod', async function () {
      this.test.testRailIds = ['200024'];
      const correlationId = faker.random.uuid();

      // WHEN
      const response = await usage.listReportsV2({
        additionalHeaders: { 'X-Correlation-Id': correlationId },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: 'GET /reports/v2/usage response', value: obfuscateSensitiveData(response) });
      addContext(this, `GET /reports/v2/usage response time in ms: ${response.time}`);
      this.test.response = response;

      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, `response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');

      // Validate paginated Page structure
      expect(response.body).to.have.property('content');
      expect(response.body.content, 'content should be an array').to.be.an('array');
      expect(response.body).to.have.property('totalElements');
      expect(response.body).to.have.property('totalPages');

      // Validate default pagination (page 0, size 20 when params omitted)
      expect(response.body.number, 'Default page number should be 0').to.equal(0);
      expect(response.body.size, 'Default page size should be 20').to.equal(20);
      expect(response.body.pageable.pageNumber, 'pageable.pageNumber should be 0').to.equal(0);
      expect(response.body.pageable.pageSize, 'pageable.pageSize should be 20').to.equal(20);

      // Reports are ordered by creation date, most recent first
      if (response.body.content.length > 1) {
        const createdDates = response.body.content.map(r => new Date(r.created_at).getTime());
        const sortedDesc = [...createdDates].sort((a, b) => b - a);
        expect(createdDates, 'Reports should be ordered by created_at descending').to.deep.equal(sortedDesc);
      }

      // Validate report item shape when data is present
      if (response.body.content.length > 0) {
        expect(response.body.content[0]).to.include.keys('report_id', 'report_name', 'tenant_id', 'created_at', 'status');
      }
    })

  })

  describe('POST /reports/v2/usage - Create Usage Report', () => {

    it('C200025: Verify successful creation of a usage report with valid from_date and to_date @smoke @regression @prod', async function () {
      this.test.testRailIds = ['200025'];
      const correlationId = faker.random.uuid();

      // from_date within the allowed window, to_date a completed date (before today)
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - 14);
      const toDate = new Date();
      toDate.setDate(toDate.getDate() - 1);

      const payload = {
        report_name: `qaauto_report_${faker.random.uuid()}`,
        from_date: fromDate.toISOString().split('T')[0],
        to_date: toDate.toISOString().split('T')[0]
      };

      // WHEN
      const response = await usage.createReportV2({
        payload,
        additionalHeaders: { 'X-Correlation-Id': correlationId },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: 'POST /reports/v2/usage response', value: obfuscateSensitiveData(response) });
      addContext(this, `POST /reports/v2/usage response time in ms: ${response.time}`);
      this.test.response = response;

      expect(response.status, 'Response status code is incorrect').to.be.oneOf([200, 201]);
      expect(response.headers, `response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');

      // Validate created report shape and QUEUED status
      expect(response.body).to.include.keys('report_id', 'report_name', 'tenant_id', 'principal_id', 'from_date', 'to_date', 'created_at', 'status');
      expect(response.body.report_name, 'report_name does not match request').to.equal(payload.report_name);
      expect(response.body.from_date, 'from_date does not match request').to.equal(payload.from_date);
      expect(response.body.to_date, 'to_date does not match request').to.equal(payload.to_date);
      expect(response.body.status, 'Newly created report should be QUEUED').to.equal('QUEUED');

      // Capture report_id for the GET-by-id test
      createdReportId = response.body.report_id;
    })

    it('C200026: Verify error when creating a usage report with a future from_date @regression', async function () {
      this.test.testRailIds = ['200026'];
      const correlationId = faker.random.uuid();

      // from_date in the future is invalid
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() + 5);
      const toDate = new Date();
      toDate.setDate(toDate.getDate() + 10);

      const payload = {
        report_name: `qaauto_report_${faker.random.uuid()}`,
        from_date: fromDate.toISOString().split('T')[0],
        to_date: toDate.toISOString().split('T')[0]
      };

      // WHEN
      const response = await usage.createReportV2({
        payload,
        additionalHeaders: { 'X-Correlation-Id': correlationId },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: 'POST /reports/v2/usage future from_date response', value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response, 'Response is not an Error').to.be.an('error');
      expect(response.status, 'Response status code is incorrect').to.equal(400);
    })

    it('C200027: Verify error when creating a usage report with to_date set to today @regression', async function () {
      this.test.testRailIds = ['200027'];
      const correlationId = faker.random.uuid();

      // to_date must be a completed date (before today, UTC) - today is invalid
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - 14);
      const today = new Date();

      const payload = {
        report_name: `qaauto_report_${faker.random.uuid()}`,
        from_date: fromDate.toISOString().split('T')[0],
        to_date: today.toISOString().split('T')[0]
      };

      // WHEN
      const response = await usage.createReportV2({
        payload,
        additionalHeaders: { 'X-Correlation-Id': correlationId },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: 'POST /reports/v2/usage to_date today response', value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response, 'Response is not an Error').to.be.an('error');
      expect(response.status, 'Response status code is incorrect').to.equal(400);
    })

  })

  describe('GET /reports/v2/usage/{report_id} - Get Usage Report by ID', () => {

    it('C200028: Verify successful retrieval of a usage report by report_id @regression @prod', async function () {
      this.test.testRailIds = ['200028'];
      const correlationId = faker.random.uuid();

      // report_id is captured from the POST /reports/v2/usage test (C200025)
      expect(createdReportId, 'No report_id available from the create report test').to.be.a('string');

      // WHEN - poll until the report finishes processing (QUEUED -> COMPLETE).
      // Report generation can take several minutes depending on data volume.
      const response = await waitUntil(
        async () => {
          const res = await usage.getReportV2ById({
            reportId: createdReportId,
            additionalHeaders: { 'X-Correlation-Id': correlationId },
            allowErrors: true
          });
          // Fail fast on a terminal error state rather than polling until timeout
          if (res.status === 200 && res.body.status === 'FAILED') {
            throw new Error(`Report ${createdReportId} ended in FAILED state`);
          }
          if (res.status === 200 && res.body.status === 'COMPLETE') return res;
          throw new Error(`Report ${createdReportId} not COMPLETE yet (status: ${res.body?.status || res.status})`);
        },
        480000, // max wait 8 minutes
        15000   // check every 15 seconds
      );

      // THEN
      addContext(this, { title: 'GET /reports/v2/usage/{report_id} response', value: obfuscateSensitiveData(response) });
      addContext(this, `GET /reports/v2/usage/{report_id} response time in ms: ${response.time}`);
      this.test.response = response;

      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, `response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');

      // Validate report shape and that the returned report matches the requested id
      expect(response.body).to.include.keys('report_id', 'report_name', 'tenant_id', 'principal_id', 'from_date', 'to_date', 'created_at', 'status');
      expect(response.body.report_id, 'Returned report_id does not match requested id').to.equal(createdReportId);

      // Report is COMPLETE, so a presigned download URL should be present
      expect(response.body.status, 'Report should be COMPLETE after polling').to.equal('COMPLETE');
      expect(response.body, 'COMPLETE report should include a report_url').to.contain.keys('report_url');
      expect(response.body.report_url, 'report_url should be a non-empty string').to.be.a('string').and.to.have.length.above(0);
    })

    it('C200029: Verify 404 when retrieving a usage report with a non-existent report_id @regression', async function () {
      this.test.testRailIds = ['200029'];
      const correlationId = faker.random.uuid();

      // Random, non-existent report_id
      const badReportId = faker.random.uuid();

      // WHEN
      const response = await usage.getReportV2ById({
        reportId: badReportId,
        additionalHeaders: { 'X-Correlation-Id': correlationId },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: 'GET /reports/v2/usage/{report_id} bad id response', value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response, 'Response is not an Error').to.be.an('error');
      expect(response.status, 'Response status code is incorrect').to.equal(404);
    })

  })

  describe('DELETE /reports/v2/usage/{report_id} - Delete Usage Report', () => {

    it('C200030: Verify successful soft-deletion of a usage report by report_id @regression @prod', async function () {
      this.test.testRailIds = ['200030'];
      const correlationId = faker.random.uuid();

      // report_id is captured from the POST /reports/v2/usage test (C200025) and retrieved in C200028
      expect(createdReportId, 'No report_id available from the create report test').to.be.a('string');

      // WHEN
      const response = await usage.deleteReportV2({
        reportId: createdReportId,
        additionalHeaders: { 'X-Correlation-Id': correlationId },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: 'DELETE /reports/v2/usage/{report_id} response', value: obfuscateSensitiveData(response) });
      addContext(this, `DELETE /reports/v2/usage/{report_id} response time in ms: ${response.time}`);
      this.test.response = response;

      expect(response.status, 'Response status code is incorrect').to.equal(204);
      expect(response.headers, `response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
    })

    it('C200031: Verify 404 when retrieving a usage report after it has been deleted @regression', async function () {
      this.test.testRailIds = ['200031'];
      const correlationId = faker.random.uuid();

      // The report was soft-deleted (expired) in C200030, so it should no longer be available
      expect(createdReportId, 'No report_id available from the create report test').to.be.a('string');

      // WHEN
      const response = await usage.getReportV2ById({
        reportId: createdReportId,
        additionalHeaders: { 'X-Correlation-Id': correlationId },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: 'GET /reports/v2/usage/{report_id} after delete response', value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response, 'Response is not an Error').to.be.an('error');
      expect(response.status, 'Response status code is incorrect').to.equal(404);
    })

    it('C200032: Verify 404 when deleting a usage report with a non-existent report_id @regression', async function () {
      this.test.testRailIds = ['200032'];
      const correlationId = faker.random.uuid();

      // Random, non-existent report_id
      const badReportId = faker.random.uuid();

      // WHEN
      const response = await usage.deleteReportV2({
        reportId: badReportId,
        additionalHeaders: { 'X-Correlation-Id': correlationId },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: 'DELETE /reports/v2/usage/{report_id} bad id response', value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response, 'Response is not an Error').to.be.an('error');
      expect(response.status, 'Response status code is incorrect').to.equal(404);
    })

  })

})
