const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getAccountLineageResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.lineage/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let DEFAULT_ROOT_ACCOUNT_ID

describe(`Retrieve an account's lineage`, () => {
  const endpoint = 'GET /accounts/{account_id}/lineage';
  
  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });
  before('set latest data from config file',async () =>{
    DEFAULT_ROOT_ACCOUNT_ID = config.get('account_details.tenant_id'); 
  })
  describe(`${endpoint}`, () => {
    
    describe('Validate SUCCESS message', () => {
      let rootAccount

      it(`C62430: Should retrieve an account's lineage (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['62430'];


        const response2 = await acsAPI.getAccount({ accountId: DEFAULT_ROOT_ACCOUNT_ID });
        rootAccount = response2.body;


        // GIVEN
        const { body: accountA } = await acsAPI.postAccount({
          orgLevel: 'A'
        });
        const { body: accountB } = await acsAPI.postAccount({
          parentId: accountA.account_id,
          orgLevel: 'B'
        });
        const { body: accountC } = await acsAPI.postAccount({
          parentId: accountB.account_id,
          orgLevel: 'C'
        });
        const { body: accountD } = await acsAPI.postAccount({
          parentId: accountC.account_id,
          orgLevel: 'D'
        });

        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAccountLineage({
          accountId: accountD.account_id,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountLineageResponseSchema);
        expect(response.body, 'Response.body issue').to.deep.equal({
          fqdn: `${rootAccount.name}>${accountA.name}>${accountB.name}>${accountC.name}>${accountD.name}`,
          lineage: {
            account_id: accountD.account_id,
            name: accountD.name,
            org_level: accountD.attributes.org_level,
            parent: {
              account_id: accountC.account_id,
              name: accountC.name,
              org_level: accountC.attributes.org_level,
              parent: {
                account_id: accountB.account_id,
                name: accountB.name,
                org_level: accountB.attributes.org_level,
                parent: {
                  account_id: accountA.account_id,
                  name: accountA.name,
                  org_level: accountA.attributes.org_level,
                  parent: {
                    account_id: rootAccount.account_id,
                    name: rootAccount.name,
                    org_level: rootAccount.attributes.org_level
                  }
                }
              }
            }
          }
        });
      });
    });

    describe('Validate ERROR message', () => {
      it('C62438: when pass not existing account_id (random UUID) (@regression, )', async function () {
        this.test.testRailIds = ['62438'];

        // GIVEN
        const notExistingAccountId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAccountLineage({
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

      it('C62439: when pass invalid accounts_id (random integer or string) (@regression, )', async function () {
        this.test.testRailIds = ['62439'];

        // GIVEN
        const invalidAccountId = faker.string.alphanumeric(8);

        // WHEN
        const response = await acsAPI.getAccountLineage({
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
