const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getFaxnumberByDidResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/faxnumbers.by_did.{did_number}/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Retrieve a fax number by DID', () => {
  const endpoint = 'GET /faxnumbers/by_did/{did_number}';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C54684: Should retrieve a fax number if a valid/existing DID number is provided (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['54684'];

        // GIVEN
        const { body: { did_number: didNumber } } = await acsAPI.postFaxnumber();
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getFaxnumberByDid({
          didNumber,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFaxnumberByDidResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          did_number: didNumber
        });
      });
    });

    describe('Validate ERROR message', () => {
      it('C58136: Should return 404 error when pass not existing DID number (random Integer) (@regression, )', async function () {
        this.test.testRailIds = ['58136'];

        // WHEN
        const response = await acsAPI.getFaxnumberByDid({
          didNumber: '11111111111',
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
