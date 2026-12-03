const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getPasswordAlogSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/tenantPasswordalgorithms/GET');
const { createPrincipalWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');


const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
let tenantId

describe('Get list of  passowrd algorithm at tenant level', () => {
  const endpoint = 'GET /tenants/{tenant_id}/password_algorithms';

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  })

  after('delete created test data', async () => {
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePasswordAlgos(identityAPI.created_passwordAlgo_ids);

  });

  describe(`${endpoint}`, () => {

    const algorithm = `PBKDF2`;
    // Create algorithms as inactive: the DB enforces a single ACTIVE password algorithm
    // per tenant (password_algorithm_unq_active_tenant_idx), so creating multiple active
    // ones for the pagination test would violate that unique constraint.
    const active = false;
    describe('Validate Success', () => {

      it('C102655: validate paged list display when passed tenantid (@regression, )', async function three() {
        this.test.testRailIds = ['102655'];

        // GIVEN       
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.getTenantPasswordAlgorithms({
          tenantId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);

        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPasswordAlogSchema);
      });

      it('C102656: when pass page number and size to the list', async function three() {
        this.test.testRailIds = ['102656'];
        const correlationId = faker.string.uuid();
        await Promise.all([...Array(3)].map(() => identityAPI.postTenantPasswordAlgorithms({
          tenantId,
          algorithm,
          active
        })))

        // WHEN
        const response = await identityAPI.getTenantPasswordAlgorithms({
          tenantId,
          page: 1,
          size: 2,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);

        // validate response
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);

        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPasswordAlogSchema);
      });
    });

    describe('Validate Error', () => {

      it(`C102665: when access tenant password algo list without TENANT Admin role (@regression, )`, async function seven() {
        this.test.testRailIds = ['102665'];

        // GIVEN
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, {
          subjectType: 'SERVICE',
          roles: ['USER']
        });

        const { text: userJwtToken } = await identityAPI.postMintUserToken({
          principalId,
          allowErrors: true
        });

        // WHEN
        const response = await identityAPI.getTenantPasswordAlgorithms({
          tenantId,
          allowErrors: true,
          authorized: false,
          additionalHeaders: { authorization: `Bearer ${userJwtToken}` }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // AND
        // validate response
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(403);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        // This endpoint returns an empty body (no generic error payload) on a 403
        // authorization failure, so assert the empty body explicitly.
        expect(response.response.body, 'Response.body should be empty on 403').to.be.empty;
      });

      it(`C102666: when access tenant password algo list without TENANT Admin role (@regression, )`, async function seven() {
        this.test.testRailIds = ['102666'];

        // GIVEN
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, {
          subjectType: 'SERVICE',
          roles: ['USER', 'TENANT_ADMIN']
        });

        const { text: userJwtToken } = await identityAPI.postMintUserToken({
          principalId,
          allowErrors: true
        });

        // WHEN
        const response = await identityAPI.getTenantPasswordAlgorithms({
          tenantId: '11111111-1111-1111-1111-111111111111',
          allowErrors: true,
          authorized: false,
          additionalHeaders: { authorization: `Bearer ${userJwtToken}` }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // AND
        // validate response
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(403);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        // This endpoint returns an empty body (no generic error payload) on a 403
        // authorization failure, so assert the empty body explicitly.
        expect(response.response.body, 'Response.body should be empty on 403').to.be.empty;
      });
    });
  });
});
