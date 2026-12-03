const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker, config } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData, randomCase } = require('../../../../helpers/utils');
const getAccountsByNameResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.byname.{account_name}/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Retrieve a list of accounts by name', () => {
  const endpoint = 'GET /accounts/byname/{account_name}';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C57901: Should retrieve only accounts which name matches provided "account_name" value (@smoke, @regression, )', async function one() {
        this.test.testRailIds = ['57901'];

        // GIVEN
        const randomString = faker.string.alphanumeric(25);
        const { body: { account_id: accountId1 } } = await acsAPI.postAccount({
          name: `${randomString} ACS Test Account`
        });
        const { body: { account_id: accountId2 } } = await acsAPI.postAccount({
          parentId: accountId1,
          name: `ACS Test ${randomString} Account`
        });
        const { body: { account_id: accountId3 } } = await acsAPI.postAccount({
          name: `ACS Test Account ${randomString}`
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAccountsByName({
          searchText: randomString,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountsByNameResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset([
          { account_id: accountId1 },
          { account_id: accountId2 },
          { account_id: accountId3 },
        ]);
      });

      it('C57993: Should retrieve accounts which name matches provided "account_name" value even if characters case is different (@regression, )', async function two() {
        this.test.testRailIds = ['57993'];

        // GIVEN
        const randomString = faker.string.alphanumeric(25);
        const { body: { account_id: accountId1 } } = await acsAPI.postAccount({
          name: `ACS Test Account ${randomCase(randomString)}`
        });
        const { body: { account_id: accountId2 } } = await acsAPI.postAccount({
          parentId: accountId1,
          name: `ACS Test Account ${randomCase(randomString)}`
        });
        const { body: { account_id: accountId3 } } = await acsAPI.postAccount({
          parentId: accountId2,
          name: `ACS Test Account ${randomCase(randomString)}`
        });

        // WHEN
        const response = await acsAPI.getAccountsByName({
          searchText: randomString
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountsByNameResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset([
          { account_id: accountId1 },
          { account_id: accountId2 },
          { account_id: accountId3 },
        ]);
      });

      it('C57994: Should trim value of "account_name" parameter before matching (@regression, )', async function three() {
        this.test.testRailIds = ['57994'];

        // GIVEN
        const randomString = faker.string.alphanumeric(25);
        const { body: { account_id: accountId1 } } = await acsAPI.postAccount({
          name: `${randomString} ACS Test Account`
        });
        const { body: { account_id: accountId2 } } = await acsAPI.postAccount({
          parentId: accountId1,
          name: `ACS Test ${randomString} Account`
        });
        const { body: { account_id: accountId3 } } = await acsAPI.postAccount({
          name: `ACS Test Account ${randomString}`
        });

        // WHEN
        const response = await acsAPI.getAccountsByName({
          searchText: ` ${randomString} `
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountsByNameResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset([
          { account_id: accountId1 },
          { account_id: accountId2 },
          { account_id: accountId3 },
        ]);
      });

      it('C57995: Should return empty array if no matches found (@regression, )', async function four() {
        this.test.testRailIds = ['57995'];

        // GIVEN
        const randomString = faker.string.alphanumeric(25);

        // WHEN
        const response = await acsAPI.getAccountsByName({
          searchText: ` ${randomString} `
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountsByNameResponseSchema);
        expect(response.body, 'Response.body issue').to.eql([]);
      });

      it('C59326: Should return only child accounts of specified parent (@regression, )', async function five() {
        this.test.testRailIds = ['59326'];

        // GIVEN
        const randomString = faker.string.alphanumeric(25);
        // create parent account
        const { body: { account_id: parentAccountId1 } } = await acsAPI.postAccount();
        // create child account for {parentAccountId1} using {randomString} in the name
        const { body: { account_id: accountId1 } } = await acsAPI.postAccount({
          parentId: parentAccountId1,
          name: `ACS Test Account ${randomString}`
        });
        // create one more child account for {parentAccountId1}. Note: the name does NOT include {randomString}
        await acsAPI.postAccount({
          parentId: parentAccountId1,
          name: `ACS Test Account ${faker.string.alphanumeric(25)}`
        });
        // create another parent account
        const { body: { account_id: parentAccountId2 } } = await acsAPI.postAccount();
        // create child account for {parentAccountId2} using {randomString} in the name
        await acsAPI.postAccount({
          parentId: parentAccountId2,
          name: `ACS Test Account ${randomString}`
        });

        // WHEN
        const response = await acsAPI.getAccountsByName({
          searchText: randomString,
          parentId: parentAccountId1
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountsByNameResponseSchema);
        expect(response.body, 'Response.body not passed validation').to.have.lengthOf(1);
        expect(response.body, 'Response.body issue').to.containSubset([
          { account_id: accountId1 }
        ]);
      });

      // this is a multi tenant thing now, so we can't run it yet
      it(`C59333: Should return only accounts belonging to the specified tenant (@regression,  )`, async function six() {
        this.test.testRailIds = ['59333'];

        // GIVEN
        const tenantId = config.get('account_details.tenant_id');
        const randomString = faker.string.alphanumeric(25);

        // Create account in our tenant
        await acsAPI.postAccount({
          name: `${randomString} ACS Test Account`,
          tenantId
        });

        // WHEN - search with correct tenant_id filter
        const response = await acsAPI.getAccountsByName({
          searchText: randomString,
          tenantId
        });

        // THEN - should find the account
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountsByNameResponseSchema);
        expect(response.body, 'Should return the account for matching tenant').to.have.lengthOf(1);
        expect(response.body, 'Response.body issue').to.containSubset([
          { tenant_id: tenantId }
        ]);
      });

      it(`C63520: should also return "fqdn" if "include_fqdn" query parameter is provided with "true" value (@regression, )`, async function seven() {
        this.test.testRailIds = ['63520'];

        // GIVEN
        const accountId = config.get('account_details.account_id');
        const { body: { name: parentAccountName } } = await acsAPI.getAccount({
          accountId
        });
        const { body: childAccount } = await acsAPI.postAccount({
          parentId: accountId
        });

        // WHEN
        const response = await acsAPI.getAccountsByName({
          searchText: childAccount.name,
          includeFqdn: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountsByNameResponseSchema);
        expect(response.body[0], 'Response.body[0] should have fqdn property').to.have.property('fqdn');
        expect(response.body[0].fqdn, 'fqdn should contain parent account name').to.include(parentAccountName);
        expect(response.body[0].fqdn, 'fqdn should end with child account name').to.include(childAccount.name);
      });
    });
  });
});
