const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('List all child accounts of the supplied account', () => {
  const endpoint = 'GET /accounts/{account_id}/subaccounts';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      let parentAccount;
      let childActiveAccount1;
      let childActiveAccount2;
      let childInactiveAccount;

      before('create accounts', async () => {
        // create parent account
        const postParentAccountResponse = await acsAPI.postAccount();
        parentAccount = postParentAccountResponse.body;
        // create two ACTIVE child accounts
        const postActiveChildAccount1Response = await acsAPI.postAccount({
          parentId: parentAccount.account_id
        });
        childActiveAccount1 = postActiveChildAccount1Response.body;
        const postActiveChildAccount2Response = await acsAPI.postAccount({
          parentId: parentAccount.account_id
        });
        childActiveAccount2 = postActiveChildAccount2Response.body;
        // create one INACTIVE child accounts
        const postInactiveChildAccountResponse = await acsAPI.postAccount({
          parentId: parentAccount.account_id,
          status: 'INACTIVE'
        });
        childInactiveAccount = postInactiveChildAccountResponse.body;
        // create a principal and assign it to the first ACTIVE sub-account
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({
          accountId: childActiveAccount1.account_id,
          principalId,
          roles: ['USER']
        });
      });

      it('C63430: Should return only ACTIVE sub-accounts with a basic info by default (@smoke, @regression,  )', async function () {
        this.test.testRailIds = ['63430'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAccountSubaccounts({
          accountId: parentAccount.account_id,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);

        expect(response.body, 'parent account data is not as expected').to.include({
          account_id: parentAccount.account_id,
          name: parentAccount.name,
          status: 'ACTIVE'
        });
        expect(response.body, `parent account data is not as expected`).to.have.property('subaccounts').that.is.an('array');

        expect(response.body.subaccounts, 'sub-accounts data is not as expected').to.have.lengthOf(2);
        expect(response.body.subaccounts, 'sub-accounts data is not as expected').to.containSubset([
          { account_id: childActiveAccount1.account_id, name: childActiveAccount1.name, status: 'ACTIVE' },
          { account_id: childActiveAccount2.account_id, name: childActiveAccount2.name, status: 'ACTIVE' }
        ]);
      });

      it('C54555: Should return only ACTIVE sub-accounts with a full info when provide "include_account_info=true" (@smoke, @regression,  )', async function () {
        this.test.testRailIds = ['54555'];

        // WHEN
        const response = await acsAPI.getAccountSubaccounts({
          accountId: parentAccount.account_id,
          includeAccountInfo: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

        expect(response.body, 'Response: parent account data is not as expected').to.containSubset({
          account_id: parentAccount.account_id,
          tenant_id: parentAccount.tenant_id,
          parent_id: parentAccount.parent_id,
          name: parentAccount.name,
          status: 'ACTIVE',
          number_of_assigned_users: 0,
        });
        expect(response.body, `parent account data is not as expected`).to.have.property('attributes').that.is.an('object');
        expect(response.body, `parent account data is not as expected`).to.have.property('subaccounts').that.is.an('array');

        expect(response.body.subaccounts, 'sub-accounts data is not as expected').to.have.lengthOf(2);
        expect(response.body.subaccounts, 'sub-accounts data is not as expected').to.containSubset([
          {
            account_id: childActiveAccount1.account_id,
            tenant_id: childActiveAccount1.tenant_id,
            parent_id: childActiveAccount1.parent_id,
            name: childActiveAccount1.name,
            status: 'ACTIVE',
            number_of_assigned_users: 1,
          },
          {
            account_id: childActiveAccount2.account_id,
            tenant_id: childActiveAccount2.tenant_id,
            parent_id: childActiveAccount2.parent_id,
            name: childActiveAccount2.name,
            status: 'ACTIVE',
            number_of_assigned_users: 0,
          }
        ]);
        response.body.subaccounts.forEach(subaccount => {
          expect(subaccount, 'sub-account data is not as expected').to.have.property('attributes').that.is.an('object');
        });
      });

      it('C63427: Should return ACTIVE and INACTIVE sub-accounts with a basic info when provide "include_inactive_accounts=true" (@regression)', async function () {
        this.test.testRailIds = ['63427'];

        // WHEN
        const response = await acsAPI.getAccountSubaccounts({
          accountId: parentAccount.account_id,
          includeInactiveAccounts: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

        expect(response.body, 'Response: parent account data is not as expected').to.include({
          account_id: parentAccount.account_id,
          name: parentAccount.name,
          status: 'ACTIVE'
        });
        expect(response.body, `parent account data is not as expected`).to.have.property('subaccounts').that.is.an('array');

        expect(response.body.subaccounts, 'sub-accounts data is not as expected').to.have.lengthOf(3);
        expect(response.body.subaccounts, 'sub-accounts data is not as expected').to.containSubset([
          {
            account_id: childActiveAccount1.account_id,
            name: childActiveAccount1.name,
            status: 'ACTIVE'
          },
          {
            account_id: childActiveAccount2.account_id,
            name: childActiveAccount2.name,
            status: 'ACTIVE'
          },
          {
            account_id: childInactiveAccount.account_id,
            name: childInactiveAccount.name,
            status: 'INACTIVE'
          }
        ]);
      });

      it('C63428: Should return ACTIVE and INACTIVE sub-accounts with a full info when provide "include_account_info=true" and "include_inactive_accounts=true" (@regression)', async function () {
        this.test.testRailIds = ['63428'];

        // WHEN
        const response = await acsAPI.getAccountSubaccounts({
          accountId: parentAccount.account_id,
          includeAccountInfo: true,
          includeInactiveAccounts: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

        expect(response.body, 'Response: parent account data is not as expected').to.include({
          account_id: parentAccount.account_id,
          tenant_id: parentAccount.tenant_id,
          parent_id: parentAccount.parent_id,
          name: parentAccount.name,
          status: 'ACTIVE',
          number_of_assigned_users: 0,
        });
        expect(response.body, `parent account data is not as expected`).to.have.property('attributes').that.is.an('object');
        expect(response.body, `parent account data is not as expected`).to.have.property('subaccounts').that.is.an('array');

        expect(response.body.subaccounts, 'sub-accounts data is not as expected').to.have.lengthOf(3);
        expect(response.body.subaccounts, 'sub-accounts data is not as expected').to.containSubset([
          {
            account_id: childActiveAccount1.account_id,
            tenant_id: childActiveAccount1.tenant_id,
            parent_id: childActiveAccount1.parent_id,
            name: childActiveAccount1.name,
            status: 'ACTIVE',
            number_of_assigned_users: 1,
          },
          {
            account_id: childActiveAccount2.account_id,
            tenant_id: childActiveAccount2.tenant_id,
            parent_id: childActiveAccount2.parent_id,
            name: childActiveAccount2.name,
            status: 'ACTIVE',
            number_of_assigned_users: 0,
          },
          {
            account_id: childInactiveAccount.account_id,
            tenant_id: childActiveAccount2.tenant_id,
            parent_id: childActiveAccount2.parent_id,
            name: childInactiveAccount.name,
            status: 'INACTIVE',
            number_of_assigned_users: 0
          }
        ]);
        response.body.subaccounts.forEach(subaccount => {
          expect(subaccount, 'sub-account data is not as expected').to.have.property('attributes').that.is.an('object');
        });
      });
    });

    describe('Validate ERROR message', () => {
      it('C63431: when provide inactive account "account_id" without passing "include_inactive_accounts=true" (@regression)', async function () {
        this.test.testRailIds = ['63431'];

        // GIVEN
        const { body: { account_id: inactiveAccountId} } = await acsAPI.postAccount({
          status: 'INACTIVE'
        });

        // WHEN
        const response = await acsAPI.getAccountSubaccounts({
          accountId: inactiveAccountId,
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

      it('C54556: when pass not existing account_id (random UUID) (@regression)', async function () {
        this.test.testRailIds = ['54556'];

        // GIVEN
        const notExistingAccountId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAccountSubaccounts({
          accountId: notExistingAccountId,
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

      it('C56962: when pass invalid accounts_id (random integer or string) (@regression)', async function () {
        this.test.testRailIds = ['56962'];

        // GIVEN
        const invalidAccountId = faker.string.alphanumeric(8);

        // WHEN
        const response = await acsAPI.getAccountSubaccounts({
          accountId: invalidAccountId,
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
