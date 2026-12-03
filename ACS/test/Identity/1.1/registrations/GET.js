const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getRegistrationData = require('../../../../helpers/apis/Identity/1.1/validation_schema/registrations/GET');

const identityAPI = new IdentityAPI();
let tenantId

describe('Retrieve list of Registration record', () => {
  const endpoint = 'GET /registrations';

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  })

  after('delete created test data', async () => {

  });

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => {

      it(`C108539: Retrive all registration record list (@smoke, @regression)`, async function one() {
        this.test.testRailIds = ['108539'];

        // GIVEN       
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.getSSORelyingPartyRegistrations({
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getRegistrationData);
      });

      it(`C108541: Retrive all registration record list belongs to passed tenant_id (@smoke, @regression)`, async function one() {
        this.test.testRailIds = ['108541'];

        // GIVEN       
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.getSSORelyingPartyRegistrations({
          tenantId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getRegistrationData);
        response.body.forEach(registration => {
          expect(registration.tenant_id).to.equal(tenantId)
        })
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
        it(`C108542: Validate paging should work ${tc} (@regression)`, async function () {

          this.test.testRailIds = ['108542'];

          // GIVEN       
          const correlationId = faker.string.uuid();

          // WHEN
          const response = await identityAPI.getSSORelyingPartyRegistrations({
            pageNum,
            size,
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.capturedDataObjects = [{
            name: `"${endpoint}" response`,
            value: response
          }];

          // THEN
          expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
          expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getRegistrationData);
        })
      });

      [
        {
          sort: 'name,asc',
          tc: 'with sort = name,asc'
        },
        {
          sort: 'externalSystem,asc',
          tc: 'with sort = externalSystem,asc'
        }
      ].forEach(({ sort, tc }) => {
        it(`C108543: Validate sorting should work ${tc} (@regression)`, async function () {

          this.test.testRailIds = ['108543'];

          // GIVEN       
          const correlationId = faker.string.uuid();

          // WHEN
          const response = await identityAPI.getSSORelyingPartyRegistrations({
            sort,
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.capturedDataObjects = [{
            name: `"${endpoint}" response`,
            value: response
          }];

          // THEN
          const result = response.body.map((service) => service[sort.split(',')[0]]);
          expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
          expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getRegistrationData);
          expect(response.body).to.be.sorted(result, `List is not sorted by ${sort}`);
        })
      });
    });
  });
});
