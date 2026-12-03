const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const dataGenerator = require('../../../../helpers/apis/Identity/1.1/datasource/payloadGenerator');
const postRegistrationMetadataResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/registrationmetadatas/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();

describe('Create a new relying party registration metadata record', () => {
  const endpoint = 'POST /registrationmetadatas';

  after('delete created test data', async () => {
    await identityDbCrudAPI.deleteRegistrationmetadatas(identityAPI.created_registrationmetadata_ids);
    await identityDbCrudAPI.deleteRegistrations(identityAPI.created_registration_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => {
      it(`C63252: on creating new relying party registration metadata record `, async function one() {
        this.test.testRailIds = ['63252'];

        // GIVEN
        const { body: registration } = await identityAPI.postSSORelyingPartyRegistration();
        const newMetadataObj = {
          priority: registration.registrationmetadata.length ? Math.max(...registration.registrationmetadata.map(i => i.priority)) + 1 : 0,
          metadata: await dataGenerator.buildSSORelyingPartyRegistrationMetadataXML(),
        }
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.postRegistrationmetadata({
          registrationId: registration.registration_id,
          ...newMetadataObj,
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
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(postRegistrationMetadataResponseSchema);
        expect(response.body, `"${endpoint}" response body issue`).to.include({ registration_id: registration.registration_id });
        expect(response.body.registrationmetadata, `"${endpoint}" response body "registrationmetadata" issue`).to.have.lengthOf(2);
        expect(response.body.registrationmetadata, `"${endpoint}" response body "registrationmetadata" issue`).to.containSubset([newMetadataObj]);
      });
    });

    describe('Validate Error', () => {
      it('C63274: on passing not existing registration id (@p4_priority, )', async function two() {
        this.test.testRailIds = ['63274'];

        // WHEN
        const response = await identityAPI.postRegistrationmetadata({
          registrationId: faker.string.uuid(),
          priority: 1,
          metadata: await dataGenerator.buildSSORelyingPartyRegistrationMetadataXML(),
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
