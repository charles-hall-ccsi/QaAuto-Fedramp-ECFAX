const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getAccountAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.attributes/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe(`Retrieve the list of an account's generic attributes`, () => {
  const endpoint = 'GET /accounts/{account_id}/attributes';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it(`C54578: Should retrieve the list of an account's generic attributes (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['54578'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAccountAttributes({
          accountId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountAttributesResponseSchema);
        expect(response.body, 'Response.body does NOT include "create_outbound_subs" generic attribute').to.containSubset([
          { name: 'create_outbound_subs', value: true, type: 'BOOLEAN', is_mutable: true }
        ]);
        expect(response.body, 'Response.body does NOT include "billing_code" generic attribute').to.containSubset([
          { name: 'billing_code', value: '', type: 'STRING', is_mutable: true }
        ]);
        expect(response.body, 'Response.body does NOT include "org_level" generic attribute').to.containSubset([
          { name: 'org_level', value: '', type: 'STRING', is_mutable: true }
        ]);
      });
    });

    describe('Validate ERROR message', () => {
      it('C57617: when pass non existing account_id (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['57617'];

        // GIVEN
        const accountId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.getAccountAttributes({
          accountId,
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
