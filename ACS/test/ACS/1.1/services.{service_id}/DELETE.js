const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const dataGenerator = require('../../../../helpers/apis/ACS/1.1/datasource/payloadGenerator');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
const brandCode = 'ECFax';
let attributeBundleId ; 

describe.skip('Delete services', () => {
  const endpoint = 'DELETE /services/{service_id}';

  before('fetch attribute bundles of type subscription', async () => {    
    // eslint-disable-next-line camelcase
    const { body:{ _embedded: { db_attribute_bundles  } } } = await acsDbCrudAPI.getAttributeBundle({});
    const attributeBundle = db_attribute_bundles.filter(type => type.entity_type === 'Subscription')
    attributeBundleId = attributeBundle[0].attribute_bundle_id;    
  });

  after('delete created test data', async () => {    
    // await acsDbCrudAPI.deleteServicesAndRelatedData(acsAPI.created_service_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C73942: When pass valid Service ID (@regression, @smoke)', async function () {
        this.test.testRailIds = ['73942'];

        // GIVEN
        // create correlationID
        const correlationId = faker.string.uuid();
        const payload = dataGenerator.postServicePayload(
          {attributeBundleId}
        );
        
        // get servicetypeID
        const serviceTypeResponse = await acsDbCrudAPI.getServiceType({});        
        // eslint-disable-next-line no-underscore-dangle
        const serviceTypeId = serviceTypeResponse.body._embedded.db_service_types[faker.number.int({min: 0, max: 1})].service_type_id;
               
        // create Service
        payload.service_type_id = serviceTypeId;
        payload.brand_code = brandCode;        
        const serviceResponse = await acsAPI.postService({
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // Get newly created service ID
        const serviceId = serviceResponse.body.service_id;

        // WHEN
        const response = await acsAPI.deleteService({
          serviceId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        })

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(204);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);

        // WHEN
        const retrieveServiceResponse = await acsAPI.getSingleServiceRecord({
          serviceId,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });
        // THEN
        expect(retrieveServiceResponse, 'Response is not an Error').to.be.an('error');
        expect(retrieveServiceResponse.status, 'Response status code is incorrect').to.equal(404);
        expect(retrieveServiceResponse.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(retrieveServiceResponse.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      });
    });

    describe('Validate ERROR message', () => {
      it('C73943: When trying to delete an invalid Service ID (@regression, @smoke)', async function () {
        this.test.testRailIds = ['73943'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.deleteService({
          serviceId: '11111111-1111-1111-1111-111111111111',
          additionalHeaders: { 'X-Correlation-Id': correlationId },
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
      });
      xit('C80402: When trying to delete service with associated with ServiceCatalogs (@p2_priority)', async function () {
        this.test.testRailIds = ['80402'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const payload = dataGenerator.postServicePayload();
        const brandResponse = await acsAPI.postBrand({
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        payload.brand_code = brandResponse.body.brand_code;
        const serviceTypeResponse = await acsAPI.getServiceType({
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });
        const serviceTypeId = serviceTypeResponse.body[faker.number.int({min: 0, max: 1})].service_type_id;
        payload.service_type_id = serviceTypeId;
        const serviceResponse = await acsAPI.postService({
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        await acsAPI.postTenant({
          services: [
            {
              "service_id": serviceResponse.body.service_id,
              "max_subscriptions": 1
            },
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });

        // WHEN
        const response = await acsAPI.deleteService({
          serviceId: serviceResponse.body.service_id,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        })

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
      });
    });
  });
});
