const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getSubscriptionAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.attributes/GET');
const getTenantServiceResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/tenants.{tenant_id}.services/GET')


const acsAPI = new AcsAPI();
let accountServiceId;
let sType;
let accountId
let tenantId
// The FAX_OUTBOUND service is not returned by /accounts/{id}/services; it is a
// tenant-level service, so outbound attribute tests resolve it via
// /tenants/{tenant_id}/services and patch it via /tenants/{tenant_id}/services/{id}/attributes.
let outboundTenantServiceId


describe(`Update a account's service attribute of a account`, () => {
  const endpoint = 'PATCH /account/{account_id}/attributes';

  before('set latest data from config file', async () => {
    accountId = config.get('account_details.account_id');
    tenantId = config.get('account_details.tenant_id');
  });

  after('delete created test data', async () => {
    // Update Replace data of tenant attributes.
    // await acsDbCrudAPI.deleteTenantsAndRelatedData(acsAPI.created_tenant_ids);
    await removeAccountServiceOtuboundAttributes(sType);
  });

  async function removeAccountServiceOtuboundAttributes(serviceType) {
    if (serviceType === 'FAX_OUTBOUND') {
      // FAX_OUTBOUND is a tenant-level service; clean up via the tenant endpoint.
      await acsAPI.patchTenantServiceAttribute({
        tenantId,
        tenantServiceId: outboundTenantServiceId,
        payload: [
          {
            op: 'remove',
            path: '/addressbook_page_size'
          },
          {
            op: 'remove',
            path: '/artifact_storage_enabled'
          },
          {
            op: 'remove',
            path: '/caller_id'
          },
          {
            op: 'remove',
            path: '/email_notifications_enabled'
          },
          {
            op: 'remove',
            path: '/external_email_addresses'
          },
          {
            op: 'remove',
            path: '/tsid'
          },
          {
            op: 'remove',
            path: '/attachment_size_max'
          }
        ]
      });
    } else if (serviceType === 'FAX_INBOUND') {
      await acsAPI.patchAccountServiceAttribute({
        accountId,
        accountServiceId,
        payload: [
          {
            op: 'remove',
            path: '/artifact_retention_days'
          },
          {
            op: 'remove',
            path: '/artifact_storage_enabled'
          },
          {
            op: 'remove',
            path: '/csid'
          },
          {
            op: 'remove',
            path: '/default_file_type'
          },
          {
            op: 'remove',
            path: '/external_email_addresses'
          },
          {
            op: 'remove',
            path: '/ocr_output_format',
            value: 'TEXT'
          }
        ]
      });
    }
  }
  describe(`${endpoint}`, () => {

    describe('Validate SUCCESS', () => {

      it('C103659: when patch inbound service attribute with REPLACE operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['103659'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const { body: tsResponse } = await acsAPI.getAccountServcies({
          accountId
        });
        const filteredInBoundData = tsResponse.filter(stype => stype.type === 'FAX_INBOUND')
        if (!filteredInBoundData[0]) throw new Error('Provided service is missing FAX_INBOUND subscription');
        accountServiceId = filteredInBoundData[0].account_service_id
        sType = 'FAX_INBOUND'

        // WHEN
        const response = await acsAPI.patchAccountServiceAttribute({
          accountId,
          accountServiceId,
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

      it('C103657: when patch outbound service attribute with REPLACE operation (@smoke, @regression,  )', async function () {
        this.test.testRailIds = ['103657'];

        // GIVEN
        // FAX_OUTBOUND is a tenant-level service and is not returned by
        // /accounts/{id}/services, so resolve it via /tenants/{tenant_id}/services.
        const correlationId = faker.string.uuid();
        const { body: tsResponse } = await acsAPI.getTenantsServices
          ({
            tenantId
          });

        const filteredOutBoundData = tsResponse.filter(stype => stype.type === 'FAX_OUTBOUND')
        if (!filteredOutBoundData[0]) throw new Error('Provided service is missing FAX_OUTBOUND subscription');
        outboundTenantServiceId = filteredOutBoundData[0].tenant_service_id
        sType = 'FAX_OUTBOUND'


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
              value:30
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

      it('C103660: when patch service attribute in legacy way ( @regression,  )', async function () {
        this.test.testRailIds = ['103660'];

        // GIVEN
        // FAX_OUTBOUND is a tenant-level service and is not returned by
        // /accounts/{id}/services, so resolve it via /tenants/{tenant_id}/services.
        const correlationId = faker.string.uuid();
        const { body: tsResponse } = await acsAPI.getTenantsServices
          ({
            tenantId
          });
        const filteredOutBoundData = tsResponse.filter(stype => stype.type === 'FAX_OUTBOUND')
        if (!filteredOutBoundData[0]) throw new Error('Provided service is missing FAX_OUTBOUND subscription');
        outboundTenantServiceId = filteredOutBoundData[0].tenant_service_id
        sType = 'FAX_OUTBOUND'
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
        // Legacy PATCH on a tenant-level outbound service returns a tenant-service object.
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getTenantServiceResponseSchema);
      });
    });
  });
});
