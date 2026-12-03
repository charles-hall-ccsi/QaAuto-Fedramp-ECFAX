const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { expect, addContext, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();


describe('Delete a single registration record', () => {
  const endpoint = 'DELETE /registrationmetadatas/{registration_id}';

  after('delete created test data', async () => {    
    await identityDbCrudAPI.deleteRegistrationmetadatas(identityAPI.created_registrationmetadata_ids);
    await identityDbCrudAPI.deleteRegistrations(identityAPI.created_registration_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => { 
      it(`C108602: when provide a valid/existing registration id (@smoke, @regression,) `, async function one() {
        this.test.testRailIds = ['108602'];

        // GIVEN
        const { body: { registration_id: registrationId } } = await identityAPI.postSSORelyingPartyRegistration();
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.deleteSSORelyingPartyRegistration({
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
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(204);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not equal to one sent in the request`).to.equal(correlationId);
        // eslint-disable-next-line no-unused-expressions
        expect(response.body, `"${endpoint}" response body issue`).to.be.empty;
      });
    });

    describe('Validate Error', () => {
      it('C108603: when provide not existing registration  id (@regression)', async function two() {
        this.test.testRailIds = ['108603'];

        // WHEN
        const response = await identityAPI.deleteSSORelyingPartyRegistration({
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
