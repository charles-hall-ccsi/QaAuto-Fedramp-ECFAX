const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const { expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getFullAuthtokenResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/fullauthtoken');
// const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');


const identityAPI = new IdentityAPI();

describe('Retrieve full auth token details', () => {
  const endpoint = 'GET /session/fullauthtoken';

  after('delete created test data', async () => {   
   
  });

  describe(`${endpoint}`, () => {

   
    describe('Validate Success', () => {    
      it('C108807: Get session Unpack and return the requestor session token (full). (@regression, )', async function three() {
        this.test.testRailIds = ['108807'];        
        // GIVEN
        const correlationId = faker.string.uuid();
        
        // WHEN
        // make a "getCeredential" request
        const response = await identityAPI.getFullAuthToken({          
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFullAuthtokenResponseSchema);       
      });      
    });

    describe('Validate Error', () => {
      it(`C108817:  Try with expired JWT token (@regression, )`, async function six() {
        this.test.testRailIds = ['108817'];

          // GIVEN
        const expToken = 'Bearer eyJ0eXAiOiJjY3NpLWp3dCIsImFsZyI6IkhTMjU2In0.eyJ0ZW5hbnRfaWQiOiJiYTM4YzJhYy0xODZiLTRmMDMtYjdmOS02MjZkNDQ2NGEyZGMiLCJzdWIiOiI1MTczMmMxNy01NjllLTRlZmItOGVhMC1lODRjZjUzMzE2NDciLCJzdWJzY3JpcHRpb25zIjpbeyJzdWJzY3JpcHRpb25faWQiOiIxMzk0YjhhMy0wZDhkLTQ5ZDAtYWVlZS1iMDg4ODY5MTRjMzUiLCJlbnRpdGxlbWVudHMiOlsiUkVBRCIsIkRFTEVURSIsIkNSRUFURSIsIlVQREFURSJdLCJhY2NvdW50X2lkIjoiNWViODY3NGUtNzYyZS00YjlmLWIwMzUtZTcxM2Y5MzQ0YWViIiwic2VydmljZWtleSI6MTAwNjI2MSwidHlwZSI6IkZBWF9PVVRCT1VORCJ9LHsic3Vic2NyaXB0aW9uX2lkIjoiNjEwYTM0ZjctOTI1NC00YzUyLTkyNmMtMDAyZGYxMzgzNzM3IiwiZW50aXRsZW1lbnRzIjpbIlJFQUQiLCJERUxFVEUiLCJVUERBVEUiXSwiYWNjb3VudF9pZCI6IjVlYjg2NzRlLTc2MmUtNGI5Zi1iMDM1LWU3MTNmOTM0NGFlYiIsInNlcnZpY2VrZXkiOjEwMjMwMzUsInR5cGUiOiJGQVhfSU5CT1VORCJ9XSwicGxhdGZvcm1fcm9sZXMiOlsiVVNFUiIsIlRFTkFOVF9BRE1JTiIsIlNDSU1fVVNFUiIsIlBMQVRGT1JNX0FETUlOIl0sIm9yaWdpbmFsX3N1YiI6InNlcnZpY2UtaWRlbnRpdHkiLCJpc3MiOiJjY3NpIiwic3ViX3R5cGUiOiJ1c2VyIiwic2tpbm55IjpmYWxzZSwiYWNjb3VudHMiOlt7Im5hbWUiOiJDb25zZW5zdXMgUUEiLCJyb2xlcyI6WyJSRVBPUlRfVklFV0VSIiwiQUNDT1VOVF9BRE1JTiIsIlVTRVIiXSwiZnFkbiI6IkNvbnNlbnN1cyBHQ1Rlc3QgUm9vdD5Db25zZW5zdXMgUUEiLCJhY2NvdW50X2lkIjoiNWViODY3NGUtNzYyZS00YjlmLWIwMzUtZTcxM2Y5MzQ0YWViIn1dLCJleHAiOjE3MjgxMzQ0MzMsImlhdCI6MTcyODA0ODAzMywidXNlciI6eyJsYXN0X25hbWUiOiJBdXRvbWF0aW9uIDEzIiwiZXh0ZXJuYWxfaWQiOiJxYWF1dG9tYXRpb24rMTNAY29uc2Vuc3VzLmNvbSIsInRpbWVfem9uZSI6IkFzaWEvQ2FsY3V0dGEiLCJmaXJzdF9uYW1lIjoiUUEiLCJlbWFpbCI6InFhYXV0b21hdGlvbisxM0Bjb25zZW5zdXMuY29tIn0sImp0aSI6IjI5N2ZjNDMzLTBlODEtNDVhNS1iN2NkLTkzOWRhYjM4ZjRiMSJ9.T-Uc6K6dRQVfnIFP0_GXpFFgqh-4DwseLKZ2Fkx0SR4'
            // WHEN
            const response = await identityAPI.getFullAuthToken({          
            additionalHeaders: { 'authorization': expToken },
            authorized : false,
            allowErrors: true
        });
       

        // THEN
        addContext(this, { title: `${endpoint}/{credential_id} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint}/{credential_id} response time in ms: ${response.time}`);
        this.test.response = response;       
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(403);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        // expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
