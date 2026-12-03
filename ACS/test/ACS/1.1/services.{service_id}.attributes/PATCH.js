const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const dataGenerator = require('../../../../helpers/apis/ACS/1.1/datasource/payloadGenerator');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getSubscriptionAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.attributes/GET');
const getServiceResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/services.{service_id}/GET');


const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
const brandCode = 'ECFax';
let attributeBundleId;
let attributeInboundBundleId;
let attributeOutboundBundleId; 


describe.skip(`Update a service generic attribute`, () => {
  const endpoint = 'PATCH /services/{service_id}/attributes';

  before('fetch attribute bundles of type subscription', async () => {    
    // eslint-disable-next-line camelcase
    const { body:{ _embedded: { db_attribute_bundles  } } } = await acsDbCrudAPI.getAttributeBundle({});
    const attributeBundle = db_attribute_bundles.filter(type => type.name === 'subscription-common')    
    attributeBundleId = attributeBundle[0].attribute_bundle_id;  
    const attributeBundleInbound = db_attribute_bundles.filter(type => type.name === 'subscription-faxinbound');
    console.log("attributeBundleInbound[]",attributeBundleInbound.attribute_bundle_id)
    attributeInboundBundleId = attributeBundleInbound[0].attribute_bundle_id;
    const attributeBundleOutbound = db_attribute_bundles.filter(type => type.name === 'subscription-faxoutbound');
    attributeOutboundBundleId = attributeBundleOutbound[0].attribute_bundle_id;
    console.log("in Before")
  });

  after('delete created test data', async () => {    
    
    // await acsDbCrudAPI.deleteServicesAndRelatedData(acsAPI.created_service_ids);
  });
  
  describe(`${endpoint}`, () => {

    describe('Validate SUCCESS', () => {      

      it('C108292: when patch inbound service attribute with REPLACE operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['108292'];
        // GIVEN
        const correlationId = faker.string.uuid();
        const payload = dataGenerator.postServicePayload({        
          });

        payload.attribute_bundles = [
          {
            attributebundle_id:  attributeBundleId,
          },
          {
            attributebundle_id:  attributeInboundBundleId,
          }
        ]
        
        // get servicetypeID
        const serviceTypeResponse = await acsDbCrudAPI.getServiceType({});        
        // eslint-disable-next-line no-underscore-dangle
        const serviceTypeId = serviceTypeResponse.body._embedded.db_service_types[faker.number.int({min: 0, max: 1})].service_type_id;
               
        // create Service
        payload.service_type_id = serviceTypeId;
        payload.brand_code = brandCode;        
        const { body: { service_id: serviceId } } = await acsAPI.postService({
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // WHEN
        const response = await acsAPI.patchServiceGenericAttribute({
          serviceId,
          payload: [
            {
              op: 'replace',
              path: '/artifact_retention_days',
              value: 10
            },
            {
              op: 'replace',
              path: '/artifact_storage_enabled',
              value: false
            },
            {
              op: 'replace',
              path: '/csid',
              value: 'csid custom'
            },
            {
              op: 'replace',
              path: '/default_file_type',
              value: 'TIFF'
            },
            {
              op: 'replace',
              path: '/external_email_addresses',
              value: ['example1@ecfax.com','example2@ecfax.com']
            },
            {
              op: 'replace',
              path: '/ocr_output_format',
              value: 'TEXT'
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
        expect(response.body, 'Response.body not passed schema validation').to.be.jsonSchema(getSubscriptionAttributesResponseSchema); 
      });

      it('C108291: when patch outbound service attribute with REPLACE operation (@smoke, @regression )', async function () {
        this.test.testRailIds = ['108291'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const payload = dataGenerator.postServicePayload({        
          });

        payload.attribute_bundles = [
          {
            attributebundle_id:  attributeBundleId,
          },
          {
            attributebundle_id:  attributeOutboundBundleId,
          }
        ]
        
        // get servicetypeID
        const serviceTypeResponse = await acsDbCrudAPI.getServiceType({});        
        // eslint-disable-next-line no-underscore-dangle
        const serviceTypeId = serviceTypeResponse.body._embedded.db_service_types[faker.number.int({min: 0, max: 1})].service_type_id;
               
        // create Service
        payload.service_type_id = serviceTypeId;
        payload.brand_code = brandCode;        
        const { body: { service_id: serviceId } } = await acsAPI.postService({
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        
        
        // WHEN
        const response = await acsAPI.patchServiceGenericAttribute({
          serviceId,
          payload: [
            {
              op: 'replace',
              path: '/addressbook_page_size',
              value: 10
            },
            {
              op: 'replace',
              path: '/artifact_storage_enabled',
              value: false
            },
            {
              op: 'replace',
              path: '/caller_id',
              value: '1234567890'
            },
            {
              op: 'replace',
              path: '/email_notifications_enabled',
              value: false
            },
            {
              op: 'replace',
              path: '/external_email_addresses',
              value: ['example1@ecfax.com','example2@ecfax.com']
            },
            {
              op: 'replace',
              path: '/tsid',
              value: 'consensus TSID'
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
        expect(response.body, 'Response.body not passed schema validation').to.be.jsonSchema(getSubscriptionAttributesResponseSchema); 
      });
      
      it('C108293: when patch service attribute in legacy way ( @regression )', async function () {
        this.test.testRailIds = ['108293'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const payload = dataGenerator.postServicePayload({  
          attributeBundleId      
          });
        
        // get servicetypeID
        const serviceTypeResponse = await acsDbCrudAPI.getServiceType({});        
        // eslint-disable-next-line no-underscore-dangle
        const serviceTypeId = serviceTypeResponse.body._embedded.db_service_types[faker.number.int({min: 0, max: 1})].service_type_id;
               
        // create Service
        payload.service_type_id = serviceTypeId;
        payload.brand_code = brandCode;        
        const { body: { service_id: serviceId } } = await acsAPI.postService({
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });
        // WHEN
        const response = await acsAPI.patchServiceGenericAttribute({
          serviceId,
          payload: {
            attribute_name: 'nickname',
            new_value: faker.word.words(2)
          },
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getServiceResponseSchema);
      });
    });
  });
});
