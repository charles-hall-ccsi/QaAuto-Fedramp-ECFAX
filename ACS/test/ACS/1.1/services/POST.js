const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const dataGenerator = require('../../../../helpers/apis/ACS/1.1/datasource/payloadGenerator');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const postServiceResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/services/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let attributeBundleId ; 

describe.skip('Create new services', () => {
  const endpoint = 'POST /services';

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
      it('C67715: When create new service with valid request body. (@regression, @smoke)', async function () {
        this.test.testRailIds = ['67715'];

        // GIVEN        
        const payload = dataGenerator.postServicePayload(
          {attributeBundleId}
        );
        const correlationId = faker.string.uuid();

        // WHEN        
        const serviceTypeResponse = await acsDbCrudAPI.getServiceType({});        
        // eslint-disable-next-line no-underscore-dangle
        const serviceTypeId = serviceTypeResponse.body._embedded.db_service_types[faker.number.int({min: 0, max: 1})].service_type_id;
        payload.service_type_id = serviceTypeId;
        payload.brand_code = "ECFax";        
        const response = await acsAPI.postService({
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postServiceResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset(payload);
      });
      it('C73668: When create new service with required parameters only. (@regression, @smoke)', async function () {
        this.test.testRailIds = ['73668'];

        // GIVEN        
        const payload = dataGenerator.postServicePayload();
        const correlationId = faker.string.uuid();

        // WHEN        
        const serviceTypeResponse = await acsDbCrudAPI.getServiceType({});        
        // eslint-disable-next-line no-underscore-dangle
        const serviceTypeId = serviceTypeResponse.body._embedded.db_service_types[faker.number.int({min: 0, max: 1})].service_type_id;
        payload.service_type_id = serviceTypeId;
        payload.brand_code = "ECFax"; 
        delete payload.attribute_bundles;
        const response = await acsAPI.postService({
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postServiceResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset(payload);
      });

      [
        `${faker.string.alphanumeric()}`,
        `${faker.string.alphanumeric(40)}`,
        `${faker.string.alphanumeric(10)}`,
        `${faker.string.alphanumeric(4)} ${faker.string.alphanumeric(5)}`,
        `!"#$%&'()*+,-./: ${faker.string.alphanumeric(4)} ;<=>?@[]^\`{|}~`
      ].forEach(name => {
        it('C73667: When create new service with different allow case for service name. (@regression)', async function () {
          this.test.testRailIds = ['73667'];

          // GIVEN          
          const payload = dataGenerator.postServicePayload({
            serviceName: name
          });
          const correlationId = faker.string.uuid();

          // WHEN          
          const serviceTypeResponse = await acsDbCrudAPI.getServiceType({});        
          // eslint-disable-next-line no-underscore-dangle
          const serviceTypeId = serviceTypeResponse.body._embedded.db_service_types[faker.number.int({min: 0, max: 1})].service_type_id;
          payload.service_type_id = serviceTypeId;
          payload.brand_code = "ECFax"; 
          delete payload.attribute_bundles;
          const response = await acsAPI.postService({
            payload,
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(201);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postServiceResponseSchema);
          expect(response.body, 'Response.body issue').to.containSubset(payload);
        });
      });
      
      [
        `${faker.string.alphanumeric(250)}`,
        `${faker.string.alphanumeric(20)} !"#$%&'()*+,-./:;<=>?@[]^\`{|}~`
      ].forEach(sdescription => {
        it('C73669: When create new service with different allow case for description. (@regression, @p3_priority)', async function () {
          this.test.testRailIds = ['73669'];

          // GIVEN          
          const payload = dataGenerator.postServicePayload({
            description: sdescription
          });
          const correlationId = faker.string.uuid();

          // WHEN          
          const serviceTypeResponse = await acsDbCrudAPI.getServiceType({});        
          // eslint-disable-next-line no-underscore-dangle
          const serviceTypeId = serviceTypeResponse.body._embedded.db_service_types[faker.number.int({min: 0, max: 1})].service_type_id;
          payload.service_type_id = serviceTypeId;
          payload.brand_code = "ECFax"; 
          delete payload.attribute_bundles;
          const response = await acsAPI.postService({
            payload,
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(201);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postServiceResponseSchema);
          expect(response.body, 'Response.body issue').to.containSubset(payload);
        });
      });
      

    });

    describe('Validate ERROR message', () => {
      it('C73670: When create duplicate service name. (@regression, @smoke)', async function () {
        this.test.testRailIds = ['73670'];

        // GIVEN
        const serviceName = faker.string.alphanumeric(10);        
        const payload = dataGenerator.postServicePayload({
          serviceName
        });
        const correlationId = faker.string.uuid();

        // WHEN        
        const serviceTypeResponse = await acsDbCrudAPI.getServiceType({});        
        // eslint-disable-next-line no-underscore-dangle
        const serviceTypeId = serviceTypeResponse.body._embedded.db_service_types[faker.number.int({min: 0, max: 1})].service_type_id;
        payload.service_type_id = serviceTypeId;
        payload.brand_code = "ECFax";
        delete payload.attribute_bundles
        await acsAPI.postService({
          payload,          
          allowErrors: true
        });
        const response = await acsAPI.postService({
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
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
      it('C73671: When create new service without one of the required parameters. (@regression)', async function () {
        this.test.testRailIds = ['73671'];

        // GIVEN
        const serviceName = faker.string.alphanumeric(10);        
        const payload = dataGenerator.postServicePayload({
          serviceName
        });
        const correlationId = faker.string.uuid();

        // WHEN        
        payload.brand_code = "ECFax"
        delete payload.service_type_id;
        delete payload.attribute_bundles;
        const response = await acsAPI.postService({
          payload,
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
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      [
        ``,
        `${faker.string.alphanumeric(41)}`
      ].forEach(name => {
        it('C73672: When create new service with different not allow case for service name. (@regression, @p3_priority)', async function () {
          this.test.testRailIds = ['73672'];

          // GIVEN          
          const payload = dataGenerator.postServicePayload({
            serviceName: name
          });
          const correlationId = faker.string.uuid();

          // WHEN
          const serviceTypeResponse = await acsDbCrudAPI.getServiceType({});        
          // eslint-disable-next-line no-underscore-dangle
          const serviceTypeId = serviceTypeResponse.body._embedded.db_service_types[faker.number.int({min: 0, max: 1})].service_type_id;
          payload.service_type_id = serviceTypeId;
          payload.brand_code = "ECFax";
          delete payload.attribute_bundles
          const response = await acsAPI.postService({
            payload,
            additionalHeaders: { 'X-Correlation-Id': correlationId },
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
      xit('C73674: When create new service with invalid value for different parameters. (service_type_id)(@p3_priority)', async function () {
        this.test.testRailIds = ['73674'];

        // GIVEN
        const brandPayload = dataGenerator.postBrandPayload({
          status: 'ACTIVE',
          description: faker.word.words(5)
        });
        const payload = dataGenerator.postServicePayload();
        const correlationId = faker.string.uuid();

        // WHEN
        const brandResponse = await acsAPI.postBrand({
          brandPayload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        payload.service_type_id = `11111111-1111-1111-1111-111111111111**`;
        payload.brand_code = brandResponse.body.brand_code;
        const response = await acsAPI.postService({
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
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
      it('C73674: When create new service with invalid value for different parameters. (product_sku)(@p3_priority)', async function () {
        this.test.testRailIds = ['73674'];

        // GIVEN
        const brandPayload = dataGenerator.postBrandPayload({
          status: 'ACTIVE',
          description: faker.word.words(5)
        });
        const payload = dataGenerator.postServicePayload();
        const correlationId = faker.string.uuid();

        // WHEN
        const brandResponse = await acsAPI.postBrand({
          brandPayload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        const serviceTypeResponse = await acsAPI.getServiceType({
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });
        const serviceTypeId = serviceTypeResponse.body[faker.number.int({min: 0, max: 1})].service_type_id;
        payload.service_type_id = serviceTypeId;
        payload.brand_code = brandResponse.body.brand_code;
        payload.product_sku = `${faker.string.alphanumeric(6)}`;
        const response = await acsAPI.postService({
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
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
      it('C73674: When create new service with invalid value for different parameters. (brand_code)(@p3_priority)', async function () {
        this.test.testRailIds = ['73674'];

        // GIVEN
        const payload = dataGenerator.postServicePayload();
        const correlationId = faker.string.uuid();

        // WHEN
        const serviceTypeResponse = await acsAPI.getServiceType({
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });
        const serviceTypeId = serviceTypeResponse.body[faker.number.int({min: 0, max: 1})].service_type_id;
        payload.service_type_id = serviceTypeId;
        const response = await acsAPI.postService({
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
      it('C73674: When create new service with invalid value for different parameters. (attributebundle_id)(@p3_priority)', async function () {
        this.test.testRailIds = ['73674'];

        // GIVEN
        const brandPayload = dataGenerator.postBrandPayload({
          status: 'ACTIVE',
          description: faker.word.words(5)
        });
        const payload = dataGenerator.postServicePayload();
        const correlationId = faker.string.uuid();

        // WHEN
        const brandResponse = await acsAPI.postBrand({
          brandPayload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        const serviceTypeResponse = await acsAPI.getServiceType({
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });
        const serviceTypeId = serviceTypeResponse.body[faker.number.int({min: 0, max: 1})].service_type_id;
        payload.service_type_id = serviceTypeId;
        payload.brand_code = brandResponse.body.brand_code;
        payload.attribute_bundles[0].attributebundle_id = `11111111-1111-1111-1111-111111111111`; 
        const response = await acsAPI.postService({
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
      it('C73674: When create new service with invalid value for different parameters. (external_ids)(@p3_priority)', async function () {
        this.test.testRailIds = ['73674'];

        // GIVEN
        const brandPayload = dataGenerator.postBrandPayload({
          status: 'ACTIVE',
          description: faker.word.words(5)
        });
        const payload = dataGenerator.postServicePayload();
        const correlationId = faker.string.uuid();

        // WHEN
        const brandResponse = await acsAPI.postBrand({
          brandPayload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        const serviceTypeResponse = await acsAPI.getServiceType({
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });
        const serviceTypeId = serviceTypeResponse.body[faker.number.int({min: 0, max: 1})].service_type_id;
        payload.service_type_id = serviceTypeId;
        payload.brand_code = brandResponse.body.brand_code;
        payload.external_ids = [{
          system_name: '',
          attribute_name: 'AAAAAA',
          attribute_value: 'AAAAAA',
        }];
        const response = await acsAPI.postService({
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
      it('C73971: When create service with not existing brand code. (@p2_priority)', async function () {
        this.test.testRailIds = ['73971'];

        // GIVEN
        const payload = dataGenerator.postServicePayload({
          brandCode: `${faker.string.alphanumeric(10)}`
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const serviceTypeResponse = await acsAPI.getServiceType({
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });
        const serviceTypeId = serviceTypeResponse.body[faker.number.int({min: 0, max: 1})].service_type_id;
        payload.service_type_id = serviceTypeId;
        const response = await acsAPI.postService({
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
      it('C74014: When create service with inactive brand code. (@p2_priority)', async function () {
        this.test.testRailIds = ['74014'];

        // GIVEN
        const brandPayload = dataGenerator.postBrandPayload({
          status: 'INACTIVE',
          description: faker.word.words(5)
        });
        const payload = dataGenerator.postServicePayload();
        const correlationId = faker.string.uuid();

        // WHEN
        const brandResponse = await acsAPI.postBrand({
          brandPayload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        const serviceTypeResponse = await acsAPI.getServiceType({
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });
        const serviceTypeId = serviceTypeResponse.body[faker.number.int({min: 0, max: 1})].service_type_id;
        payload.service_type_id = serviceTypeId;
        payload.brand_code = brandResponse.body.brand_code;
        const response = await acsAPI.postService({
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
  });
});
