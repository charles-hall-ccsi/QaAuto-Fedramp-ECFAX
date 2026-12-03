const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const postKeyReactivateResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/keys.{key_id}.reactivate/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');
const { createPrincipalWithRetry, generateKeyWithRetry, withSetupRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();

describe('Reactivate a deactivated key', () => {
  const endpoint = 'GET /keys/{key_id}/reactivate';

  after('delete created test data', async () => {
    await identityDbCrudAPI.deleteKeyStores(identityAPI.created_key_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => {
      it(`C61619: when provide valid/existing "key_id" in the request path (@smoke, @regression)`, async function one() {
        this.test.testRailIds = ['61619'];

        // GIVEN
        // create a principal and a key for it (preconditions; the system under test is
        // key reactivation). Retry-resilient against transient 4xx under load.
        const principal = await createPrincipalWithRetry(identityAPI);
        const key = await generateKeyWithRetry(identityAPI, {
          principalId: principal.principal_id
        });
        // deactivate the key
        const { body: deactivatedKey } = await withSetupRetry('postKeyDeactivate', () =>
          identityAPI.postKeyDeactivate({ keyId: key.key_id, allowErrors: true }));
        this.test.capturedDataObjects = [{
          name: 'Key before reactivation',
          value: deactivatedKey
        }];
        const correlationId = faker.string.uuid();

        // WHEN
        // make a "postKeyReactivate" request
        const response = await identityAPI.postKeyReactivate({
          keyId: key.key_id,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response`,
          value: response
        });

        // AND
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeyReactivateResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          key_id: deactivatedKey.key_id,
          key_name: deactivatedKey.key_name,
          algorithm: deactivatedKey.algorithm,
          key_type: deactivatedKey.key_type,
          issuer: deactivatedKey.issuer,
          principal_id: deactivatedKey.principal_id
        });
        expect(response.body, 'Response.body issue').to.have.property('end_date');
        expect(response.body.end_date, '"end_date" issue: should immediately set "end_date" to null').to.equal(null);
      });
    });

    describe('Validate Error', () => {
      it(`C61620: when a key is currently active (@regression, )`, async function two() {
        this.test.testRailIds = ['61620'];

        // GIVEN
        // create a principal and a key for it (preconditions; the system under test is the
        // reactivate call below, which is expected to return 404). Retry-resilient.
        const principal = await createPrincipalWithRetry(identityAPI);
        const key = await generateKeyWithRetry(identityAPI, {
          principalId: principal.principal_id
        });
        this.test.capturedDataObjects = [{
          name: 'Created key',
          value: key
        }];

        // WHEN
        // make a "postKeyReactivate" request
        const response = await identityAPI.postKeyReactivate({
          keyId: key.key_id,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response`,
          value: response
        });

        // AND
        // validate response
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(404);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        // eslint-disable-next-line no-unused-expressions
        expect(response.response.body, 'Response.body issue').to.be.empty;
      });

      it(`C61621: when provide not existing key_id (random uuid) (@regression, )`, async function three() {
        this.test.testRailIds = ['61621'];

        // GIVEN
        const keyId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await identityAPI.postKeyReactivate({
          keyId,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // AND
        // validate response
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(404);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        // eslint-disable-next-line no-unused-expressions
        expect(response.response.body, 'Response.body issue').to.be.empty;
      });

      it(`C61622: when provide invalid key_id (non-uuid string) (@regression, )`, async function four() {
        this.test.testRailIds = ['61622'];

        // GIVEN
        const keyId = faker.string.alphanumeric(10);

        // WHEN
        const response = await identityAPI.postKeyReactivate({
          keyId,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // AND
        // validate response
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
