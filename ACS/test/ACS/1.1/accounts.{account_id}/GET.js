const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getAccountResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let DEFAULT_ROOT_ACCOUNT_ID 

describe('Retrieve an account by its ID', () => {
  const endpoint = 'GET /accounts/{account_id}';

  before('set latest data from config file',async () =>{
      DEFAULT_ROOT_ACCOUNT_ID = config.get('account_details.tenant_id'); 
    })

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C54423: when provide existing/valid account_id (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['54423'];

        // GIVEN
        const { body: account } = await acsAPI.postAccount({
          withAttributes: true
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAccount({
          accountId: account.account_id,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountResponseSchema);
        
        // Compare account data excluding timestamps (which may have different precision)
        // eslint-disable-next-line camelcase
        const { created_ts, updated_ts, ...accountWithoutTimestamps } = account;
        expect(response.body, 'Response.body issue').to.containSubset(accountWithoutTimestamps);
        
        // Verify timestamps exist
        expect(response.body).to.have.property('created_ts');
        expect(response.body).to.have.property('updated_ts');
      });

      it(`C63519: should also return "fqdn" if "include_fqdn" query parameter is provided with "true" value (@regression, )`, async function () {
        this.test.testRailIds = ['63519'];

        // GIVEN
        // const rootAccountId = config.get('apis.accountApi.root_account_id');
        const rootAccountId = DEFAULT_ROOT_ACCOUNT_ID;
        const { body: { name: rootAccountName } } = await acsAPI.getAccount({
          accountId: rootAccountId
        });
        const { body: accountA } = await acsAPI.postAccount({
          parentId: rootAccountId
        });
        const { body: accountB } = await acsAPI.postAccount({
          parentId: accountA.account_id
        });
        const { body: accountC } = await acsAPI.postAccount({
          parentId: accountB.account_id
        });

        // WHEN
        const response = await acsAPI.getAccount({
          accountId: accountC.account_id,
          includeFqdn: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          fqdn: `${rootAccountName}>${accountA.name}>${accountB.name}>${accountC.name}`
        });
      });
    });

    describe('Validate ERROR message', () => {
      it('C54553: when pass not existing account_id (random UUID) (@smoke, @regression , )', async function () {
        this.test.testRailIds = ['54553'];

        // GIVEN
        const notExistingAccountId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAccount({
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

      it('C54554: when pass invalid accounts_id (random integer or string) (@regression, )', async function () {
        this.test.testRailIds = ['54554'];

        // GIVEN
        const invalidAccountId = faker.string.alphanumeric(8);

        // WHEN
        const response = await acsAPI.getAccount({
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
