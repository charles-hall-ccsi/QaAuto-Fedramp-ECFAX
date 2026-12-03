const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getCredentialResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/credentials/GET');
const getCurrentCredentialResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/credentials/GETCurrent');
const { createPrincipalWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
let newPrincipalId;

describe('Retrieve a principal and federatoin credential', () => {
  const endpoint = 'GET /principals/{principal_id}/credential';

  after('delete created test data', async () => {   
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {

    before('create a principal and the keys', async () => {
      // create a principal (precondition; SUT is credential GET).
      // Retry-resilient against transient 4xx under load.
      const principal = await createPrincipalWithRetry(identityAPI);
      newPrincipalId = principal.principal_id;
      
    });

    describe('Validate Success', () => {    
      it('C102667: should retrieve credentials list for principal Id (@regression, )', async function three() {
        this.test.testRailIds = ['102667'];        
        // GIVEN
        const correlationId = faker.string.uuid();
        const numberOfCredential = 3;
        await Promise.all([...Array(numberOfCredential)].map(() => identityAPI.postPrincipalsCredentials({
            payload: {
              new_password: "123456789",
              expiration_overlap: faker.number.int({ min: 100, max: 8400 }),
              expiration_days: faker.number.int({ min: 100, max: 999 })
            },
            principalId: newPrincipalId
          })))      

        // WHEN
        // make a "getCeredential" request
        const response = await identityAPI.getPrincipalsCredentials({
            principalId: newPrincipalId,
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
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getCredentialResponseSchema);       
        expect(response.body, 'Response.body issue').to.have.lengthOf.at.least(1);
      });

      it('C102681: should retrieve current credential details for principal Id (@regression, )', async function three() {
        this.test.testRailIds = ['102681'];        
        // GIVEN
        const correlationId = faker.string.uuid();
        const numberOfCredential = 1;
        await Promise.all([...Array(numberOfCredential)].map(() => identityAPI.postPrincipalsCredentials({
            payload: {
              new_password: "123456789",
              expiration_overlap: faker.number.int({ min: 100, max: 8400 }),
              expiration_days: faker.number.int({ min: 100, max: 999 })
            },
            principalId: newPrincipalId
          })))      

        // WHEN
        // make a "getCeredential" request
        const response = await identityAPI.getPrincipalsCurrentCredentials({
            principalId: newPrincipalId,
            additionalHeaders: { 'X-Correlation-Id': correlationId }

        });

        // THEN
        addContext(this, { title: `${endpoint}/{credential_id} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}/{credential_id}" response`,
          value: response
        }];

        // AND
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getCurrentCredentialResponseSchema);
      });
    });

    describe('Validate Error', () => {
      it(`C102682: when provided "principal_id" does not exist(@regression, )`, async function six() {
        this.test.testRailIds = ['102682'];

        // GIVEN
        const principalIdInvalid = '1111111-1111-1111-1111-111111111111'
        // WHEN
        const response = await identityAPI.getPrincipalsCurrentCredentials({
          principalId: principalIdInvalid,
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
