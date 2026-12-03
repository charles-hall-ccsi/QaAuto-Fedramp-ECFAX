const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getAccountServicesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.services/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let accountId

describe(`Retrieve the list Account Services`, () => {
  const endpoint = 'GET /accounts/{account_id}/services';

  before('set latest data from config file', async () => {
    accountId = config.get('account_details.account_id');
  });

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it(`C101201: Should retrieve the list of an account's services (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['101201'];

        // GIVEN       
        const correlationId = faker.string.uuid();

        // WHEN        
        const response = await acsAPI.getAccountServcies({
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountServicesResponseSchema);
      });

      it(`C101386: Should retrieve  account's service details when pass account_service_id (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['101386'];

        // GIVEN       
        const correlationId = faker.string.uuid();

        const { body: resAccountService } = await acsAPI.getAccountServcies({
          accountId
        });
        const accountServiceId = resAccountService.filter(
          item => item.account_id === accountId)[0]?.account_service_id;

        // WHEN
        const response = await acsAPI.getAccountServiceDetails({
          accountId,
          accountServiceId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });


        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountServicesResponseSchema);
      });
    });

    describe('Validate ERROR message', () => {
      it('C101385: when pass non existing account_id or different tenant account id (@regression, )', async function () {
        this.test.testRailIds = ['101385'];

        // GIVEN
        const invalidaccountId = '11111111-1111-1111-1111-111111111111';
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAccountServcies({
          accountId: invalidaccountId,
          allowErrors: true,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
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

      it('C101387: when pass non existing account service id (@regression, )', async function () {
        this.test.testRailIds = ['101387'];

        // GIVEN
        const accountServiceId = '11111111-1111-1111-1111-111111111111';
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAccountServiceDetails({
          accountId,
          accountServiceId,
          allowErrors: true,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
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
