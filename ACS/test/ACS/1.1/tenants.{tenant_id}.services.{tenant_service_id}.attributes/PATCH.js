const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getSubscriptionAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.attributes/GET');
const getTenantServiceResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/tenants.{tenant_id}.services/GET');


const acsAPI = new AcsAPI();
let tenantId;
let inboundTenantServiceId;
let outboundTenantServiceId;
let originalOutboundAttributes;
let originalInboundAttributes;

describe(`Update a tenant's service attribute of a Tenant`, () => {
  const endpoint = 'PATCH /tenants/{tenant_id}/services/{tenant_service_id}/attributes';

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  })

  after('restore original test data', async () => {
    // Restore inbound attributes
    if (originalInboundAttributes && inboundTenantServiceId) {
      try {
        await acsAPI.patchTenantServiceAttribute({
          tenantId,
          tenantServiceId: inboundTenantServiceId,
          payload: [
            {
              op: 'replace',
              path: '/artifact_retention_days',
              value: originalInboundAttributes.artifact_retention_days !== undefined ? originalInboundAttributes.artifact_retention_days : 30
            },
            {
              op: 'replace',
              path: '/artifact_storage_enabled',
              value: originalInboundAttributes.artifact_storage_enabled !== undefined ? originalInboundAttributes.artifact_storage_enabled : true
            },
            {
              op: 'replace',
              path: '/csid',
              value: originalInboundAttributes.csid || ''
            },
            {
              op: 'replace',
              path: '/default_file_type',
              value: originalInboundAttributes.default_file_type || 'PDF'
            },
            {
              op: 'replace',
              path: '/external_email_addresses',
              value: originalInboundAttributes.external_email_addresses || []
            },
            {
              op: 'replace',
              path: '/ocr_output_format',
              value: originalInboundAttributes.ocr_output_format || ''
            }
          ]
        });
      } catch (e) {
        console.error(`Error restoring inbound attributes: ${e.message}`);
      }
    }

    // Restore outbound attributes
    if (originalOutboundAttributes && outboundTenantServiceId) {
      try {
        const payload = [
          { op: 'replace', path: '/caller_id', value: originalOutboundAttributes.caller_id || '' },
          { op: 'replace', path: '/tsid', value: originalOutboundAttributes.tsid || '' },
          { op: 'replace', path: '/email_notifications_enabled', value: originalOutboundAttributes.email_notifications_enabled !== undefined ? originalOutboundAttributes.email_notifications_enabled : true },
          { op: 'replace', path: '/artifact_storage_enabled', value: originalOutboundAttributes.artifact_storage_enabled !== undefined ? originalOutboundAttributes.artifact_storage_enabled : true },
          { op: 'replace', path: '/attachment_size_max', value: originalOutboundAttributes.attachment_size_max || 20 },
          { op: 'replace', path: '/external_email_addresses', value: originalOutboundAttributes.external_email_addresses || [] }
        ];

        if (originalOutboundAttributes.addressbook_page_size !== undefined) {
          payload.push({ op: 'replace', path: '/addressbook_page_size', value: originalOutboundAttributes.addressbook_page_size });
        } else {
          payload.push({ op: 'remove', path: '/addressbook_page_size' });
        }

        await acsAPI.patchTenantServiceAttribute({
          tenantId,
          tenantServiceId: outboundTenantServiceId,
          payload
        });
      } catch (e) {
        console.error(`Error restoring outbound attributes: ${e.message}`);
      }
    }
  });
  describe(`${endpoint}`, () => {

    describe('Validate SUCCESS', () => {

      it('C103654: when patch inbound service attribute with REPLACE operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['103654'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const { body: tsResponse } = await acsAPI.getTenantsServices({
          tenantId
        });
        const filteredInBoundData = tsResponse.filter(stype => stype.type === 'FAX_INBOUND' && Object.keys(stype.attributes).length)
        if (!filteredInBoundData[0]) throw new Error('Provided service is missing FAX_INBOUND subscription');
        inboundTenantServiceId = filteredInBoundData[0].tenant_service_id
        
        // Capture original attributes to restore later
        originalInboundAttributes = { ...filteredInBoundData[0].attributes };

        // WHEN
        const response = await acsAPI.patchTenantServiceAttribute({
          tenantId,
          tenantServiceId: inboundTenantServiceId,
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
              value: ['example1@ecfax.com', 'example2@ecfax.com']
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

      it('C103653: when patch outbound service attribute with REPLACE operation (@smoke, @regression )', async function () {
        this.test.testRailIds = ['103653'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const { body: tsResponse } = await acsAPI.getTenantsServices
          ({
            tenantId
          });

        const filteredOutBoundData = tsResponse.filter(stype => stype.type === 'FAX_OUTBOUND' && Object.keys(stype.attributes).length > 0)
        if (!filteredOutBoundData[0]) throw new Error('Provided service is missing FAX_OUTBOUND subscription');
        outboundTenantServiceId = filteredOutBoundData[0].tenant_service_id
        
        // Capture original attributes to restore later
        originalOutboundAttributes = { ...filteredOutBoundData[0].attributes };


        // WHEN
        const response = await acsAPI.patchTenantServiceAttribute({
          tenantId,
          tenantServiceId: outboundTenantServiceId,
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
              value: ['example1@ecfax.com', 'example2@ecfax.com']
            },
            {
              op: 'replace',
              path: '/tsid',
              value: 'consensus TSID'
            },
            {
              op: 'replace',
              path: '/attachment_size_max',
              value: 50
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

      it('C125757: verify default attachment max size should be 20 when do remove operation (@smoke, @regression )', async function () {
        this.test.testRailIds = ['125757'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const { body: tsResponse } = await acsAPI.getTenantsServices
          ({
            tenantId
          });

        const filteredOutBoundData = tsResponse.filter(stype => stype.type === 'FAX_OUTBOUND' && Object.keys(stype.attributes).length > 0)
        if (!filteredOutBoundData[0]) throw new Error('Provided service is missing FAX_OUTBOUND subscription');
        outboundTenantServiceId = filteredOutBoundData[0].tenant_service_id


        // WHEN
        const response = await acsAPI.patchTenantServiceAttribute({
          tenantId,
          tenantServiceId: outboundTenantServiceId,
          payload: [
            
            {
              op: 'remove',
              path: '/attachment_size_max'
            }
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        const attachmentSizeMax = response.body.find(attr => attr.name === "attachment_size_max");


        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed schema validation').to.be.jsonSchema(getSubscriptionAttributesResponseSchema);
        expect(attachmentSizeMax.value, 'Response.body not passed attachment_size_max value is 20').to.be.equal(20);
      });

      it('C103655: when patch service attribute in legacy way ( @regression )', async function () {
        this.test.testRailIds = ['103655'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const { body: tsResponse } = await acsAPI.getTenantsServices
          ({
            tenantId
          });
        const filteredOutBoundData = tsResponse.filter(stype => stype.type === 'FAX_OUTBOUND' && Object.keys(stype.attributes).length)
        if (!filteredOutBoundData[0]) throw new Error('Provided service is missing FAX_OUTBOUND subscription');
        outboundTenantServiceId = filteredOutBoundData[0].tenant_service_id
        // WHEN
        const response = await acsAPI.patchTenantServiceAttribute({
          tenantId,
          tenantServiceId: outboundTenantServiceId,
          payload: {
            attribute_name: 'addressbook_page_size',
            new_value: 13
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getTenantServiceResponseSchema);
      });
    });
  });
});
