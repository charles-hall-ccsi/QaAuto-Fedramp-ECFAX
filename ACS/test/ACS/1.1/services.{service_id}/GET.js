const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getServiceResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/services.{service_id}/GET');

const acsAPI = new AcsAPI();



describe('Get Service', () => {
  const endpoint = 'GET /services/{service_id}';

  before('fetch attribute bundles of type subscription', async () => {    
    // eslint-disable-next-line camelcase
    
  });

  after('delete created test data', async () => {    
    // await acsDbCrudAPI.deleteServicesAndRelatedData(acsAPI.created_service_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C67726: when provide valid "service_id" (@smoke, @regression)', async function () {
        this.test.testRailIds = ['67726'];

        const correlationId = faker.string.uuid();
        // Get newly created service ID
        const serviceId = config.get("account_details.outbound_service_id");

        // WHEN
        const response = await acsAPI.getSingleServiceRecord({
          serviceId,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(
          getServiceResponseSchema
        );
      });
    });

    describe('Validate ERROR message', () => {
      it('C73805: When pass not existing service_id (@regression)', async function () {
        this.test.testRailIds = ['73805'];
        // create correlationID
        const correlationId = faker.string.uuid();

        // GIVEN
        const invalidServiceCode = faker.string.uuid();
        console.log('*****', invalidServiceCode, '*****');

        // WHEN
        const response = await acsAPI.getSingleServiceRecord({
          serviceId: invalidServiceCode,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true,
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(404);
        expect(
          response.response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.response.headers['x-correlation-id'],
          `Response header 'x-correlation-id' is not a uuid`
        ).to.be.a.uuid();
      });
    });
  });
});
