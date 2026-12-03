const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const patchCredentialResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/credentials/PATCH');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');
const { createPrincipalWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
let principalId;

describe('Retrieve a principal and federatoin credential', () => {
  const endpoint = 'PATCH /principals/{principal_id}/credential';

  after('delete created test data', async () => {  
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {

    before('create a principal for create credential', async () => {
      // create a principal (precondition; SUT is credential PATCH).
      // Retry-resilient against transient 4xx under load.
      const principal = await createPrincipalWithRetry(identityAPI);
      principalId = principal.principal_id;
    });

    describe('Validate Success', () => {   
      it('C102703: patch credential records for principal_id (@regression, )', async function three() {
        this.test.testRailIds = ['102703'];     

        // GIVEN
        const correlationId = faker.string.uuid();        
        const newExpirationTs = new Date();
        newExpirationTs.setDate(newExpirationTs.getDate() + 100);    

        // WHEN
        const { body: {credential_id: credentialId}} = await identityAPI.postPrincipalsCredentials({
            principalId,
            payload: {
              new_password: "123456789",
              expiration_overlap: faker.number.int({ min: 100, max: 8400 }),
              expiration_days: faker.number.int({ min: 100, max: 999 })
            },
            additionalHeaders: { 'X-Correlation-Id': correlationId }

        });

        // WHEN
        // make a "getCeredential" request
        const response = await identityAPI.patchPrincipalCredentials({
          principalId,
          credentialId,
          payload: [
            { op: 'replace', path: '/expiration_ts', value: newExpirationTs }
          ],          
          additionalHeaders: { 'X-Correlation-Id': correlationId }

        });

        // THEN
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
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(patchCredentialResponseSchema);
        expect(new Date(response.body.expiration_ts).getTime(), "Expiration date is not exactly 180 days after the creation date")
          .to.equal(newExpirationTs.getTime());        
      });
    });

    describe('Validate Error', () => {
      it('C109408: patch credential records with not allowed path (@regression, )', async function three() {
        this.test.testRailIds = ['109408'];        
        // GIVEN
        const correlationId = faker.string.uuid();           
        const NewexpirationOverlap = 100;
        const NewexpirationDays = 365;
        // WHEN
        // make a "getCeredential" request
        const { body: {credential_id: credentialId}} = await identityAPI.postPrincipalsCredentials({
            principalId,
            payload: {
              new_password: "123456789",
              expiration_overlap: faker.number.int({ min: 100, max: 8400 }),
              expiration_days: faker.number.int({ min: 100, max: 999 })
            },
            additionalHeaders: { 'X-Correlation-Id': correlationId }

        });

        // WHEN       
        const response = await identityAPI.patchPrincipalCredentials({
          principalId,
          credentialId,
          payload: [
            { op: 'replace', path: '/expiration_overlap', value: NewexpirationOverlap },
            { op: 'replace', path: '/expiration_days', value: NewexpirationDays }
          ],          
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
