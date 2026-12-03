const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData, randomCase } = require('../../../../helpers/utils');
const patchAccountResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}/PATCH');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Update core attributes of an account', () => {
  const endpoint = 'PATCH /accounts/{account_id}';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C57632: when patch all allowed paths (parent_id, name and status), with REPLACE operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['57632'];

        // GIVEN
        const { body: { account_id: newParentId } } = await acsAPI.postAccount();
        const newName = `ACS Test Account (can be deleted) ${faker.string.uuid()}`;
        const newStatus = 'INACTIVE';
        const { body: toBeUpdatedAccount } = await acsAPI.postAccount();
        delete toBeUpdatedAccount.updated_ts;
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchAccount({
          accountId: toBeUpdatedAccount.account_id,
          payload: [
            {
              op: 'replace',
              path: '/parent_id',
              value: newParentId
            },
            {
              op: 'replace',
              path: '/name',
              value: newName
            },
            {
              op: 'replace',
              path: '/status',
              value: newStatus
            }
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchAccountResponseSchema);
        
        // Compare account data excluding timestamps (which may have different precision)
        // eslint-disable-next-line camelcase
        const { created_ts, updated_ts, ...accountWithoutTimestamps } = toBeUpdatedAccount;
        expect(response.body, 'Response.body issue').to.containSubset({
          ...accountWithoutTimestamps,
          parent_id: newParentId,
          name: newName,
          status: newStatus,
          parent_name: response.body.parent_name
        });
        
        // Verify timestamps exist
        expect(response.body).to.have.property('created_ts');
        expect(response.body).to.have.property('updated_ts');
      });

      it('C57638: when patch only account\'s parent_id, with REPLACE operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['57638'];

        // GIVEN
        const { body: { account_id: rootAccountId } } = await acsAPI.postAccount();
        const { body: { account_id: newParentId } } = await acsAPI.postAccount();
        console.log(`root is ${rootAccountId}`)
        const { body: toBeUpdatedAccount } = await acsAPI.postAccount({
          parentId: rootAccountId
        });
        delete toBeUpdatedAccount.updated_ts;
        delete toBeUpdatedAccount.created_ts;

        // WHEN
        const response = await acsAPI.patchAccount({
          accountId: toBeUpdatedAccount.account_id,
          payload: [{
            op: 'replace',
            path: '/parent_id',
            value: newParentId
          }]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchAccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          ...toBeUpdatedAccount,
          parent_id: newParentId,
          parent_name: response.body.parent_name
        });
      });

      it('C57639: when patch only account\'s name, with REPLACE operation (@regression, )', async function () {
        this.test.testRailIds = ['57639'];

        // GIVEN
        const { body: toBeUpdatedAccount } = await acsAPI.postAccount();
        delete toBeUpdatedAccount.updated_ts;
        delete toBeUpdatedAccount.created_ts;
        const newName = `ACS Test Account (can be deleted) ${faker.string.uuid()}`;

        // WHEN
        const response = await acsAPI.patchAccount({
          accountId: toBeUpdatedAccount.account_id,
          payload: [{
            op: 'replace',
            path: '/name',
            value: newName
          }]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchAccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          ...toBeUpdatedAccount,
          name: newName
        });
      });

      context('when patch account\'s status using different valid values, with REPLACE operation (@smoke, @regression, )', () => {
        const testRailId = '57640';
        let accountId;

        before('create an account', async () => {
          const response = await acsAPI.postAccount();
          accountId = response.body.account_id;
        });

        ['SUSPENDED', 'INACTIVE', 'ACTIVE'].forEach(status => {
          it(`C${testRailId}: patch status with "${status}"`, async function () {
            this.test.testRailIds = [testRailId];

            // WHEN
            const response = await acsAPI.patchAccount({
              accountId,
              payload: [{
                op: 'replace',
                path: '/status',
                value: status
              }]
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchAccountResponseSchema);
            expect(response.body, 'Response.body issue').to.include({
              status
            });
          });
        });
      });

      context('when patch account\'s name using different valid values, with REPLACE operation (@regression)', () => {
        const testRailIds = '57650';
        let accountId;

        before('create an account', async () => {
          const response = await acsAPI.postAccount();
          accountId = response.body.account_id;
        });

        [
          {
            scenario: 'name with 100 Chars (Max Length)',
            accountName: `ACS Test Account ${faker.string.alphanumeric(83)}`
          },
          {
            scenario: 'name with 1 Chars (Min Length)',
            accountName: faker.string.alphanumeric(1)
          },
          {
            scenario: 'name with numeric chars only',
            accountName: faker.number.int({ min: 1, max: 9999999999 }).toString()
          },
          {
            scenario: 'name special characters',
            accountName: `ACS Test Account !@#$%^&*()_+~}{][\\| ${faker.string.uuid()}`
          }
        ].forEach(({ scenario, accountName }) => {
          it(`C${testRailIds}: ${scenario}`, async function () {
            this.test.testRailIds = [testRailIds];

            // WHEN
            const response = await acsAPI.patchAccount({
              accountId,
              payload: [{
                op: 'replace',
                path: '/name',
                value: accountName
              }]
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchAccountResponseSchema);
            expect(response.body, 'Response.body issue').to.include({
              name: accountName
            });
          });
        });
      });

      it('C57651: when patch account\'s name it should trim provided value (@regression, )', async function () {
        this.test.testRailIds = ['57651'];

        // GIVEN
        const { body: toBeUpdatedAccount } = await acsAPI.postAccount();
        delete toBeUpdatedAccount.updated_ts;
        delete toBeUpdatedAccount.created_ts;
        const newName = `ACS Test Account (can be deleted) ${faker.string.uuid()}`;

        // WHEN
        const response = await acsAPI.patchAccount({
          accountId: toBeUpdatedAccount.account_id,
          payload: [{
            op: 'replace',
            path: '/name',
            value: `   ${newName}   `
          }]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchAccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          ...toBeUpdatedAccount,
          name: newName
        });
      });
    });

    describe('Validate ERROR message', () => {
      it('C58125: when pass CLOSED status with replace operation (@regression, )', async function () {
        this.test.testRailIds = ['58125'];

        // GIVEN
        const { body: toBeUpdatedAccount } = await acsAPI.postAccount();

        // WHEN
        const response = await acsAPI.patchAccount({
          accountId: toBeUpdatedAccount.account_id,
          payload: [{
            op: 'replace',
            path: '/status',
            value: 'CLOSED'
          }],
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

      it('C57653: when pass not existing parent_id (random UUID) (@regression, )', async function () {
        this.test.testRailIds = ['57653'];

        // GIVEN
        const { body: toBeUpdatedAccount } = await acsAPI.postAccount();
        const notExistingParentId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchAccount({
          accountId: toBeUpdatedAccount.account_id,
          payload: [{
            op: 'replace',
            path: '/parent_id',
            value: notExistingParentId
          }],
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
        // This endpoint returns an empty body (no generic error payload) when the
        // supplied parent_id does not exist, so assert the empty body explicitly.
        expect(response.response.body, 'Response.body should be empty on 404').to.be.empty;
      });

      it('C57654: when pass parent_id of own child account (@regression, )', async function () {
        this.test.testRailIds = ['57654'];

        // GIVEN
        const { body: rootAccount } = await acsAPI.postAccount();
        const { body: firstLevelChildAccount } = await acsAPI.postAccount({
          parentId: rootAccount.account_id
        });
        const { body: secondLevelChildAccount } = await acsAPI.postAccount({
          parentId: firstLevelChildAccount.account_id
        });
        const { body: thirdLevelChildAccount } = await acsAPI.postAccount({
          parentId: secondLevelChildAccount.account_id
        });

        // WHEN
        const response = await acsAPI.patchAccount({
          accountId: firstLevelChildAccount.account_id,
          payload: [{
            op: 'replace',
            path: '/parent_id',
            value: thirdLevelChildAccount.account_id
          }],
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

      it('C57655: when patch name with existing name on the same hierarchy level (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['57655'];

        // GIVEN
        const { body: rootAccount } = await acsAPI.postAccount();
        const { body: { name: existingName } } = await acsAPI.postAccount({
          parentId: rootAccount.account_id
        });
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          parentId: rootAccount.account_id
        });

        // WHEN
        const response = await acsAPI.patchAccount({
          accountId,
          payload: [{
            op: 'replace',
            path: '/name',
            value: existingName
          }],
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

      it('C57656: when patch name with existing name on the same hierarchy level (case sensitivity test) (@regression, )', async function () {
        this.test.testRailIds = ['57656'];

        // GIVEN
        const { body: rootAccount } = await acsAPI.postAccount();
        const { body: { name: existingName } } = await acsAPI.postAccount({
          parentId: rootAccount.account_id
        });
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          parentId: rootAccount.account_id
        });

        // WHEN
        const response = await acsAPI.patchAccount({
          accountId,
          payload: [{
            op: 'replace',
            path: '/name',
            value: randomCase(existingName)
          }],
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

      context('when patch account\'s name using invalid value, with REPLACE operation (@regression)', () => {
        const testRailId = '57657';
        let accountId;

        before('create an account', async () => {
          const response = await acsAPI.postAccount();
          accountId = response.body.account_id;
        });

        [
          {
            scenario: 'name is empty',
            accountName: ''
          },
          {
            scenario: 'name is whitespace only',
            accountName: ' '
          },
          {
            scenario: 'name is more than 100 chars long',
            accountName: faker.string.alphanumeric(101)
          }
        ].forEach(({ scenario, accountName }) => {
          it(`C${testRailId}: ${scenario}`, async function () {
            this.test.testRailIds = [testRailId];

            // WHEN
            const response = await acsAPI.patchAccount({
              accountId,
              payload: [{
                op: 'replace',
                path: '/name',
                value: accountName
              }],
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

      it('C57658: when patch account\'s status using invalid value, with REPLACE operation (@regression, )', async function () {
        this.test.testRailIds = ['57658'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const invalidStatus = 'ACTIVE1';

        // WHEN
        const response = await acsAPI.patchAccount({
          accountId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: invalidStatus
          }],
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

      context('when patch account\'s core attributes, with REMOVE operation (@regression)', () => {
        let accountId;

        before('create an account', async () => {
          const response = await acsAPI.postAccount();
          accountId = response.body.account_id;
        });

        [
          {
            coreAttribute: 'parent_id',
            testRailId: '57642'
          },
          {
            coreAttribute: 'name',
            testRailId: '57643'
          },
          {
            coreAttribute: 'status',
            testRailId: '57644'
          }
        ].forEach(({ coreAttribute, testRailId }) => {
          it(`C${testRailId}: core attribute "${coreAttribute}"`, async function () {
            this.test.testRailIds = [testRailId];

            // WHEN
            const response = await acsAPI.patchAccount({
              accountId,
              payload: [{
                op: 'remove',
                path: `/${coreAttribute}`
              }],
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
  });
});
