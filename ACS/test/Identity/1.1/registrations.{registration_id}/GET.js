const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const { expect, lodash: { sample }, addContext, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getRegistrationSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/registrations.{registration_id}/GET');

const identityAPI = new IdentityAPI();
let registrationId;

describe('Retrieve a single registration record', () => {
  const endpoint = 'GET /registrationmetadatas/{registration_id}';

  before('get sample federation', async () => {
    const response = await identityAPI.getSSORelyingPartyRegistrations({});    
    registrationId = sample(response.body).registration_id

    
  })

  after('delete created test data', async () => {    
  });

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => { 
      it(`C108600: when provide a valid/existing registration id (@smoke, @regression) `, async function one() {
        this.test.testRailIds = ['108600'];

        // GIVEN       
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.getSSORelyingPartyRegistrationById({
          registrationId,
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
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getRegistrationSchema);
      });
    });

    describe('Validate Error', () => {
      it('C108601: when provide not existing registration  id (@regression)', async function two() {
        this.test.testRailIds = ['108601'];

        // WHEN
        const response = await identityAPI.getSSORelyingPartyRegistrationById({
          registrationId: faker.string.uuid(),
          allowErrors: true
        });
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(404);
        expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        // eslint-disable-next-line no-unused-expressions
        expect(response.response.body, `"${endpoint}" response body issue`).to.be.empty;
      });
    });
  });
});
