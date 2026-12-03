const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const dataGenerator = require('../../../../helpers/apis/ACS/1.1/datasource/payloadGenerator');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const patchFaxnumberResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/faxnumbers.{faxnumber_id}/PATCH');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let DEFAULT_TENANT_ID

describe('Update elements of a fax number', () => {
  const endpoint = 'PATCH /faxnumbers/{faxnumber_id}';

  before('set latest data from config file', async () => {
    DEFAULT_TENANT_ID = config.get('account_details.tenant_id');
  })
  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);
  });

  describe(`${endpoint}`, () => {

    describe('Validate SUCCESS message', () => {

      context('Should update', () => {
        let faxnumberId;
        // let tenant;

        before('create a fax number', async () => {

          const payload = dataGenerator.postFaxnumberPayload();
          // tenant = payload.tenant_id;
          delete payload.tenant_id;
          const response = await acsAPI.postFaxnumber({ payload });
          faxnumberId = response.body.faxnumber_id;

        });

        [
          {
            field: 'country_calling_code',
            value: 7,
            testRailId: '61418',
            tags: '(@smoke, @regression, )'
          },
          {
            field: 'area_code',
            value: 888,
            testRailId: '61420',
            tags: '(@smoke, @regression, )'
          },
          {
            field: 'did_number',
            value: parseInt(`7888${faker.number.int({ min: 1000000, max: 9999999 })}`),
            testRailId: '61421',
            tags: '(@smoke, @regression, )'
          },
          {
            field: 'tenant_id',
            value: 'tenant',
            testRailId: '61422',
            tags: '(@regression, )'
          }
        ].forEach(({ field, value, testRailId, tags }) => {


          it(`C${testRailId}: "${field}" fax number property ${tags}`, async function () {

            this.test.testRailIds = [testRailId];

            // GIVEN

            const correlationId = faker.string.uuid();

            // WHEN

            let actualValue = value;
            if (value === 'tenant') {
              actualValue = DEFAULT_TENANT_ID;
            }
            const response = await acsAPI.patchFaxnumberById({
              faxnumberId,
              payload: [{
                op: 'replace',
                path: `/${field}`,
                value: actualValue
              }],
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
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchFaxnumberResponseSchema);
            expect(response.body[field], `Response.body.${field} issue`).to.equal(actualValue);
          });
        });
      });

      it('C61424: Should remove "tenant_id" fax number property (@regression, )', async function () {
        this.test.testRailIds = ['61424'];

        // GIVEN
        const { body: { faxnumber_id: faxnumberId, did_number: faxNumber } } = await acsAPI.postFaxnumber();

        // WHEN
        const response = await acsAPI.patchFaxnumberById({
          faxnumberId,
          payload: [{
            op: 'remove',
            path: '/tenant_id'
          }]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchFaxnumberResponseSchema);
        expect(response.body, 'Response.body issue').to.not.have.property('tenant_id');

        // ensure data is saved
        // WHEN
        const getFaxnumberByDidResponse = await acsAPI.getFaxnumberByDid({ didNumber: faxNumber });
        // THEN
        expect(getFaxnumberByDidResponse.body, 'getFaxnumberByDidResponse.body issue').to.not.have.property('tenant_id');
      });
    });

    describe('Validate ERROR message', () => {
      it('C61423: Should return 400 error if provided "fax_number" already exist (@regression, )', async function () {
        this.test.testRailIds = ['61423'];

        // GIVEN
        const { body: { did_number: existingDidNumber } } = await acsAPI.postFaxnumber();
        const { body: { faxnumber_id: faxnumberId } } = await acsAPI.postFaxnumber();

        // WHEN
        const response = await acsAPI.patchFaxnumberById({
          faxnumberId,
          payload: [{
            op: 'replace',
            path: '/fax_number',
            value: existingDidNumber
          }],
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      context('Should return 400 error on attempt to remove', () => {
        let faxnumberId;

        before('create a fax number', async () => {
          const payload = dataGenerator.postFaxnumberPayload();
          delete payload.tenant_id;
          const response = await acsAPI.postFaxnumber({ payload });
          faxnumberId = response.body.faxnumber_id;
        });

        [
          'did_number',
          'country_calling_code',
          'area_code'
        ].forEach(requiredField => {
          it(`C61425: "${requiredField}" field (@regression, )`, async function () {
            this.test.testRailIds = ['61425'];

            // WHEN
            const response = await acsAPI.patchFaxnumberById({
              faxnumberId,
              payload: [{
                op: 'remove',
                path: `/${requiredField}`
              }],
              allowErrors: true
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;
            // validate response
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
