const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getTenantAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/tenants.{tenant_id}.attributes/GET');

const acsAPI = new AcsAPI();
let tenantId

describe('GET Tenant service attribute', () => {
  const endpoint = 'GET /tenants/{tenant_id}/services/{tenant_service_id}/attributes  ';

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  })

  after('delete created test data', async () => {

  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C103651: When pass valid tenant_service_id for tenant (@regression, @smoke)', async function () {
        this.test.testRailIds = ['103651'];

        // GIVEN       
        const correlationId = faker.string.uuid();

        const { body: tsResponse } = await acsAPI.getTenantsServices({
          tenantId
        });

        const tenantServiceId = tsResponse[0].tenant_service_id;
        console.log("tenantServiceId ----", tenantServiceId)
        // WHEN
        const response = await acsAPI.getTenantsServicesAttribute({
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getTenantAttributesResponseSchema);
      });
    });

    describe('Validate ERROR message', () => {
      it('C103652: When pass not existing tenant_service_id with valid tenant id (@regression)', async function () {
        this.test.testRailIds = ['103652'];

        // GIVEN
        // ... invalid tenant id
        const correlationId = faker.string.uuid();

        // WHEN        
        const response = await acsAPI.getTenantsServicesAttribute({
          tenantId,
          tenantServiceId: '11111111-1111-1111-1111-111111111111',
          allowErrors: true,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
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
