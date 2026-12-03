const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { expect, faker, addContext, moment } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const postKeyDeactivateResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/keys.{key_id}.deactivate/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');
const { createPrincipalWithRetry, generateKeyWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();

describe('Deactivate a key', () => {
  const endpoint = 'GET /keys/{key_id}/deactivate';

  after('delete created test data', async () => {
    await identityDbCrudAPI.deleteKeyStores(identityAPI.created_key_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => {
      it(`C61614: when NOT provide "end_date" in the request body (@regression)`, async function one() {
        this.test.testRailIds = ['61614'];

        // GIVEN
        // create a principal and a key for it (preconditions; SUT is key deactivation).
        // Retry-resilient against transient 4xx under load.
        const principal = await createPrincipalWithRetry(identityAPI);
        const key = await generateKeyWithRetry(identityAPI, {
          principalId: principal.principal_id
        });
        this.test.capturedDataObjects = [{
          name: 'Created key',
          value: key
        }];
        const correlationId = faker.string.uuid();

        // WHEN
        // make a "postKeyDeactivate" request without endDate
        const response = await identityAPI.postKeyDeactivate({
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeyDeactivateResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          key_id: key.key_id,
          key_name: key.key_name,
          algorithm: key.algorithm,
          key_type: key.key_type,
          issuer: key.issuer,
          principal_id: key.principal_id
        });
        expect(response.body, 'Response.body issue').to.have.property('end_date');
        expect(new Date(response.body.end_date).getTime(), '"end_date" issue: should immediately deactivate the key by setting its end date to the current time').to.be.closeTo(moment().utc().toDate().getTime(), 60 * 1000);
      });

      it(`C61615: when provide "end_date" in the request body (@regression, )`, async function two() {
        this.test.testRailIds = ['61615'];

        // GIVEN
        // create a principal and a key for it (preconditions; SUT is key deactivation).
        // Retry-resilient against transient 4xx under load.
        const principal = await createPrincipalWithRetry(identityAPI);
        const key = await generateKeyWithRetry(identityAPI, {
          principalId: principal.principal_id
        });
        this.test.capturedDataObjects = [{
          name: 'Created key',
          value: key
        }];
        const endDate = moment().utc().add(2, 'day').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');

        // WHEN
        // make a "postKeyDeactivate" request with endDate
        const response = await identityAPI.postKeyDeactivate({
          keyId: key.key_id,
          endDate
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
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeyDeactivateResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          key_id: key.key_id,
          key_name: key.key_name,
          algorithm: key.algorithm,
          key_type: key.key_type,
          issuer: key.issuer,
          principal_id: key.principal_id
        });
        expect(response.body, 'Response.body issue').to.have.property('end_date');
        expect(response.body.end_date, '"end_date" issue: the value is not the same as passed in the request').to.equal(endDate);
      });
    });

    describe('Validate Error', () => {
      it(`C61616: when provided "end_date" is less than current date/time (@regression, )`, async function three() {
        this.test.testRailIds = ['61616'];

        // GIVEN
        // create a principal and a key for it (preconditions; SUT is key deactivation).
        // Retry-resilient against transient 4xx under load.
        const principal = await createPrincipalWithRetry(identityAPI);
        const key = await generateKeyWithRetry(identityAPI, {
          principalId: principal.principal_id
        });
        this.test.capturedDataObjects = [{
          name: 'Created key',
          value: key
        }];
        const endDate = moment().utc().subtract(1, 'hour').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');

        // WHEN
        // make a "postKeyDeactivate" request with endDate
        const response = await identityAPI.postKeyDeactivate({
          keyId: key.key_id,
          endDate,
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
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it(`C61617: when provide not existing key_id (random uuid) (@regression, )`, async function four() {
        this.test.testRailIds = ['61617'];

        // GIVEN
        const keyId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await identityAPI.postKeyDeactivate({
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

      it(`C61618: when provide invalid key_id (non-uuid string) (@regression, )`, async function five() {
        this.test.testRailIds = ['61618'];

        // GIVEN
        const keyId = faker.string.alphanumeric(10);

        // WHEN
        const response = await identityAPI.postKeyDeactivate({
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
