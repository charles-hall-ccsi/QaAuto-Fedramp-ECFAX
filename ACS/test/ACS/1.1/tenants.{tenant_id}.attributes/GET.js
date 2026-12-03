const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
// const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getTenantAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/tenants.{tenant_id}.attributes/GET');

let tenantId

const acsAPI = new AcsAPI();
// const acsDbCrudAPI = new AcsDbCrudAPI();

describe(`Get Tenant's`, () => {
  const endpoint = 'GET /tenants';

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  })

  after('delete created test data', async () => {

    // Add Clean up data code here
    // await acsDbCrudAPI.deleteTenantsAndRelatedData(acsAPI.created_tenant_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C68384: When pass valid tenant_id  (@smoke, @regression)', async function () {
        this.test.testRailIds = ['68384'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getTenantAttribute({
          tenantId,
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
        expect(response.body, 'Response.body does NOT include "ocr_retention_period_days" generic attribute').to.containSubset([
          { name: 'date_format', type: 'STRING', is_mutable: true }
        ]);
        expect(response.body, 'Response.body does NOT include "time_format" generic attribute').to.containSubset([
          { name: 'time_format', type: 'STRING', is_mutable: true }
        ]);
        expect(response.body, 'Response.body does NOT include "datetime_format" generic attribute').to.containSubset([
          { name: 'datetime_format', type: 'STRING', is_mutable: true }
        ]);
        expect(response.body, 'Response.body does NOT include "org_level" generic attribute').to.containSubset([
          { name: 'email_domains', type: 'STRINGLIST', is_mutable: true }
        ]);
        expect(response.body, 'Response.body does NOT include "notification_email_from_address" generic attribute').to.containSubset([
          { name: 'notification_email_from_address', type: 'STRING', is_mutable: true }
        ]);
        expect(response.body, 'Response.body does NOT include "notification_email_from_name" generic attribute').to.containSubset([
          { name: 'notification_email_from_name', type: 'STRING', is_mutable: true }
        ]);
        expect(response.body, 'Response.body does NOT include "usage_report_bucket" generic attribute').to.containSubset([
          { name: 'usage_report_bucket', type: 'STRING', is_mutable: true }
        ]);
        expect(response.body, 'Response.body does NOT include "usage_report_bucket" generic attribute').to.containSubset([
          { name: 'usage_report_bucket', type: 'STRING', is_mutable: true }
        ]);
        expect(response.body, 'Response.body does NOT include "fax_back_enabled" generic attribute').to.containSubset([
          { name: 'fax_back_enabled', type: 'BOOLEAN', is_mutable: true }
        ]);
      });
    });
  });
});
