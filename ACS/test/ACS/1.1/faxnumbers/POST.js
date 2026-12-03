const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const dataGenerator = require('../../../../helpers/apis/ACS/1.1/datasource/payloadGenerator');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const postFaxnumberResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/faxnumbers/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Add a new fax number to inventory', () => {
  const endpoint = 'POST /faxnumbers';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C61412: Should create a fax number not linked to any tenant (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['61412'];

        // GIVEN
        const payload = dataGenerator.postFaxnumberPayload();
        delete payload.tenant_id;
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.postFaxnumber({
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postFaxnumberResponseSchema);
        expect(response.body, 'Response.body issue').to.include(payload);

        // ensure data is saved
        // WHEN
        const getFaxnumberByDidResponse = await acsAPI.getFaxnumberByDid({ didNumber: payload.did_number });
        // THEN
        expect(getFaxnumberByDidResponse.body, 'getFaxnumberByDidResponse.body issue').to.include(payload);
      });

      it('C61413: Should create a fax number for a tenant (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['61413'];

        // GIVEN
        const payload = dataGenerator.postFaxnumberPayload();

        // WHEN
        const response = await acsAPI.postFaxnumber({
          payload
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postFaxnumberResponseSchema);
        expect(response.body, 'Response.body issue').to.include(payload);

        // ensure data is saved
        // WHEN
        const getFaxnumberByDidResponse = await acsAPI.getFaxnumberByDid({ didNumber: payload.did_number });
        // THEN
        expect(getFaxnumberByDidResponse.body, 'getFaxnumberByDidResponse.body issue').to.include(payload);
      });
    });

    describe('Validate ERROR message', () => {
      it('C61415: Should return 400 error if provided "did_number" already exist (@regression, )', async function () {
        this.test.testRailIds = ['61415'];

        // GIVEN
        const { body: { did_number: existingDidNumber } } = await acsAPI.postFaxnumber();

        // WHEN
        const response = await acsAPI.postFaxnumber({
          didNumber: existingDidNumber,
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

      [
        'did_number',
        'country_calling_code',
        'area_code',
        'is_tollfree',
        'origin',
      ].forEach(requiredField => {
        it(`C61414: Should return 400 error if request body is missing "${requiredField}" field (@regression, )`, async function () {
          this.test.testRailIds = ['61414'];

          // GIVEN
          const payload = dataGenerator.postFaxnumberPayload();
          delete payload[requiredField];

          // WHEN
          const response = await acsAPI.postFaxnumber({
            payload,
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

      it('C61416: Should return 400 error if provided "origin" value is not allowed (@regression, )', async function () {
        this.test.testRailIds = ['61416'];

        // GIVEN
        const payload = dataGenerator.postFaxnumberPayload({
          origin: 'UNKNOWN'
        });

        // WHEN
        const response = await acsAPI.postFaxnumber({
          payload,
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

      it('C61476: Should return 400 error if provided "tenant_id" does not exist (@regression, )', async function () {
        this.test.testRailIds = ['61476'];

        // GIVEN
        const payload = dataGenerator.postFaxnumberPayload({
          tenantId: '11111111-1111-1111-1111-111111111111'
        });

        // WHEN
        const response = await acsAPI.postFaxnumber({
          payload,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // bug:
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
