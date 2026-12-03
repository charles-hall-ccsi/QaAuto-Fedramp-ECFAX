const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
// const dataGenerator = require('../../../../helpers/apis/ACS/1.1/datasource/payloadGenerator');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getServicesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/services/GET');

const acsAPI = new AcsAPI();

describe('Get Services List', () => {
  const endpoint = 'GET /services';

  after('delete created test data', async () => {
     
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C74317: Get all services records without passing any query params (@regression, @smoke)', async function () {
        this.test.testRailIds = ['74317'];

        // GIVEN
        const correlationId = faker.string.uuid();        

        // WHEN
        const response = await acsAPI.getAllServices({
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.an('array').to.have.lengthOf.at.least(1);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getServicesResponseSchema);
      });

      it('C74318: Restrict the results to those matching the supplied brand_code (@regression, @smoke, )', async function () {
        this.test.testRailIds = ['74318'];

        // GIVEN
        const correlationId = faker.string.uuid(); 
        const listResponse = await acsAPI.getAllServices({
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });    
        const list = listResponse.body.filter((service) => service.brand_code !== undefined);
        if (!list.length) { this.skip('No services with brand_code found'); return; }
        const randomChoice = faker.number.int({ min: 0, max: list.length - 1 });
        const brandCode = list[randomChoice].brand_code;   

        // WHEN
        const response = await acsAPI.getAllServicesByParams({
          params: {
            brand_code: brandCode
          },
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.an('array').to.have.lengthOf.at.least(1);
        expect(response.body).to.satisfy((objs) => objs.every((obj) => obj.brand_code === brandCode), 'One or more items in the list has a diffrent result');
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getServicesResponseSchema);
      });

      it('C74319: Restrict the results to those matching the supplied service_type (@regression, @smoke)', async function () {
        this.test.testRailIds = ['74319'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const serviceType = 'FAX_INBOUND';   

        // WHEN
        const response = await acsAPI.getAllServicesByParams({
          params: {
            service_type: serviceType
          },
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        const serviceTypeId = response.body[0].service_type_id;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.an('array').to.have.lengthOf.at.least(1);
        expect(response.body).to.satisfy((objs) => objs.some((obj) => obj.service_type_id === serviceTypeId), 'One or more items in the list has a diffrent result');
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getServicesResponseSchema);
      });

      it('C74320: Restrict the results to those matching the supplied brand_code and service_type (@regression, @smoke)', async function () {
        this.test.testRailIds = ['74320'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const serviceType = 'FAX_INBOUND';   
        const listResponse = await acsAPI.getAllServicesByParams({
          params: {
            service_type: serviceType
          },
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });    
        // const serviceTypeId = listResponse.body[0].service_type_id;
        const list = listResponse.body.filter((service) => service.brand_code !== undefined);
        const randomChoice = faker.number.int({ min: 0, max: list.length -1 });  
        const brandCode = list[randomChoice].brand_code;   

        // WHEN
        const response = await acsAPI.getAllServicesByParams({
          params: {
            service_type: serviceType,
            brand_code: brandCode
          },
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.an('array').to.have.lengthOf.at.least(1);
        // expect(response.body).to.satisfy((objs) => objs.some((obj) => obj.service_type_id === serviceTypeId), 'One or more items in the list has a diffrent result for service_type');
        expect(response.body).to.satisfy((objs) => objs.some((obj) => obj.brand_code === brandCode), 'One or more items in the list has a diffrent result for brand_code');
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getServicesResponseSchema);
      });

      it('C74322:  Should show empty array while result not matching (@regression, @smoke)', async function () {
        this.test.testRailIds = ['74322'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAllServicesByParams({
          params: {
            brand_code: faker.string.alphanumeric(12)
          },
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.an('array').to.have.lengthOf(0);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getServicesResponseSchema);
      });

      [
        {
          pageNum: 1,
          size: 2,
          tc: 'with page = 1 and size = 2'
        },
        {
          pageNum: 1,
          size: 10,
          tc: 'with page = 1 and size = 10'
        },
        {
          pageNum: 2,
          size: 4,
          tc: 'with page = 2 and size = 4'
        }
      ].forEach(({ pageNum, size, tc }) => {
        it(`C74323: Validate paging should work ${tc} (@regression)`, async function () {
          this.test.testRailIds = ['74323'];
  
          // GIVEN
          const correlationId = faker.string.uuid();
  
          // WHEN
          const response = await acsAPI.getAllServicesByParams({
            params: {
              pageNum, size
            },
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });
  
          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;
  
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getServicesResponseSchema);
        });
      });

      [
        {
          sort: 'brand_code,asc',
          tc: 'with sort = brand_code,asc'
        },
        {
          sort: 'service_name,asc',
          tc: 'with sort = service_name,asc'
        },
        {
          sort: 'service_type,desc',
          tc: 'with sort = service_type,desc'
        },
        {
          sort: 'product_sku,desc',
          tc: 'with sort = product_sku,desc'
        }
      ].forEach(({ sort, tc }) => {
        it(`C74324:  It should sort list records based on condition  ${tc} (@regression)`, async function () {
          this.test.testRailIds = ['74324'];
  
          // GIVEN
          const correlationId = faker.string.uuid();
  
          // WHEN
          const response = await acsAPI.getAllServicesByParams({
            params: {
              sort
            },
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });
  
          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;
  
          const result = response.body.map((service) => service[sort.split(',')[0]]);
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body).to.be.sorted(result, `List is not sorted by ${sort}`);
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getServicesResponseSchema);
        });
      });
    });
  });
});
