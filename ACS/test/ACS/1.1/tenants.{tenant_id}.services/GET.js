const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getTenantServiceResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/tenants.{tenant_id}.services/GET');

const acsAPI = new AcsAPI();
let tenantId

describe('GET Tenant Service', () => {
  const endpoint = 'GET /tenants/{tenant_id}/services';

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  })
  after('delete created test data', async () => {
    // await acsDbCrudAPI.deleteTenantsAndRelatedData(acsAPI.created_tenant_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C80791: When pass valid tenant id (@regression, @smoke)', async function () {
        this.test.testRailIds = ['80791'];

        // GIVEN       
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getTenantsServices({
          tenantId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getTenantServiceResponseSchema);
      });

      it('C80793: When pass tenant id with status ALL (@regression)', async function () {
        this.test.testRailIds = ['80793'];

        // GIVEN       
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getTenantsServices({
          tenantId,
          status: 'ALL',
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getTenantServiceResponseSchema);
      });

      it('C101197: When pass tenant service id (@regression, @smoke)', async function () {
        this.test.testRailIds = ['101197'];

        // GIVEN       
        const correlationId = faker.string.uuid();

        const { body: tenantServiceResponse } = await acsAPI.getTenantsServices({
          tenantId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        const tenantServiceId = tenantServiceResponse.filter(
          item => item.tenant_id === tenantId)[0]?.tenant_service_id;

        // WHEN
        const response = await acsAPI.getTenantServiceDetails({
          tenantId,
          tenantServiceId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);

      });
    });

    describe('Validate ERROR message', () => {
      it('C80792: When pass not existing valid tenant id (@regression)', async function () {
        this.test.testRailIds = ['80792'];

        // GIVEN
        // ... invalid tenant id
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getTenantsServices({
          tenantId: '11111111-1111-1111-1111-111111111111',
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(404);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      });

      it('C101198: When pass not existing valid tenant service id (@regression)', async function () {
        this.test.testRailIds = ['101198'];

        // GIVEN
        // ... invalid tenant id
        const correlationId = faker.string.uuid();
        const tenantServiceId = '11111111-1111-1111-1111-111111111111'
        const response = await acsAPI.getTenantServiceDetails({
          tenantId,
          tenantServiceId,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(404);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      });

      it('C101199: When pass not existing  tenant (@regression)', async function () {
        this.test.testRailIds = ['101199'];

        // GIVEN
        // GIVEN       
        const correlationId = faker.string.uuid();

        const { body: tenantServiceResponse } = await acsAPI.getTenantsServices({
          tenantId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        const tenantServiceId = tenantServiceResponse.filter(
          item => item.tenant_id === tenantId)[0]?.tenant_service_id;

        const response = await acsAPI.getTenantServiceDetails({
          tenantId: '11111111-1111-1111-1111-111111111111',
          tenantServiceId,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(404);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      });
    });
  });
});
