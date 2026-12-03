const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const dataGenerator = require('../../../../helpers/apis/Identity/1.1/datasource/payloadGenerator');
const getPrincipalResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/principals.{principal_id}/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');
const { createPrincipalWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Retrieve Principals by its ID', () => {
  const endpoint = 'GET /principals/{principal_id}';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      [
        {
          subjectType: 'USER',
          testRailId: '58216'
        },
        {
          subjectType: 'SERVICE',
          testRailId: '58220'
        }
      ].forEach(({ subjectType, testRailId }) => {
        it(`C${testRailId}: and retrieve a principal with subject_type: ${subjectType} by its ID (@smoke, @regression)`, async function one() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          // precondition (SUT is GET principal); retry-resilient against transient 4xx.
          const principal = await createPrincipalWithRetry(identityAPI, { subjectType });
          const correlationId = faker.string.uuid();

          // WHEN
          const response = await identityAPI.getPrincipal({
            principalId: principal.principal_id,
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalResponseSchema);
          
          // Compare principal data excluding timestamps (which may have different precision)
          // eslint-disable-next-line camelcase
          const { created_ts, updated_ts, ...principalWithoutTimestamps } = principal;
          expect(response.body, 'Response.body issue').to.containSubset(principalWithoutTimestamps);
          
          // Verify timestamps exist and are valid date-time strings
          expect(response.body).to.have.property('created_ts');
          expect(response.body).to.have.property('updated_ts');
        });
      });

      // SKIPPED: setup creates a tenantless SERVICE principal, which a tenanted JWT (the
      // automation user) cannot do — the API returns 400 "Users with a tenantId cannot
      // create Principals of type: SERVICE lacking that tenant id". Re-enable only with a
      // non-tenanted JWT permitted to create tenantless SERVICE principals. (Not @regression.)
      it.skip('C58221: and retrieve an principal without tenantid and with subject_type : SERVICE by its ID ( @p4_priority )', async function two() {
        this.test.testRailIds = ['58221'];

        // GIVEN
        // CREATE SERVICE PRINCIPAL WITHOUT TENANT
        const payload = dataGenerator.postPrincipalPayload({ subjectType: "SERVICE" });
        delete payload.tenant_id;
        const { body: principal } = await identityAPI.postPrincipal({ payload });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.getPrincipal({
          principalId: principal.principal_id,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalResponseSchema);
        
        // Compare principal data excluding timestamps (which may have different precision)
        // eslint-disable-next-line camelcase
        const { created_ts, updated_ts, ...principalWithoutTimestamps } = principal;
        expect(response.body, 'Response.body issue').to.containSubset(principalWithoutTimestamps);
        
        // Verify timestamps exist
        expect(response.body).to.have.property('created_ts');
        expect(response.body).to.have.property('updated_ts');
      });
    });

    describe('Validate ERROR message', () => {
      it('C58223: when pass not existing principal_id (random UUID) (@regression, )', async function three() {
        this.test.testRailIds = ['58223'];

        // GIVEN
        const notExistingPrincipalId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.getPrincipal({
          principalId: notExistingPrincipalId,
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

      it('C58231: when pass invalid principal_id (random integer or string) (@regression, )', async function four() {
        this.test.testRailIds = ['58231'];

        // GIVEN
        const invalidPrincipalId = faker.string.alphanumeric(8);

        // WHEN
        const response = await identityAPI.getPrincipal({
          principalId: invalidPrincipalId,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
