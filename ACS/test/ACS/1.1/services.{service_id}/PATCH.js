const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const dataGenerator = require('../../../../helpers/apis/ACS/1.1/datasource/payloadGenerator');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const patchserviceResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/services.{service_id}/PATCH');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');


const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
const brandCode = 'ECFax';
let attributeBundleId ; 
describe.skip('Update services', () => {
    const endpoint = 'PATCH /services/{service_id}';
    let serviceTypeId;   
    let payload ; 

    before('fetch attribute bundles of type subscription', async () => {    
      // eslint-disable-next-line camelcase
      const { body:{ _embedded: { db_attribute_bundles  } } } = await acsDbCrudAPI.getAttributeBundle({});
      const attributeBundle = db_attribute_bundles.filter(type => type.entity_type === 'Subscription')
      attributeBundleId = attributeBundle[0].attribute_bundle_id;    
    });
  
    after('delete created test data', async () => {    
      // await acsDbCrudAPI.deleteServicesAndRelatedData(acsAPI.created_service_ids);
    });
  
    describe(`${endpoint}`, () => {
      
      before('get Service Types list', async () => {
        // get servicetypeID
        const serviceTypeResponse = await acsDbCrudAPI.getServiceType({});        
        // eslint-disable-next-line no-underscore-dangle
        serviceTypeId = serviceTypeResponse.body._embedded.db_service_types[faker.number.int({min: 0, max: 1})].service_type_id;
        payload = dataGenerator.postServicePayload(
          {attributeBundleId}
        );
        
        
      });
      describe('Validate SUCCESS message', () => {
        it('C73806: when patch all allowed paths for service, with REPLACE operation (@regression, @smoke)', async function () {
          this.test.testRailIds = ['73806'];
  
          // GIVEN
          const correlationId = faker.string.uuid();

          // create Service
          payload.service_type_id = serviceTypeId;
          payload.brand_code = brandCode;        
          const { body: { service_id: serviceId } } = await acsAPI.postService({
            payload,
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });

          const newServiceName = `SN Update (can be deleted) ${faker.string.alphanumeric(2)}`;
          const newServiceDesc = `Update Service Name description`;          
          // eslint-disable-next-line camelcase
          const newProduct_sku = `${faker.string.alphanumeric(5)}`;                     
         
          // WHEN
          const response = await acsAPI.patchService({
            serviceId,
            payload: [
              {
                op: 'replace',
                path: '/service_type_id',
                value: serviceTypeId
              },
              {
                op: 'replace',
                path: '/service_name',
                value: newServiceName
              },
              {
                op: 'replace',
                path: '/description',
                value: newServiceDesc
              },
              {
                op: 'replace',
                path: '/product_sku',
                value: newProduct_sku
              },
              {
                op: 'replace',
                path: '/brand_code',
                value: brandCode
              }
              
            ],
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });
  
          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;
  
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchserviceResponseSchema);
          expect(response.body, 'Response.body issue').to.containSubset({            
            service_name: newServiceName,
            description: newServiceDesc,
            brand_code: brandCode,
            product_sku: newProduct_sku,
            service_type_id: serviceTypeId
          });
        });

        context('when patch service name using different valid values, with REPLACE operation ', () => {
          const testRailIds = '73807';          
          [
            {
              scenario: 'name with 40 Chars (Max Length)',
              serviceName: `${faker.word.words(2)}`
            },
            {
              scenario: 'name with 1 Chars (Min Length)',
              serviceName: faker.string.alphanumeric(1)
            },
            {
              scenario: 'name with numeric chars only',
              serviceName: faker.number.int({ min: 1, max: 99999 }).toString()
            },
            {
              scenario: 'name special characters',
              serviceName: `${faker.string.alphanumeric(5) }@#$%^&*()_+~}{]`
            }
            // ,
            // {
            //   scenario: ' white space left and right ',
            //   serviceName: ` ${faker.string.alphanumeric(5)} `
            // }
          ].forEach(({ scenario, serviceName }) => {
            it(`C${testRailIds}: ${scenario} (@regression)`, async function () {
              this.test.testRailIds = [testRailIds];

              // GIVEN              
              const correlationId = faker.string.uuid();

              // create Service
              payload.service_type_id = serviceTypeId;
              payload.brand_code = brandCode;
              payload.service_name = faker.word.words(2);       
              const { body: { service_id: serviceId } }= await acsAPI.postService({
                payload
              });             
  
              // WHEN
              const response = await acsAPI.patchService({
                serviceId,
                payload: [{
                  op: 'replace',
                  path: '/service_name',
                  value: serviceName
                }],
                additionalHeaders: { 'X-Correlation-Id': correlationId }
              });
  
              // THEN
              addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
              addContext(this, `${endpoint} response time in ms: ${response.time}`);
              this.test.response = response;
  
              expect(response.status, 'Response status code is incorrect').to.equal(200);
              expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
              expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
              expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchserviceResponseSchema);
              expect(response.body, 'Response.body issue').to.include({
                service_name: serviceName 
              });
            });
          });
        });

        it('C73808: when patch service description, product sku with remove operation (@regression)', async function () {
          this.test.testRailIds = ['73808'];
  
          // GIVEN  
          const correlationId = faker.string.uuid();            
          
          // create Service          
          payload.service_type_id = serviceTypeId;
          payload.brand_code = brandCode;
          payload.service_name = faker.word.words(2);  
          const { body: { service_id: serviceId } }= await acsAPI.postService({
            payload
          });                 

          // WHEN
          const response = await acsAPI.patchService({
            serviceId,
            payload: [
              {
                op: 'remove',
                path: '/description'
                
              },
              {
                op: 'remove',
                path: '/product_sku'
                
              }              
            ],
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });
  
          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;
  
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          // expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchserviceResponseSchema);
          expect(response.body, 'Response.body has description issue').to.not.have.property('description');
          expect(response.body, 'Response.body has product_sku issue').to.not.have.property('product_sku');
        });

        it('C73809: when patch service description with max length replace operation (@regression)', async function () {
          this.test.testRailIds = ['73809'];
  
          // GIVEN              
          const correlationId = faker.string.uuid();            
          
          // create Service          
          payload.service_type_id = serviceTypeId;
          payload.brand_code = brandCode;
          payload.service_name = faker.word.words(2);        
          const { body: { service_id: serviceId } }= await acsAPI.postService({
            payload
          });       

          // WHEN
          const response = await acsAPI.patchService({
            serviceId,
            payload: [
              {
                op: 'replace',
                path: '/description',
                value: `${faker.string.alphanumeric(255)}`
                
              }             
            ],
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });
  
          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;
  
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchserviceResponseSchema);          
        });
      });
  
      describe('Validate ERROR message', () => {
        it('C74151: when update existing service_name (@regression,@smoke)', async function () {
          this.test.testRailIds = ['74151'];
          
          // GIVEN              
          // create Service
          payload.service_type_id = serviceTypeId;
          payload.brand_code = brandCode;        
          const { body: { service_name: existingServiceName  } }= await acsAPI.postService({
            payload
          });

          payload.service_name = faker.word.words(2);
          const { body: { service_id: serviceId } } = await acsAPI.postService({
            payload
          });          
          const correlationId = faker.string.uuid();
  
          // WHEN
          const response = await acsAPI.patchService({
            serviceId,
            payload: [
              {
                op: 'replace',
                path: '/service_type_id',
                value: serviceTypeId
              },
              {
                op: 'replace',
                path: '/service_name',
                value: existingServiceName
              }              
            ],
            allowErrors: true,
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });
  
          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;
  
          expect(response, 'Response is not an Error').to.be.an('error');
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });

        it('C74214: when update service with not existing service id (@regression, @p3_priority)', async function () {
          this.test.testRailIds = ['74214'];
  
          // GIVEN
          const serviceId = '11111111-1111-1111-1111-111111111111'
          const correlationId = faker.string.uuid();          
          // WHEN
          const response = await acsAPI.patchService({
            serviceId,
            payload: [
              {
                op: 'replace',
                path: '/description',
                value: 'desc'
              }         
            ],
            allowErrors: true,
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });
  
          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;
  
          expect(response, 'Response is not an Error').to.be.an('error');
          expect(response.status, 'Response status code is incorrect').to.equal(404);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          // eslint-disable-next-line no-unused-expressions
          expect(response.response.body, 'Response.body issue').to.be.empty;
        });

        // un comment when issue ECFAX-3710 / ECFAX-3709 resolved
        // context('when update service name with not allowed case', () => {
        //   const testRailIds = '74210';
        //   [
        //     {
        //       scenario: `name with 41 Chars (Max Length)`,
        //       serviceName: `${faker.string.alphanumeric(41)}`,             
        //     },
        //     {
        //       scenario: `name with white space(blank)`,
        //       serviceName: '',             
        //     }
        //   ].forEach(({ scenario, serviceName }) => {
        //     it(`C${testRailIds}: ${scenario} ( @regression )`, async function () {
        //       this.test.testRailIds = [testRailIds];

        //       // GIVEN          
        //       // create Service          
        //       payload.service_type_id = serviceTypeId;
        //       payload.brand_code = brandCode;
        //       payload.service_name = faker.word.words(2);        
        //       const { body: { service_id: serviceId } }= await acsAPI.postService({
        //         payload
        //       });       
        //       const correlationId = faker.string.uuid();  
        //       // WHEN
        //       const response = await acsAPI.patchService({
        //         serviceId,
        //         payload: [
        //           {
        //             op: 'replace',
        //             path: '/service_name',
        //             value: serviceName
        //           }         
        //         ],
        //         allowErrors: true,
        //         additionalHeaders: { 'X-Correlation-Id': correlationId }
        //       });
  
        //       // THEN
        //       addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        //       addContext(this, `${endpoint} response time in ms: ${response.time}`);
        //       this.test.response = response;
  
        //       expect(response, 'Response is not an Error').to.be.an('error');
        //       expect(response.status, 'Response status code is incorrect').to.equal(400);
        //       expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        //       expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        //       expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);              
        //     });
        //   });
        // });

        context('when update restricted field name with remove operation (,@regression)', () => {
          const testRailIds = '74209';
          [
            {
              scenario: `remove operation on service_type_id`,
              field: 'service_type_id',             
            },
            {
              scenario: 'remove operation on service_name',
              field: 'service_name',             
            },
            {
              scenario: 'remove operation on brand_code',
              field: 'brand_code',             
            }
          ].forEach(({ scenario, field }) => {
            it(`C${testRailIds}: ${scenario} (@regression)`, async function () {
              this.test.testRailIds = [testRailIds];

              // GIVEN          
              // create Service          
              payload.service_type_id = serviceTypeId;
              payload.brand_code = brandCode;  
              payload.service_name = faker.word.words(2);        
              const { body: { service_id: serviceId } }= await acsAPI.postService({
                payload
              });            
              const correlationId = faker.string.uuid();
  
              // WHEN
              const response = await acsAPI.patchService({
                serviceId,
                payload: [
                  {
                    op: 'remove',
                    path: field,
                    
                  }         
                ],
                allowErrors: true,
                additionalHeaders: { 'X-Correlation-Id': correlationId }
              });
  
              // THEN
              addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
              addContext(this, `${endpoint} response time in ms: ${response.time}`);
              this.test.response = response;
  
              expect(response, 'Response is not an Error').to.be.an('error');
              expect(response.status, 'Response status code is incorrect').to.equal(400);
              expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
              expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
              expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
            });
          });
        });

        // uncomment when issue ECFAX-3708 resolved
        // it('C74211: when update  service with description more then allow length ( @regression ,@p3_priority)', async function () {
        //   this.test.testRailIds = ['74211'];
  
        //   // GIVEN          
        //   // create Service          
        //   payload.service_type_id = serviceTypeId;
        //   payload.brand_code = brandCode;        
        //   const { body: { service_id: serviceId } }= await acsAPI.postService({
        //     payload
        //   });            
        //   const correlationId = faker.string.uuid();

        //   // WHEN
        //   const response = await acsAPI.patchService({
        //     serviceId,
        //     payload: [
        //       {
        //         op: 'replace',
        //         path: '/description',
        //         value: faker.string.alphanumeric(256)
        //       }         
        //     ],
        //     allowErrors: true,
        //     additionalHeaders: { 'X-Correlation-Id': correlationId }
        //   });
  
        //   // THEN
        //   addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        //   addContext(this, `${endpoint} response time in ms: ${response.time}`);
        //   this.test.response = response;
  
        //   expect(response, 'Response is not an Error').to.be.an('error');
        //   expect(response.status, 'Response status code is incorrect').to.equal(400);
        //   expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        //   expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        //   expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        // });
      });
    });
  });
