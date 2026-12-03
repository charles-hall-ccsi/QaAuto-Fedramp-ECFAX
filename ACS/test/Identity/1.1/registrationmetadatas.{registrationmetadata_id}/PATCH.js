const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const dataGenerator = require('../../../../helpers/apis/Identity/1.1/datasource/payloadGenerator');
const patchRegistrationMetadataResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/registrationmetadatas.{registrationmetadata_id}/PATCH');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();

describe('Update a single registration metadata record', () => {
  const endpoint = 'PATCH /registrationmetadatas/{registrationmetadata_id}';

  after('delete created test data', async () => {
    await identityDbCrudAPI.deleteRegistrationmetadatas(identityAPI.created_registrationmetadata_ids);
    await identityDbCrudAPI.deleteRegistrations(identityAPI.created_registration_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => {
      it(`C63279: when update existing registration metadata record (,@p4_priority )`, async function one() {
        this.test.testRailIds = ['63279'];

        // GIVEN
        const { body: { registrationmetadata: [registrationmetadata] } } = await identityAPI.postSSORelyingPartyRegistration();
        const newPriority = 100;
        const newMetadata = await dataGenerator.buildSSORelyingPartyRegistrationMetadataXML();
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.patchRegistrationmetadata({
          registrationmetadataId: registrationmetadata.registrationmetadata_id,
          payload: [
            { op: 'replace', path: '/priority', value: newPriority },
            { op: 'replace', path: '/metadata', value: newMetadata }
          ],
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
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(patchRegistrationMetadataResponseSchema);
        expect(response.body, `"${endpoint}" response body issue`).to.include({
          priority: newPriority,
          metadata: newMetadata,
        });
      });
    });

    describe('Validate Error', () => {
      it('C63280: when provide not existing registration metadata id (@p4_priority, )', async function two() {
        this.test.testRailIds = ['63280'];

        // WHEN
        const response = await identityAPI.patchRegistrationmetadata({
          registrationmetadataId: faker.string.uuid(),
          payload: [
            { op: 'replace', path: '/priority', value: 100 },
            { op: 'replace', path: '/metadata', value: await dataGenerator.buildSSORelyingPartyRegistrationMetadataXML() }
          ],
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
