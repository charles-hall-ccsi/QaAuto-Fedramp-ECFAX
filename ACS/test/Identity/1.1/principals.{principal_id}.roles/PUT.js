const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker, lodash: { sampleSize } } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const dataGenerator = require('../../../../helpers/apis/Identity/1.1/datasource/payloadGenerator');
const putPrincipalResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/principals.{principal_id}.roles/PUT');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');
const { createPrincipalWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe(`Update a principal's platform roles`, () => {
  const endpoint = 'PUT /principals/{principal_id}/roles';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    let allPlatformRoles = [];

    before('get roles', async () => {
      const getRolesResponse = await identityAPI.getRoles();
      allPlatformRoles = getRolesResponse.body.filter(role => role.role_type === 'PLATFORM' && ( role.name !== "SCIM_USER" && role.name !== "USAGE_REPORT"));
      console.log("allPlatformRoles",allPlatformRoles)
    });

    describe('Validate Success', () => {
      it(`C62343: when update platform roles for USER principal (@smoke, @regression, )`, async function one() {
        this.test.testRailIds = ['62343'];

        // GIVEN
        // Retry-resilient principal setup (precondition; the system under test is PUT roles).
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, {
          subjectType: 'USER'
        });
        const expectedRoles = sampleSize(allPlatformRoles, 2);
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.putPrincipalRoles({
          principalId,
          roleNames: expectedRoles.map(role => role.name),
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(putPrincipalResponseSchema);
        expect(response.body.platform_roles, 'Response.body.platform_roles issue').to.have.lengthOf(expectedRoles.length);
        expect(response.body.platform_roles, 'Response.body.platform_roles issue').to.have.deep.members(expectedRoles.map(role => ({
          role_id: role.role_id,
          name: role.name
        })));

        // WHEN
        const getPrincipalByIdResponse = await identityAPI.getPrincipal({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.platform_roles, 'getPrincipalResponse.body.platform_roles issue').to.have.deep.members(expectedRoles.map(role => ({
          role_id: role.role_id,
          name: role.name
        })));
      });

      it(`C62344: when update platform roles for SERVICE principal (@smoke, @regression, )`, async function two() {
        this.test.testRailIds = ['62344'];

        // GIVEN
        // Retry-resilient principal setup (precondition; the system under test is PUT roles).
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, {
          subjectType: 'SERVICE'
        });
        const expectedRoles = sampleSize(allPlatformRoles, 2);

        // WHEN
        const response = await identityAPI.putPrincipalRoles({
          principalId,
          roleNames: expectedRoles.map(role => role.name)
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(putPrincipalResponseSchema);
        expect(response.body.platform_roles, 'Response.body.platform_roles issue').to.have.lengthOf(expectedRoles.length);
        expect(response.body.platform_roles, 'Response.body.platform_roles issue').to.have.deep.members(expectedRoles.map(role => ({
          role_id: role.role_id,
          name: role.name
        })));

        // WHEN
        const getPrincipalByIdResponse = await identityAPI.getPrincipal({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.platform_roles, 'getPrincipalResponse.body.platform_roles issue').to.have.deep.members(expectedRoles.map(role => ({
          role_id: role.role_id,
          name: role.name
        })));
      });

      // SKIPPED: this test's setup creates a tenantless SERVICE principal, but a tenanted
      // JWT (the automation user) cannot do so — the API deterministically returns 400
      // "Users with a tenantId cannot create Principals of type: SERVICE lacking that
      // tenant id". Re-enable only when run with a non-tenanted JWT permitted to create
      // tenantless SERVICE principals. (Not @regression; does not run in the sweep.)
      it.skip(`C62360: when update platform roles for SERVICE principal (without tenant) (@p4_priority, )`, async function three() {
        this.test.testRailIds = ['62360'];

        // GIVEN
        const postPrincipalPayload = dataGenerator.postPrincipalPayload({
          subjectType: 'SERVICE'
        });
        delete postPrincipalPayload.tenant_id;
        const { body: { principal_id: principalId } } = await identityAPI.postPrincipal({
          payload: postPrincipalPayload
        });
        const expectedRoles = sampleSize(allPlatformRoles, 2);

        // WHEN
        const response = await identityAPI.putPrincipalRoles({
          principalId,
          roleNames: expectedRoles.map(role => role.name)
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(putPrincipalResponseSchema);
        expect(response.body.platform_roles, 'Response.body.platform_roles issue').to.have.lengthOf(expectedRoles.length);
        expect(response.body.platform_roles, 'Response.body.platform_roles issue').to.have.deep.members(expectedRoles.map(role => ({
          role_id: role.role_id,
          name: role.name
        })));

        // WHEN
        const getPrincipalByIdResponse = await identityAPI.getPrincipal({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.platform_roles, 'getPrincipalResponse.body.platform_roles issue').to.have.deep.members(expectedRoles.map(role => ({
          role_id: role.role_id,
          name: role.name
        })));
      });
    });

    describe('Validate Error', () => {
      it('C62353: on attempt to update platform roles for not existing principal (@regression, )', async function four() {
        this.test.testRailIds = ['62353'];

        // GIVEN
        const notExistingPrincipalId = '11111111-1111-1111-1111-111111111111';
        const expectedRoles = sampleSize(allPlatformRoles, 2);

        // WHEN
        const response = await identityAPI.putPrincipalRoles({
          principalId: notExistingPrincipalId,
          roleNames: expectedRoles.map(role => role.name),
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

      it('C62354: on attempt to submit invalid platform role names (@regression, )', async function five() {
        this.test.testRailIds = ['62354'];

        // GIVEN
        // Retry-resilient principal setup (precondition; the system under test is the
        // invalid-role PUT below, which is expected to return 400).
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI);
        const invalidPlatformRoleNames = ['USER', 'ACCOUNT_ADMIN']

        // WHEN
        const response = await identityAPI.putPrincipalRoles({
          principalId,
          roleNames: invalidPlatformRoleNames,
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
