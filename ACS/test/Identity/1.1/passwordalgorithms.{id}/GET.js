const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getPasswordAlogSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/passwordalogrithms.{id}/GET');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();

describe('Get passowrd algorithm details at platform level', () => {
  const endpoint = 'GET /password_algorithms/{id}';

  after('delete created test data', async () => {
    await identityDbCrudAPI.deletePasswordAlgos(identityAPI.created_passwordAlgo_ids);    
  });

  describe(`${endpoint}`, () => {
   
    const algorithm = `PBKDF2`;
    const active = true;
    describe('Validate Success', () => {      

      it('C102654: When pass valid algorithm id (@regression,@smoke )', async function three() {
        this.test.testRailIds = ['102654'];      

        // GIVEN       
        const correlationId = faker.string.uuid();       
        const { body: { password_algorithm_id: passwordAlgoId }} = await identityAPI.postPasswordAlgorithms({
          algorithm,
          active
        });
        
        // WHEN
        const response = await identityAPI.getPasswordAlgorithmsdata({ 
          passwordAlgoId,       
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
  });
});
