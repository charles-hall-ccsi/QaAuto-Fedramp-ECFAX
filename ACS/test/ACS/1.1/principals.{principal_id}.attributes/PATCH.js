const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const patchPrincipalAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/principals.{principal_id}.attributes/PATCH');
const gethPrincipalAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/principals.{principal_id}.attributes/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe(`Update a generic attribute of a principal`, () => {
  const endpoint = 'PATCH /principals/{principal_id}/attributes';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);
  });

  describe(`${endpoint}`, () => {
    let principalId;

    before('create a principal', async () => {
      const response = await acsAPI.putPrincipalShallowcopy();
      principalId = response.body.principal_id;
    });

    describe('Validate SUCCESS message', () => {
      context('Should patch generic attributes value', () => {
        [
          {
            attributeName: 'timezone',
            newValue: faker.location.timeZone()
          },
          {
            attributeName: 'notifications_enabled',
            newValue: false
          },
          {
            attributeName: 'primary_outbound_subscription',
            newValue: faker.string.uuid()
          },
          {
            attributeName: 'default_cover_page',
            newValue: faker.string.uuid()
          },
          {
            attributeName: 'fax_inbound_file_type',
            newValue: 'TIFF'
          },
          // TODO: Uncomment once PSRV-1671 is implemented
          // {
          //   attributeName: 'primary_account',
          //   newValue: faker.string.uuid()
          // },
          // TODO: Uncomment once PSRV-1669 is implemented
          // {
          //   attributeName: 'primary_inbound_subscription',
          //   newValue: faker.string.uuid()
          // }
        ].forEach(({ attributeName, newValue }) => {
          it(`C57123: attribute_name="${attributeName}" and new_value="${newValue}" (@regression, )`, async function () {
            this.test.testRailIds = ['57123'];

            // GIVEN
            const correlationId = faker.string.uuid();

            // WHEN
            const response = await acsAPI.patchPrincipalAttribute({
              principalId,
              payload: {
                attribute_name: attributeName,
                new_value: newValue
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
            // bug: FRACS-1290
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchPrincipalAttributesResponseSchema);
            expect(response.body, 'Response.body.attributes issue').to.include({
              name: attributeName,
              value: newValue
            });

            // WHEN
            const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
            // THEN
            expect(getPrincipalByIdResponse.body.attributes[attributeName], `getPrincipalByIdResponse.body.attributes.${attributeName} issue`).to.equal(newValue);
          });
        });
      });

      it('C101476: when patch string type attribute with REPLACE operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['101476'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN        
        const response = await acsAPI.patchPrincipalAttribute({
          principalId,
          payload: [
            { 
              op: 'replace',
              path: '/fax_inbound_file_type',
              value: "TIFF"
            },
            {
              op: 'replace',
              path: '/timezone',
              value: "America/Los Angeles"
            },
            {
              op: 'replace',
              path: '/primary_account',
              value: faker.string.uuid()
            },
            {
              op: 'replace',
              path: '/primary_outbound_subscription',
              value: faker.string.uuid()
            },
            {
              op: 'replace',
              path: '/primary_inbound_subscription',
              value: faker.string.uuid()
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(gethPrincipalAttributesResponseSchema);        
        expect(response.body, 'Response.body does NOT include "org_level" generic attribute').to.containSubset([
          { name: 'fax_inbound_file_type', type: 'STRING', is_mutable: true, value_source_level:'principal' }
        ]);
      });

      it('C101477: when patch BOOLEAN type attribute with REPLACE operation (@regression, )', async function () {
        this.test.testRailIds = ['101477'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN        
        const response = await acsAPI.patchPrincipalAttribute({
          principalId,
          payload: [
            { 
              op: 'replace',
              path: '/notifications_enabled',
              value: false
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(gethPrincipalAttributesResponseSchema);        
        expect(response.body, 'Response.body does NOT include "org_level" generic attribute').to.containSubset([
          { name: 'notifications_enabled', type: 'BOOLEAN', is_mutable: true, value_source_level:'principal' }
        ]);
      });

      it('C101478: when patch string type attribute with Remove operation (@regression, )', async function () {
        this.test.testRailIds = ['101478'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN        
        const response = await acsAPI.patchPrincipalAttribute({
          principalId,
          payload: [
            { 
              op: 'remove',
              path: '/fax_inbound_file_type',
              value: "TIFF"
            },
            {
              op: 'remove',
              path: '/timezone',
              value: "America/Los Angeles"
            },
            {
              op: 'remove',
              path: '/primary_outbound_subscription',
              value: faker.string.uuid()
            },
            {
              op: 'remove',
              path: '/primary_inbound_subscription',
              value: faker.string.uuid()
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(gethPrincipalAttributesResponseSchema);       
        
      });

      it('C119585: when patch faxback attributes (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['119585'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN        
        const response = await acsAPI.patchPrincipalAttribute({
          principalId,
          payload: [            
            {
              op: 'replace',
              path: '/fax_back_number',
              value: "1234567890"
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(gethPrincipalAttributesResponseSchema);        
        expect(response.body, 'Response.body does NOT include "fax_back_number" attribute').to.containSubset([
          { name: 'fax_back_number', type: 'STRING', is_mutable: true, value_source_level:'principal' }
        ]);
      });
      
    });

    describe('Validate Error', () => {
      it('C56404: Should return 400 ERROR if provided principal_id does not exist (@regression, )', async function () {
        this.test.testRailIds = ['56404'];

        // GIVEN
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111'
        // WHEN
        const response = await acsAPI.patchPrincipalAttribute({
          principalId: principalIdInvalid,
          payload: {
            attribute_name: 'notifications_enabled',
            new_value: false
          },
          allowErrors: true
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

      context(`if new value data type not match to attribute's type`, () => {
        [
          {
            attributeName: 'timezone',
            newValue: 11111111,
            testRailId: '56405'
          },
          {
            attributeName: 'notifications_enabled',
            newValue: 'truthy',
            testRailId: '56406'
          },
          {
            attributeName: 'fax_inbound_file_type',
            newValue: true,
            testRailId: '56407'
          }
        ].forEach(({ attributeName, newValue, testRailId }) => {
          it(`C${testRailId}: attribute_name="${attributeName}" and new_value="${newValue}" (@regression, )`, async function () {
            this.test.testRailIds = [testRailId];

            // WHEN
            const response = await acsAPI.patchPrincipalAttribute({
              principalId,
              payload: {
                attribute_name: attributeName,
                new_value: newValue
              },
              allowErrors: true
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

      it('C56408: Should return 400 ERROR if generic attribute does not exist (@regression, )', async function () {
        this.test.testRailIds = ['56408'];

        // WHEN
        const response = await acsAPI.patchPrincipalAttribute({
          principalId,
          payload: {
            attribute_name: 'org_level',
            new_value: 'new value'
          },
          allowErrors: true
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

      it('C67028: if provided not existing file extension value for "fax_inbound_file_type" attribute (@regression, )', async function () {
        this.test.testRailIds = ['67028'];

        // WHEN
        const response = await acsAPI.patchPrincipalAttribute({
          principalId,
          payload: {
            attribute_name: 'fax_inbound_file_type',
            new_value: '.ppp'
          },
          allowErrors: true
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(400);
        expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(genericErrorResponseSchema);
      });

      // TODO: Enable once PSRV-1620 is implemented
      context('if provided invalid value for an attribute which should accept only UUID', () => {
        [
          // Report new Bug -ECFAX-2679
          {
            attributeName: 'primary_outbound_subscription',
            newValue: faker.string.alphanumeric(48),
          },
          {
            attributeName: 'default_cover_page',
            newValue: faker.string.alphanumeric(48),
          },
          {
             attributeName: 'primary_inbound_subscription',
             newValue: faker.string.alphanumeric(48),
           },          
           {
             attributeName: 'primary_account',
             newValue: faker.string.alphanumeric(48),
           }
        ].forEach(({ attributeName, newValue }) => {
          it(`C67944: attribute_name=${attributeName}, new_value=${newValue} (@p4_priority, @regression)`, async function () {
            this.test.testRailIds = ['67944'];

            // WHEN
            const response = await acsAPI.patchPrincipalAttribute({
              principalId,
              payload: {
                attribute_name: attributeName,
                new_value: newValue
              },
              allowErrors: true
            });
            addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
            this.test.capturedDataObjects = [{
              name: `"${endpoint}" response`,
              value: response
            }];

            // THEN
            expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
            expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(400);
            expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(genericErrorResponseSchema);
          });
        });
      });

      it('C101480: when patch with invalid uuid type attribute with invalid value (@regression)', async function () {
        this.test.testRailIds = ['101480'];

        // GIVEN
        const correlationId = faker.string.uuid();        
        // WHEN 
        const response = await acsAPI.patchPrincipalAttribute({
          principalId,
          payload: [
            {
              op: 'replace',
              path: '/primary_outbound_subscription',
              value: 123
            }
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

         // THEN
         expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
         expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(400);
         expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
         expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
         expect(response.response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C101491: when patch with invalid uuid type attribute with invalid value (@regression)', async function () {
        this.test.testRailIds = ['101491'];

        // GIVEN
        const correlationId = faker.string.uuid();        
        // WHEN 
        const response = await acsAPI.patchPrincipalAttribute({
          principalId,
          payload: [
            {
              op: 'replace',
              path: '/timezone',
              value: 1234
            }
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

         // THEN
         expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
         expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(400);
         expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
         expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
         expect(response.response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C119759: when patch with string value to fax_back_number attribute (@smoke,@regression)', async function () {
        this.test.testRailIds = ['119759'];

        // GIVEN
        const correlationId = faker.string.uuid();        
        // WHEN 
        const response = await acsAPI.patchPrincipalAttribute({
          principalId,
          payload: [
            {
              op: 'replace',
              path: '/fax_back_number',
              value: "fax_back_number"
            }
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

         // THEN
         expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
         expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(400);
         expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
         expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
         expect(response.response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C119760: when patch with  value to fax_back_number attribute not beween expected range [8-18] (@smoke,@regression)', async function () {
        this.test.testRailIds = ['119760'];

        // GIVEN
        const correlationId = faker.string.uuid();        
        // WHEN 
        const response = await acsAPI.patchPrincipalAttribute({
          principalId,
          payload: [
            {
              op: 'replace',
              path: '/fax_back_number',
              value: "1234567"
            }
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

         // THEN
         expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
         expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(400);
         expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
         expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
         expect(response.response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
