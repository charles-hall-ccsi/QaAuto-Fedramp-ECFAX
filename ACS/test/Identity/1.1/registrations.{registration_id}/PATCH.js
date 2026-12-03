const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const patchRegistrationSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/registrations.{registration_id}/PATCH');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();

describe('Update a single registration record', () => {
  const endpoint = 'PATCH /registrations/{registration_id}';

  after('delete created test data', async () => {
    await identityDbCrudAPI.deleteRegistrationmetadatas(identityAPI.created_registrationmetadata_ids);
    await identityDbCrudAPI.deleteRegistrations(identityAPI.created_registration_ids);
  });

  describe(`${endpoint}`, () => {
    let registrationId;

    before('create a registration for all tests', async () => {
      const { body } = await identityAPI.postSSORelyingPartyRegistration();
      registrationId = body.registration_id;
    });

    describe('Validate Success', () => {
      it(`C108548: when update existing registration data with replace operation (@smoke, @regression )`, async function one() {
        this.test.testRailIds = ['108548'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const newName= faker.word.words(2);
        const newSamlName = faker.string.alphanumeric(20)

        // WHEN
        const response = await identityAPI.patchSSORelyingPartyRegistration({
          registrationId,
          payload: [    
            { op: 'replace', path: '/name',value: newName },        
            { op: 'replace', path: '/saml_email_attr_name', value: newSamlName },
            { op: 'replace', path: '/saml_firstname_attr_name', value: faker.string.alphanumeric(20) },
            { op: 'replace', path: '/saml_lastname_attr_name', value: faker.string.alphanumeric(20) },
            { op: 'replace', path: '/saml_assertion_consumer_service_location', value: `http://www.okta.com/${faker.string.alphanumeric(20)}`},
            { op: 'replace', path: '/saml_valid_recipients_url', value: `http://www.okta.com/${faker.string.alphanumeric(20)}` },
            { op: 'replace', path: '/saml_valid_audiences_url', value: `http://www.okta.com/${faker.string.alphanumeric(20)}` },
            { op: 'replace', path: '/decryption_key_ssm_property_name', value: faker.string.alphanumeric(20) },
            { op: 'replace', path: '/login_init_url', value: `http://www.okta.com/${faker.string.alphanumeric(20)}` },
            { op: 'replace', path: '/logout_callback_url', value: `http://www.okta.com/${faker.string.alphanumeric(20)}` },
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
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(patchRegistrationSchema);
        expect(response.body, `"${endpoint}" response body issue`).to.include({
          name: newName,
          saml_email_attr_name: newSamlName,
        });
      });

      it(`C108598: when patch existing registration data with remove operation ( @regression,  )`, async function one() {
        this.test.testRailIds = ['108598'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const newName= faker.word.words(2);
        const newSamlName = faker.string.alphanumeric(20)

        // WHEN
        const response = await identityAPI.patchSSORelyingPartyRegistration({
          registrationId,
          payload: [    
            { op: 'remove', path: '/name',value: newName },        
            { op: 'remove', path: '/saml_email_attr_name', value: newSamlName },
            { op: 'remove', path: '/saml_firstname_attr_name', value: faker.string.alphanumeric(20) },
            { op: 'remove', path: '/saml_lastname_attr_name', value: faker.string.alphanumeric(20) },
            { op: 'remove', path: '/saml_assertion_consumer_service_location', value: `http://www.okta.com/${faker.string.alphanumeric(20)}`},
            { op: 'remove', path: '/saml_valid_recipients_url', value: `http://www.okta.com/${faker.string.alphanumeric(20)}` },
            { op: 'remove', path: '/saml_valid_audiences_url', value: `http://www.okta.com/${faker.string.alphanumeric(20)}` },
            { op: 'remove', path: '/decryption_key_ssm_property_name', value: faker.string.alphanumeric(20) },
            { op: 'remove', path: '/login_init_url', value: `http://www.okta.com/${faker.string.alphanumeric(20)}` },
            { op: 'remove', path: '/logout_callback_url', value: `http://www.okta.com/${faker.string.alphanumeric(20)}` },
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
      });
    });

    describe('Validate Error', () => {
      it('C109108: when provide not existing registration  id (@regression, )', async function two() {
        this.test.testRailIds = ['109108'];       
        
         // WHEN
         const response = await identityAPI.patchSSORelyingPartyRegistration({
           registrationId: faker.string.uuid(),
           payload: [    
             { op: 'replace', path: '/name',value: "newName" },        
             { op: 'replace', path: '/saml_email_attr_name', value: "saml_email_attr_name" },          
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
      });

      [
        {
          pathfield : "/external_system",
          tc : "patch with /external_system"
        },
        {
          pathfield : "/registration_id",
          tc : "patch with /registration_id"
        },

      ].forEach(({ pathfield, tc }) => {
        it(`C108599: when ${tc} data with remove operation ( @regression,  )`, async function one() {
          this.test.testRailIds = ['108599'];

          // GIVEN - reuse the shared registration (tenant has max limit)
          const newName= faker.word.words(2);       
          // WHEN
          const response = await identityAPI.patchSSORelyingPartyRegistration({
            registrationId,
            payload: [    
              { op: 'remove', path: pathfield ,value: newName }       
            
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
          expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(400);
          expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();  
          expect(response.response.body,'response error message is incorrect').to.deep.include({           
            error_message: 'attempt to change property that is not allowed',
            element_name: 'patchRegistration.patch'
        });              
        });
      })
    });
  });
});
