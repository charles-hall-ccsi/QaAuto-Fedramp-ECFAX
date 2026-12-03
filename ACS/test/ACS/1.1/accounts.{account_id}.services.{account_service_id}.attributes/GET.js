const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getAccountAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.attributes/GET');

const acsAPI = new AcsAPI();
let accountId

describe('GET Account service attribute', () => {
  const endpoint = 'GET /tenants/{account_id}/services/{account_service_id}/attributes';

  before('set latest data from config file', async () => {
    accountId = config.get('account_details.account_id');
  });

  after('delete created test data', async () => {

  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C103656: When pass valid account_service_id for account (@regression, @smoke)', async function () {
        this.test.testRailIds = ['103656'];

        // GIVEN       
        const correlationId = faker.string.uuid();

        const { body: asResponse } = await acsAPI.getAccountServcies({
          accountId
        });

        const accountServiceId = asResponse[0].account_service_id;
        // WHEN
        const response = await acsAPI.getAccountServiceAttribute({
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountAttributesResponseSchema);
      });
    });

    describe('Validate ERROR message', () => {
      it('C103658: When pass not existing account_service_id with valid account id (@regression)', async function () {
        this.test.testRailIds = ['103658'];

        // GIVEN
        // ... invalid account id
        const correlationId = faker.string.uuid();

        // WHEN        
        const response = await acsAPI.getAccountServiceAttribute({
          accountId,
          accountServiceId: '11111111-1111-1111-1111-111111111111',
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
      });
    });
  });
});
