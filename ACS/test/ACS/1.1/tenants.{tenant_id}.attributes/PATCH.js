const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const { config, addContext, expect, lodash: _, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const patchTenantAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/tenants.{tenant_id}.attributes/PATCH');
const getTenantAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/tenants.{tenant_id}.attributes/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
let tenantId

describe(`Update a generic attribute of a Tenant`, () => {
  const endpoint = 'PATCH /tenants/{tenant_id}/attributes';

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  })

  after('delete created test data', async () => {
    // Add Clean up data code here
    // await acsDbCrudAPI.deleteTenantsAndRelatedData(acsAPI.created_tenant_ids);
  });

  describe(`${endpoint}`, () => {

    describe('Validate SUCCESS', () => {
      context('When update string type attributes', () => {
        [
          {
            attributeName: 'date_format',
            newValue: 'mm/dd/yyyy'
          },
          {
            attributeName: 'time_format',
            newValue: 'hh:MM:ss z'
          },
          {
            attributeName: 'datetime_format',
            newValue: 'dd/mm/yyyy hh:MM:ss z'
          }
        ].forEach(({ attributeName, newValue }) => {
          it(`C68082: attribute_name="${attributeName}" and new_value="${newValue}" (@regression)`, async function () {
            this.test.testRailIds = ['68082'];

            // GIVEN
            const correlationId = faker.string.uuid();

            // WHEN
            const response = await acsAPI.patchTenantAttribute({
              tenantId,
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
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchTenantAttributesResponseSchema);

            // WHEN
            const updatedTenant = await acsAPI.getTenant({ tenantId });
            // THEN
            expect(_.get(updatedTenant, `body.attributes.${attributeName}`), `updatedTenant.body.attributes.${attributeName} issue`).to.equal(newValue);
          });
        });
      });

      it(`C68132: When update stringList type attributes (@regression)`, async function () {
        this.test.testRailIds = ['68132'];

        // GIVEN      
        const attributeName = "email_domains";
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchTenantAttribute({
          tenantId,
          payload: {
            attribute_name: attributeName,
            new_value: []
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchTenantAttributesResponseSchema);

        // WHEN
        const updatedTenant = await acsAPI.getTenant({ tenantId });
        // THEN
        expect(_.get(updatedTenant, `body.attributes.${attributeName}`), `updatedTenant.body.attributes.${attributeName} issue`).to.be.an('array');
      });

      it(`C68133: When update Boolean type attributes (@regression)`, async function () {
        this.test.testRailIds = ['68133'];

        // GIVEN      
        const attributeName = "usage_report_enabled";
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchTenantAttribute({
          tenantId,
          payload: {
            attribute_name: attributeName,
            new_value: false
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchTenantAttributesResponseSchema);

        // WHEN
        const updatedTenant = await acsAPI.getTenant({ tenantId });
        // THEN
        expect(_.get(updatedTenant, `body.attributes.${attributeName}`), `updatedTenant.body.attributes.${attributeName} issue`).to.equal(false);
      });

      it('C101245: when patch string type attribute with REPLACE operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['101245'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchTenantAttribute({
          tenantId,
          payload: [
            {
              op: 'replace',
              path: '/date_format',
              value: 'dd/mm/yyy'
            },
            {
              op: 'replace',
              path: '/datetime_format',
              value: 'dd/mm/yyy hh:MM:ss z'
            },
            {
              op: 'replace',
              path: '/notification_email_from_address',
              value: 'noreply@ecfax.com'
            },
            {
              op: 'replace',
              path: '/notification_email_from_name',
              value: 'ecfax.com'
            },
            {
              op: 'replace',
              path: '/time_format',
              value: 'hh:MMM:ss z'
            },
            {
              op: 'replace',
              path: '/usage_report_bucket',
              value: 'usage'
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getTenantAttributesResponseSchema);
        expect(response.body, 'Response.body does NOT include "date_format" generic attribute').to.containSubset([
          { name: 'date_format', type: 'STRING', is_mutable: true, value_source_level: 'tenant' }
        ]);
      });

      it('C101246: when patch boolean type attribute with REPLACE operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['101246'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchTenantAttribute({
          tenantId,
          payload: [
            {
              op: 'replace',
              path: '/usage_report_enabled',
              value: true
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getTenantAttributesResponseSchema);
        expect(response.body, 'Response.body does NOT include "usage_report_enabled" generic attribute').to.containSubset([
          { name: 'usage_report_enabled', type: 'BOOLEAN', is_mutable: true, value_source_level: 'tenant' }
        ]);
      });

      it('C101247: when patch STRINGLIST type attribute with REPLACE operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['101247'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchTenantAttribute({
          tenantId,
          payload: [
            {
              op: 'replace',
              path: '/email_domains',
              value: ["ecfax.com", "ecfax1.com", "va.com"]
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getTenantAttributesResponseSchema);
        expect(response.body, 'Response.body does NOT include "usage_report_enabled" generic attribute').to.containSubset([
          { name: 'email_domains', type: 'STRINGLIST', is_mutable: true, value_source_level: 'tenant' }
        ]);
      });

      it('C101253: when patch attributes with remove operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['101253'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchTenantAttribute({
          tenantId,
          payload: [
            {
              op: 'remove',
              path: '/date_format'
            },
            {
              op: 'remove',
              path: '/datetime_format'
            },
            {
              op: 'remove',
              path: '/notification_email_from_address'
            },
            {
              op: 'remove',
              path: '/notification_email_from_name'
            },
            {
              op: 'remove',
              path: '/time_format'
            },
            {
              op: 'remove',
              path: '/usage_report_bucket'
            },
            {
              op: 'remove',
              path: '/usage_report_enabled'
            },
            {
              op: 'remove',
              path: '/email_domains'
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getTenantAttributesResponseSchema);
        expect(response.body, 'Response.body does match value "notification_email_from_name" generic attribute').to.containSubset([
          { name: 'notification_email_from_name', type: 'STRING', is_mutable: true, value_source_level: 'default' }
        ]);
        expect(response.body, 'Response.body does match value "email_domains" generic attribute').to.containSubset([
          { name: 'email_domains', type: 'STRINGLIST', is_mutable: true, value_source_level: 'default' }
        ]);
        expect(response.body, 'Response.body does match value "usage_report_enabled" generic attribute').to.containSubset([
          { name: 'usage_report_enabled', type: 'BOOLEAN', is_mutable: true, value_source_level: 'default' }
        ]);
      });

      it('C120102: when patch fax_back_enable attributes (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['120102'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchTenantAttribute({
          tenantId,
          payload: [
            {
             op: 'replace',
              path: '/fax_back_enabled',
              value: true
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getTenantAttributesResponseSchema);
        expect(response.body, 'Response.body does match value "fax_back_enabled" generic attribute').to.containSubset([
          { name: 'fax_back_enabled', type: 'BOOLEAN', is_mutable: true, value_source_level: 'default' }
        ]);
      });
    });

    describe('Validate Error', () => {
      context(`When provided value which not match data type of attribute (@regression)`, () => {
        [
          {
            attributeName: 'date_format',
            newValue: false
          },
          {
            attributeName: 'time_format',
            newValue: 123
          },
          {
            attributeName: 'datetime_format',
            newValue: true
          },
          {
            attributeName: 'email_domains',
            newValue: 'dd/mm/yyyy'
          },
          {
            attributeName: 'usage_report_enabled',
            newValue: 'string'
          }
        ].forEach(({ attributeName, newValue }) => {
          it(`C68134: attribute_name="${attributeName}" and new_value="${newValue}" (@regression)`, async function () {
            this.test.testRailIds = ['68134'];

            // GIVEN                  
            const correlationId = faker.string.uuid();

            // WHEN
            const response = await acsAPI.patchTenantAttribute({
              tenantId,
              payload: {
                attribute_name: attributeName,
                new_value: newValue
              },
              additionalHeaders: { 'X-Correlation-Id': correlationId },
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

      it('C101248: when patch string type attribute with invalid value (@regression)', async function () {
        this.test.testRailIds = ['101248'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchTenantAttribute({
          tenantId,
          payload: [
            {
              op: 'replace',
              path: '/date_format',
              value: ["dd/mm/yyy"]
            },
            {
              op: 'replace',
              path: '/datetime_format',
              value: 123
            },
            {
              op: 'replace',
              path: '/notification_email_from_address',
              value: true
            }
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId },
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

      it('C101249: when patch boolean type attribute with invalid value (@regression)', async function () {
        this.test.testRailIds = ['101249'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchTenantAttribute({
          tenantId,
          payload: [
            {
              op: 'replace',
              path: '/usage_report_enabled',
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

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C101250: when patch boolean type attribute with invalid value (@regression)', async function () {
        this.test.testRailIds = ['101250'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchTenantAttribute({
          tenantId,
          payload: [
            {
              op: 'replace',
              path: '/email_domains',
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

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      context(`When provided invalid value for email domain validate RegX (@regression)`, () => {
        [
          {
            newValue: ["@com"]
          },
          {
            newValue: ["123.123"]
          },
          {
            newValue: true
          },
          {
            newValue: ["127.0.0.1"]
          },
          {
            newValue: ["@.com"]
          }
        ].forEach(({ newValue }) => {
          it(`C101251: Patch with new_value="${newValue}" (@regression)`, async function () {
            this.test.testRailIds = ['101251'];

            // GIVEN
            const correlationId = faker.string.uuid();

            // WHEN
            const response = await acsAPI.patchTenantAttribute({
              tenantId,
              payload: [
                {
                  op: 'replace',
                  path: '/email_domains',
                  value: newValue
                }
              ],
              additionalHeaders: { 'X-Correlation-Id': correlationId },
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

      context(`When provided invalid value for notification_email_from_address validate RegX  (@smoke,@regression)`, () => {
        [
          {
            newValue: "user@ex..fax.com"
          },
          {
            newValue: "fax.com"
          },
          {
            newValue: "user@ex fax.com"
          }
        ].forEach(({ newValue }) => {
          it(`C101252: Patch with new_value="${newValue}" (@smoke,@regression)`, async function () {
            this.test.testRailIds = ['101252'];

            // GIVEN
            const correlationId = faker.string.uuid();

            // WHEN
            const response = await acsAPI.patchTenantAttribute({
              tenantId,
              payload: [
                {
                  op: 'replace',
                  path: '/email_domains',
                  value: newValue
                }
              ],
              additionalHeaders: { 'X-Correlation-Id': correlationId },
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
    });
  });
});
