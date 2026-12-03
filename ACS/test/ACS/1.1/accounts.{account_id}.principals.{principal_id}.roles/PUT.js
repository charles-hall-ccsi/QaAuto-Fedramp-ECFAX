const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker, lodash: { sampleSize } } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const putPrincipalRolesInAccountResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.principals.{principal_id}.roles/PUT');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe(`Update a principal's roles in an account`, () => {
  const endpoint = 'PUT /accounts/{account_id}/principals/{principal_id}/roles';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      [
        'USER',
        'SERVICE'
      ].forEach(principalType => {
        it(`C62356: principal_type=${principalType} > when provide valid available role names (@smoke, @regression, )`, async function () {
          this.test.testRailIds = ['62356'];

          // GIVEN
          const { body: { account_id: accountId } } = await acsAPI.postAccount();
          const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy({ principalType });
          await acsAPI.postAccountPrincipal({
            accountId,
            principalId,
            roles: sampleSize(['REPORT_VIEWER', 'USER', 'ACCOUNT_ADMIN'], 1)
          });
          const expectedRoles = sampleSize(['REPORT_VIEWER', 'USER', 'ACCOUNT_ADMIN'], 2);
          const correlationId = faker.string.uuid();

          // WHEN
          const response = await acsAPI.putPrincipalRolesInAccount({
            accountId,
            principalId,
            roleNames: expectedRoles,
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(putPrincipalRolesInAccountResponseSchema);
          expect(response.body.accounts, 'Response.body.accounts issue').to.have.lengthOf(1);
          expect(response.body.accounts[0].roles, 'Response.body.accounts[0].roles issue').to.deep.equal(expectedRoles);

          // WHEN
          const getAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId });
          // THEN
          expect(getAccountPrincipalsResponse.body, 'getAccountPrincipalsResponse.body issue').to.containSubset([{
            principal_id: principalId,
            roles: expectedRoles
          }]);
        });
      });
    });

    describe('Validate ERROR message', () => {
      it('C62357: when provide not existing role name (@regression)', async function () {
        this.test.testRailIds = ['62357'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['REPORT_VIEWER']
        });
        const notExistingAccountRoleName = 'TENANT_ADMIN';

        // WHEN
        const response = await acsAPI.putPrincipalRolesInAccount({
          accountId,
          principalId,
          roleNames: [notExistingAccountRoleName],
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

      it('C62358: when provide not existing principal_id (@regression)', async function () {
        this.test.testRailIds = ['62358'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.putPrincipalRolesInAccount({
          accountId,
          principalId: principalIdInvalid,
          roleNames: ['USER'],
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

      it('C62359: when provide not existing account_id (@regression)', async function () {
        this.test.testRailIds = ['62359'];

        // GIVEN
        const accountId = '11111111-1111-1111-1111-111111111111';
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();

        // WHEN
        const response = await acsAPI.putPrincipalRolesInAccount({
          accountId,
          principalId,
          roleNames: ['USER'],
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
