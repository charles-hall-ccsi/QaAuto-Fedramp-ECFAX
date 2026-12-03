const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getFaxnumberByIdResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/faxnumbers.{faxnumber_id}/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Retrieve a fax number by its ID', () => {
  const endpoint = 'GET /faxnumbers/{faxnumber_id}';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C61410: when provide a valid/existent "faxnumber_id" (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['61410'];

        // GIVEN
        const { body: faxNumber } = await acsAPI.postFaxnumber();
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getFaxnumberById({
          faxnumberId: faxNumber.faxnumber_id,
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFaxnumberByIdResponseSchema);
        
        // Compare faxnumber data excluding timestamps (which may have different precision)
        // eslint-disable-next-line camelcase
        const { created_ts, updated_ts, ...faxNumberWithoutTimestamps } = faxNumber;
        expect(response.body, 'Response.body issue').to.containSubset(faxNumberWithoutTimestamps);
        
        // Verify timestamps exist
        expect(response.body).to.have.property('created_ts');
        expect(response.body).to.have.property('updated_ts');
      });
    });

    describe('Validate ERROR message', () => {
      it('C61411: if provided "faxnumber_id" does not exist (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['61411'];

        // GIVEN
        const faxnumberId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.getFaxnumberById({
          faxnumberId,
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
