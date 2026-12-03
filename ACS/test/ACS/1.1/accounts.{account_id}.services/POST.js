const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getAccountServicesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.services/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let outboundServiceId


describe(`Create Account Services`, () => {
  const endpoint = 'POST /accounts/{account_id}/services';

  before('set latest data from config file', async () => {
    outboundServiceId = config.get('account_details.outbound_service_id');
  });

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it(`C101421: Should retrieve the list of an account's services (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['101421'];

        // GIVEN       
        const correlationId = faker.string.uuid();
        const { body: { account_id: newAccountId } } = await acsAPI.postAccount({});


        // WHEN
        const response = await acsAPI.postAccountServcies({
          payload: {
            service_id: outboundServiceId,
            attributes: {
              nickname: 'From Account',
              tsid: 'accountserviceTSID'
            }

          },
          accountId: newAccountId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });


        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountServicesResponseSchema);
      });
    });

    describe('Validate ERROR message', () => {
      it('C101422: when pass existing serviceId to create new account service (@regression, )', async function () {
        this.test.testRailIds = ['101422'];

        // GIVEN       
        const correlationId = faker.string.uuid();
        const { body: { account_id: newAccountId } } = await acsAPI.postAccount({});

        await acsAPI.postAccountServcies({
          payload: {
            service_id: outboundServiceId,
            attributes: {
              nickname: 'From Account',
              tsid: 'accountserviceTSID'
            }

          },
          accountId: newAccountId
        });

        // WHEN
        const response = await acsAPI.postAccountServcies({
          payload: {
            service_id: outboundServiceId,
            attributes: {
              nickname: 'From Account',
              tsid: 'accountserviceTSID'
            }
          },
          accountId: newAccountId,
          allowErrors: true,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      });

      it('C101423: when pass non existing service id (@regression, )', async function () {
        this.test.testRailIds = ['101423'];

        // GIVEN
        const serviceId = '11111111-1111-1111-1111-111111111111';
        const correlationId = faker.string.uuid();


        // WHEN
        const response = await acsAPI.postAccountServcies({
          payload: {
            service_id: serviceId
          },
          accountId: config.get('account_details.account_id'),
          allowErrors: true,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });


        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      });
    });
  });
});
