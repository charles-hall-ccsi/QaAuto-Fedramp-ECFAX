const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getServiceAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/services.{service_id}.attributes/GET');

const acsAPI = new AcsAPI();

// const inboundServiceId = config.get('account_details.inbound_service_id');

const SUBSCRIPTION_COMMON_ATTRIBUTES = [
  { name: 'brand', type: 'STRING' },
  { name: 'email_notifications_enabled', type: 'BOOLEAN', is_mutable: true },
  { name: 'external_email_addresses', type: 'STRINGLIST', is_mutable: true },
  { name: 'webhook_notifications_enabled', type: 'BOOLEAN', is_mutable: true },
  { name: 'webhook_data', type: 'JSON', is_mutable: true }
];

describe(`List a services generic attributes`, () => {
  const endpoint = 'GET /services/{service_id}/attributes'; 

  after('delete created test data', async () => {
    
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C108289: Should retrieve the list service generic attributes (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['108289'];

        // GIVEN
        
        // WHEN
        const responseService = await acsAPI.getAllServices({});
        const serviceId = responseService.body[0].service_id;
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getServiceAttributes({
          serviceId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed schema validation').to.be.jsonSchema(getServiceAttributesResponseSchema);
        expect(response.body, 'Response.body issue with subscription common attributes').to.containSubset(SUBSCRIPTION_COMMON_ATTRIBUTES);
      });      
    });

    describe('Validate ERROR message', () => {
      it('C108290: Should return 404 ERROR if service_id does not exist (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['108290'];

        // GIVEN
        const serviceId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.getServiceAttributes({
          serviceId,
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
