const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const postCredentialResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/credentials/POST');
const { createPrincipalWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
let principalId;

describe('Retrieve a principal and federatoin credential', () => {
  const endpoint = 'POST /principals/{principal_id}/credential';

  after('delete created test data', async () => {  
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {

    before('create a principal and the keys', async () => {
      // create a principal (precondition; the system under test is credential creation).
      // Retry-resilient against transient 4xx under load.
      const principal = await createPrincipalWithRetry(identityAPI);
      principalId = principal.principal_id;
    });

    describe('Validate Success', () => {    
      it('C102683: create credential for principal when pass valid payload with principal_id (@regression, )', async function three() {
        this.test.testRailIds = ['102683'];        
        // GIVEN
        const correlationId = faker.string.uuid();           

        // WHEN       
        const response = await identityAPI.postPrincipalsCredentials({
            principalId,
            payload: {
              new_password: "123456789",
              expiration_overlap: faker.number.int({ min: 100, max: 8400 }),
              expiration_days: faker.number.int({ min: 100, max: 999 })
            },
            additionalHeaders: { 'X-Correlation-Id': correlationId }

        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // AND
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(201);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(postCredentialResponseSchema);
      });

      it('C102684: When not pass expiration_ts will add 180 days default(@regression, )', async function three() {
        this.test.testRailIds = ['102684'];        
        // GIVEN
        const correlationId = faker.string.uuid();          

        // WHEN
        // make a "getCeredential" request
        const response = await identityAPI.postPrincipalsCredentials({
            principalId,
            payload: {
              new_password: "123456789",
              expiration_overlap: faker.number.int({ min: 100, max: 8400 })             
            },
            additionalHeaders: { 'X-Correlation-Id': correlationId }

        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // AND
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(201);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(postCredentialResponseSchema);

        // Convert timestamps to Date objects
        const createdTs = new Date(response.body.created_ts);
        const expirationTs = new Date(response.body.expiration_ts);

        // Calculate the expected expiration date (180 days after created date)
        const expectedExpirationTs = new Date(createdTs);
        expectedExpirationTs.setDate(createdTs.getDate() + 180);       

        // Validate expiration date is approximately 180 days after creation (within 1 day tolerance for DST/leap second differences)
        const diffMs = expirationTs.getTime() - createdTs.getTime();
        const expectedDiffMs = 180 * 24 * 60 * 60 * 1000;
        expect(diffMs, "Expiration date is not approximately 180 days after the creation date")
          .to.be.closeTo(expectedDiffMs, 24 * 60 * 60 * 1000);
      });
      
      it('C102691: When not pass expiration_overlap  will set null(@regression, )', async function three() {
        this.test.testRailIds = ['102691'];        
        // GIVEN
        const correlationId = faker.string.uuid();           

        // WHEN
        // make a "getCeredential" request
        const response = await identityAPI.postPrincipalsCredentials({
            principalId,
            payload: {
              new_password: "123456789",             
              expiration_days: faker.number.int({ min: 100, max: 999 })
            },
            additionalHeaders: { 'X-Correlation-Id': correlationId }

        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // AND
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(201);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(postCredentialResponseSchema);
      });

      it('C102692: When pass expiration days less then 0  will set null(@regression, )', async function three() {
        this.test.testRailIds = ['102692'];        
        // GIVEN
        const correlationId = faker.string.uuid();           

        // WHEN
        // make a "getCeredential" request
        const response = await identityAPI.postPrincipalsCredentials({
            principalId,
            payload: {
              new_password: "123456789",             
              expiration_days: -1
            },
            additionalHeaders: { 'X-Correlation-Id': correlationId }

        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // AND
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(201);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(postCredentialResponseSchema);
        // eslint-disable-next-line no-unused-expressions
        expect(response.body.expiration_ts, "expiration_ts should be null").to.be.null;
      });
    });

    describe('Validate Error', () => {
      it(`C109476: when provided "principal_id" does not exist(@regression, )`, async function six() {
        this.test.testRailIds = ['109476'];

        // GIVEN
        const principalIdInvalid = '1111111-1111-1111-1111-111111111111'
        
        const response = await identityAPI.postPrincipalsCredentials({
          principalId: principalIdInvalid,
          payload: {
            new_password: "123456789",             
            expiration_days: -1
          },
          allowErrors: true
      });
       

        // THEN
        addContext(this, { title: `${endpoint}/{credential_id} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint}/{credential_id} response time in ms: ${response.time}`);
        this.test.response = response;
       
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(404);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      });
    });
  });
});
