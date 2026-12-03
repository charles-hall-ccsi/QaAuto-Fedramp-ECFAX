const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const postRegistrationResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/registrations/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();

describe('Create a new SSO  registration  record', () => {
  const endpoint = 'POST /registrations';

  after('delete created test data', async () => {
    await identityDbCrudAPI.deleteRegistrationmetadatas(identityAPI.created_registrationmetadata_ids);
    await identityDbCrudAPI.deleteRegistrations(identityAPI.created_registration_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => {
      it(`C108544: on creating new relying party registration metadata record (@smoke, @regression) `, async function one() {
        this.test.testRailIds = ['108544'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.postSSORelyingPartyRegistration({          
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(201);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(postRegistrationResponseSchema);
      });
    });

    describe('Validate Error', () => {
      it('C108597: on passing invalid registration metadata (@regression, )', async function two() {
        this.test.testRailIds = ['108597'];

        // WHEN
        const response = await identityAPI.postSSORelyingPartyRegistration({         
            registrationmetadata: [{
            priority:1,
            metadata: `<?xml version=1.0 >`
          }],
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
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(400);
        expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(genericErrorResponseSchema);
      });      
    });
  });
});
