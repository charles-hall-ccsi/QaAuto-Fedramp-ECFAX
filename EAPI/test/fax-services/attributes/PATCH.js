// utils:
const { expect, config, addContext, lodash: { sample }, faker, moment } = require('../../../helpers/common_libs');
const { skip, obfuscateSensitiveData } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');
const TokenAPI = require('../../../helpers/services/tokenAPI');

const faxServicesAPI = new FaxServicesAPI();

// validation schemas:
const errorsSchema = require('../../../schemas/errors');
const attributSchema = require('../../../schemas/attributes');

// config constants:
const FAX_USER = config.get('account_details');
const FAX_USER2 = config.get('account_details_other_tenant');
const ENV = config.get('env');

describe('PATCH /attributes @regression @reg3 ', () => {
  const endpoint = 'PATCH attributes';

  context('Positive Cases for received faxes', () => {    
    it('C125946 > should update fax_back_number attributes @smoke', async function () {
      this.test.testRailIds = ['125946'];

      // GIVEN   
      const correlationId = faker.random.uuid();
      const number = faker.random.number({ min: 10000000, max: 99999999999999 })
      

      // WHEN
      const patchAttributesResponse = await faxServicesAPI.patchAttributesdata({        
        payload: [
            {
              op: 'replace',
              path: '/fax_back_number',
              value: number
            }
          ],
        headers: { 'X-Correlation-Id': correlationId }
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(patchAttributesResponse)});
      this.test.response = patchAttributesResponse;
      expect(patchAttributesResponse.status, 'Response status code is incorrect').to.equal(200);
      expect(patchAttributesResponse.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(patchAttributesResponse.body).to.be.jsonSchema(attributSchema);      
      expect(patchAttributesResponse.body.attributes, 'Response.body.attributes issue').to.containSubset([
      {
        name: 'fax_back_number',
        value: String(number) 
      }
    ]);     
    });

    it('C128829 > should set fax_back_number  attributes value empty when do remove op @smoke', async function () {
      this.test.testRailIds = ['128829'];

      // GIVEN   
      const correlationId = faker.random.uuid();
      const number = faker.random.number({ min: 10000000, max: 99999999999999 })
      

      // WHEN
      const patchAttributesResponse = await faxServicesAPI.patchAttributesdata({        
        payload: [
            {
              op: 'remove',
              path: '/fax_back_number',
              value: number
            }
          ],
        headers: { 'X-Correlation-Id': correlationId }
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(patchAttributesResponse)});
      this.test.response = patchAttributesResponse;
      expect(patchAttributesResponse.status, 'Response status code is incorrect').to.equal(200);
      expect(patchAttributesResponse.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(patchAttributesResponse.body).to.be.jsonSchema(attributSchema);      
      expect(patchAttributesResponse.body.attributes, 'Response.body.attributes issue').to.containSubset([
      {
        name: 'fax_back_number',
        value: "" 
      }
    ]);     
    });

    context('Validate E2E', async () => {
      it('C128830 > Update Faxback Attributes and Check in GET attribute endpoint @smoke ', async function () {
        this.test.testRailIds = ['128830'];   
        // GIVEN   
        const correlationId = faker.random.uuid();
        const number = faker.random.number({ min: 10000000, max: 99999999999999 })
        

        // WHEN
        const patchAttributesResponse = await faxServicesAPI.patchAttributesdata({        
          payload: [
              {
                op: 'replace',
                path: '/fax_back_number',
                value: number
              }
            ],
          headers: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(patchAttributesResponse)});
        this.test.response = patchAttributesResponse;
        expect(patchAttributesResponse.status, 'Response status code is incorrect').to.equal(200);
        expect(patchAttributesResponse.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(patchAttributesResponse.body).to.be.jsonSchema(attributSchema);      
        expect(patchAttributesResponse.body.attributes, 'Response.body.attributes issue').to.containSubset([
        {
          name: 'fax_back_number',
          value: String(number) 
        }
        ]);

      // WHEN
      const attributes = await faxServicesAPI.getAttributesadata({});

      // THEN
      addContext(this, { title: `${endpoint} response`, value: attributes });
      this.test.response = attributes;
      expect(attributes.status, 'Response status code is incorrect').to.equal(200);
      expect(attributes.headers, 'Response headers do not contain X-correlation-id').to.contain.keys('x-correlation-id');
      expect(attributes.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();      
      expect(attributes.body, 'Response body is incorrect').to.be.jsonSchema(attributSchema);
      expect(patchAttributesResponse.body.attributes, 'Response.body.attributes issue').to.containSubset([
        {
          name: 'fax_back_number',
          value: String(number) 
        }
      ]);
      });     
    });

  });

  context('Negative Cases', () => {
    it('C125947 > should return error if patch  attachment_size_max attribute ', async function () {
        this.test.testRailIds = ['125947'];
        // GIVEN
        
        // const expectedError = [{
        //   error_code: 'INVALID_VALUE',
        //   element_name: "",
        //   developer_message: ``,
        //   user_message: ``
        // }];

        // WHEN
        const patchAttributesResponse = await faxServicesAPI.patchAttributesdata({        
          payload: {
            attribute_name: 'attachment_size_max',
            new_value: 20
          },
          allowErrors : true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(patchAttributesResponse) });
        this.test.response = patchAttributesResponse;
        expect(patchAttributesResponse.status).to.equal(400);
        expect(patchAttributesResponse.response.headers).to.contain.keys('x-correlation-id');
        expect(patchAttributesResponse.response.headers['x-correlation-id']).to.be.a.uuid();
        expect(patchAttributesResponse.response.body).to.be.jsonSchema(errorsSchema);
        // expect(patchFaxMetadataResponse.response.body.errors).to.deep.equal(expectedError);
    });

    it('C125949 > should return error if patch  fax_back_enabled attribute ', async function () {
      this.test.testRailIds = ['125949'];
      // GIVEN
      
      // const expectedError = [{
      //   error_code: 'INVALID_VALUE',
      //   element_name: "",
      //   developer_message: ``,
      //   user_message: ``
      // }];

      // WHEN
      const patchAttributesResponse = await faxServicesAPI.patchAttributesdata({        
        payload: {
          attribute_name: 'fax_back_enabled',
          new_value: false
        },
        allowErrors : true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(patchAttributesResponse) });
      this.test.response = patchAttributesResponse;
      expect(patchAttributesResponse.status).to.equal(400);
      expect(patchAttributesResponse.response.headers).to.contain.keys('x-correlation-id');
      expect(patchAttributesResponse.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(patchAttributesResponse.response.body).to.be.jsonSchema(errorsSchema);
      // expect(patchFaxMetadataResponse.response.body.errors).to.deep.equal(expectedError);
    });

    context('Validate Error response when pass digit more or less then allow length ', async () => {      
      [
         {
            testCase: 'while passing number values less then 8 digit',          
            faxbacknumber: '1234567'
         },
         {
            testCase: 'while passing number values less then 18 digit',           
            faxbacknumber: `12345678901234567890`
         }
      ].forEach(({ testCase,faxbacknumber }) => {
         it(`C125948 - ${testCase} @smoke`, async function() {
            this.test.testRailIds = ['125948'];

            // GIVEN
            const expectedError = [{             
              developer_message: `Provided attribute value ${faxbacknumber} for attribute fax_back_number did not pass regex validation (validation string: '^\\d{8,18}$').`,
              user_message: `Provided attribute value ${faxbacknumber} for attribute fax_back_number did not pass regex validation (validation string: '^\\d{8,18}$').`
            }];              

            // WHEN
            const {status, message, response} = await faxServicesAPI.patchAttributesdata({        
              payload: [
                  {
                    op: 'replace',
                    path: '/fax_back_number',
                    value: faxbacknumber
                  }
                ],
              allowErrors: true
            });
            // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status).to.equal(400);
        expect(message).to.equal('Bad Request');
        expect(response.headers).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        // expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
        });
      })
   })

    context('should receive 401 "Unauthenticated" error response', async () => {
      it('C128827 > using invalid API token ', async function () {
        this.test.testRailIds = ['128827'];
        // GIVEN
        const expectedError = [{
          error_code: 'UNAUTHORIZED',
          developer_message: 'null',
          user_message: 'Authentication token is missing or invalid.'
        }];

        // WHEN
        const { status, message, response }  = await faxServicesAPI.patchAttributesdata({        
        payload: [
            {
              op: 'replace',
              path: '/fax_back_number',
              value: 19892038467
            }
          ],
        headers: { Authorization: 'Bearer invalidToken' },
         allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status).to.equal(401);
        expect(message).to.equal('Unauthorized');
        expect(response.headers).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      it('C128837 > using empty API token ', async function () {
        this.test.testRailIds = ['C128837'];
        // GIVEN
         const expectedError = [{
          error_code: 'UNAUTHORIZED',
          developer_message: 'null',
          user_message: 'Authentication token is missing or invalid.'
        }];

        // WHEN
        const { status, message, response }  = await faxServicesAPI.patchAttributesdata({        
        payload: [
            {
              op: 'replace',
              path: '/fax_back_number',
              value: 19892038467
            }
          ],
        headers: { Authorization: 'Bearer ' },
         allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status).to.equal(401);
        expect(message).to.equal('Unauthorized');
        expect(response.headers).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });
    });
   
  });
});