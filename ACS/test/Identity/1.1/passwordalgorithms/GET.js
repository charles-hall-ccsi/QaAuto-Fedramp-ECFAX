const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getPasswordAlogSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/passwordalogrithms/GET');
const { createPrincipalWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();

describe('Get list of  passowrd algorithm at platform level', () => {
  const endpoint = 'GET /password_algorithms';

  after('delete created test data', async () => {
    await identityDbCrudAPI.deletePasswordAlgos(identityAPI.created_passwordAlgo_ids);  
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);   
  });

  describe(`${endpoint}`, () => {

    const algorithm = `PBKDF2`;
    const active = false;
    describe('Validate Success', () => {      

      it('C102652: validate paged list display (@regression, )', async function three() {
        this.test.testRailIds = ['102652'];       
        // GIVEN
       
        const correlationId = faker.string.uuid();       
        
        // WHEN
        const response = await identityAPI.getPasswordAlgorithms({        
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);    

        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPasswordAlogSchema);      
      });

      it('C102653: when pass page number and size to the list (@regression, )', async function three() {
        this.test.testRailIds = ['102653'];       
        const correlationId = faker.string.uuid();  
        
        await Promise.all([...Array(3)].map(() =>identityAPI.postPasswordAlgorithms({
          payload: {
            algorithm,
            active,
            attributes :{
              'secret': faker.string.alphanumeric(10),
              'salt_length': "8",
              'iterations': '500000',
              'hash_width': '256'
            }
          }
        })))
        
        // WHEN
        const response = await identityAPI.getPasswordAlgorithms({ 
          page : 1,
          size : 2,       
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });       

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);  

        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPasswordAlogSchema);     
      });
    });  
    
    describe('Validate Error', () => {

          it(`C102664: when access password algo list without PLATFORM Admin role (@regression,  )`, async function seven() {
            this.test.testRailIds = ['102664'];
    
             // GIVEN
             // Create a USER principal with only the USER role (no PLATFORM_ADMIN), then
             // confirm it cannot read the platform password-algorithm list (expects 403).
             // Retry-resilient setup (precondition; the system under test is the GET below).
             const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, {
              subjectType: 'USER',
              roles: ['USER']
            });
    
            // WHEN
            const { text: userJwtToken } = await identityAPI.postMintUserToken({
              principalId,
              allowErrors: true
            });
            // WHEN
            const response = await identityAPI.getPasswordAlgorithms({           
              allowErrors: true, 
              authorized : false,
              additionalHeaders: { authorization: `Bearer ${userJwtToken}` }
            });
    
            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;
    
            // AND
            // validate response
            expect(response, 'Response is not an Error').to.be.an('error');
            expect(response.status, 'Response status code is incorrect').to.equal(403);
            expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            // This endpoint returns an empty body (no generic error payload) on a 403
            // authorization failure, so assert the empty body explicitly.
            expect(response.response.body, 'Response.body should be empty on 403').to.be.empty;
          });    
        });
  });
});
