const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker, config } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getTenantResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/tenants.{tenant_id}/GET');
const { skip } = require('../../../../helpers/utils');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let tenantId

describe('Retrieve a single tenant entity', () => {
  const endpoint = 'GET /tenants/{tenant_id}';

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  })

  after('delete created test data', async () => {
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it(`C58122, C118162: Should retrieve a tenant by its ID (@smoke, @regression)`, async function one() {
        this.test.testRailIds = ['58122','118162'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getTenant({
          tenantId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' from response headers is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body issue').to.be.jsonSchema(getTenantResponseSchema);
        expect(response.body, 'Response.body issue').to.have.property('attributes');
      });
    });

    describe('Validate ERROR message', () => {
      it('C58123: Should return 404 Error when pass not existing tenant_id (random uuid) (@regression, )', async function two() {
        this.test.testRailIds = ['58123'];

        // GIVEN
        const notExistingTenantId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.getTenant({
          tenantId: notExistingTenantId,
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
        // eslint-disable-next-line no-unused-expressions
        expect(response.response.body, 'Response.body issue').to.be.empty;
      });

      it(`C58124: Should return 404 Error when pass tenant_id which is not belongs to logged in user (@regression, )`, async function three() {
        this.test.testRailIds = ['58124'];

        // GIVEN
        // ensure that another tenant exists otherwise skip the test:
        const userTenantId = config.get('account_details.tenant_id');
        const getTenantsResponse = await acsDbCrudAPI.getTenants();
        // eslint-disable-next-line no-underscore-dangle
        const tenants = getTenantsResponse.body && getTenantsResponse.body._embedded && getTenantsResponse.body._embedded.db_tenants;
        console.log(`tenants are ${tenants}`)
        const anotherTenant = tenants.find(i => i.tenant_id !== userTenantId);
        console.log(`other tenant is ${anotherTenant}`)
        if (!anotherTenant) skip(this, `Cannot find any other tenant except: ${userTenantId}`);

        // WHEN
        const response = await acsAPI.getTenant({
          tenantId: anotherTenant.tenant_id,
          additionalHeaders: { authorization: `Bearer ${config.get('apis.jwt.access_token')}` },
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
        // eslint-disable-next-line no-unused-expressions
        expect(response.response.body, 'Response.body issue').to.be.empty;
      });
    });
  });
});
