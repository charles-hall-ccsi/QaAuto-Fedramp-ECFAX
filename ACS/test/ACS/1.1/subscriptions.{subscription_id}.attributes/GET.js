const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getSubscriptionAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.attributes/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId
let inboundServiceId

const SUBSCRIPTION_COMMON_ATTRIBUTES = [
  { name: 'brand', type: 'STRING' },
  { name: 'email_notifications_enabled', type: 'BOOLEAN', is_mutable: true },
  { name: 'external_email_addresses', type: 'STRINGLIST', is_mutable: true },
  { name: 'webhook_notifications_enabled', type: 'BOOLEAN', is_mutable: true },
  { name: 'webhook_data', type: 'JSON', is_mutable: true }
];

const SUBSCRIPTION_INBOUND_ATTRIBUTES = [
  { name: 'csid', type: 'STRING', is_mutable: true },
  { name: 'perform_ocr', type: 'BOOLEAN', is_mutable: true },
  { name: 'ocr_output_format', type: 'STRING', is_mutable: true },
  { name: 'artifact_retention_days', type: 'NUMERIC', is_mutable: true },
  { name: 'artifact_storage_enabled', type: 'BOOLEAN', is_mutable: true },
  { name: 'metadata_retention_days', type: 'NUMERIC', is_mutable: true },
  { name: 'ocr_retention_days', type: 'NUMERIC', is_mutable: true }
];

const SUBSCRIPTION_OUTBOUND_ATTRIBUTES = [
  // { name: 'allow_send_operations', type: 'BOOLEAN', is_mutable: true },
  { name: 'message_priority', type: 'NUMERIC', is_mutable: true },
  { name: 'max_retrycount_connect', type: 'NUMERIC', is_mutable: true },
  { name: 'max_retrycount_noconnect', type: 'NUMERIC', is_mutable: true },
  { name: 'max_retrycount_total', type: 'NUMERIC', is_mutable: true },
  { name: 'tsid', type: 'STRING', is_mutable: true },
  { name: 'artifact_retention_days', type: 'NUMERIC', is_mutable: true },
  { name: 'artifact_storage_enabled', type: 'BOOLEAN', is_mutable: true },
  { name: 'metadata_retention_days', type: 'NUMERIC', is_mutable: true },
  { name: 'attachment_size_max', type: 'NUMERIC', is_mutable: true }
];

describe(`List a subscription's generic attributes`, () => {
  const endpoint = 'GET /subscriptions/{subscription_id}/attributes';

  before('set latest data from config file', async () => {
    outboundServiceId = config.get('account_details.outbound_service_id');
    inboundServiceId = config.get('account_details.inbound_service_id');
  });

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);

    // Reset all fax numbers used by subscriptions during this run back to AVAILABLE
    await acsAPI.resetUsedFaxnumbers();
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      // Add 119466 to check newly added attachment_size_max attribut 
      it('C54590 , C119466: Should retrieve the list of OUTBOUND subscription generic attributes (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['54590', '119466'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getSubscriptionAttributes({
          subscriptionId,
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
        expect(response.body, 'Response.body issue with subscription common attributes').to.containSubset(SUBSCRIPTION_COMMON_ATTRIBUTES);
        expect(response.body, 'Response.body issue with subscription outbound attributes').to.containSubset(SUBSCRIPTION_OUTBOUND_ATTRIBUTES);
      });

      it('C60877: Should retrieve the list of INBOUND subscription generic attributes (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['60877'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId
        });

        // WHEN
        const response = await acsAPI.getSubscriptionAttributes({ subscriptionId });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed schema validation').to.be.jsonSchema(getSubscriptionAttributesResponseSchema);
        expect(response.body, 'Response.body issue with subscription common attributes').to.containSubset(SUBSCRIPTION_COMMON_ATTRIBUTES);
        expect(response.body, 'Response.body issue with subscription inbound attributes').to.containSubset(SUBSCRIPTION_INBOUND_ATTRIBUTES);
      });
    });

    describe('Validate ERROR message', () => {
      it('C54591: Should return 404 ERROR if subscription_id does not exist (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['54591'];

        // GIVEN
        const subscriptionId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.getSubscriptionAttributes({
          subscriptionId,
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

      it('C54876: Should return 400 ERROR if subscription_id is invalid (random string) (@regression, )', async function () {
        this.test.testRailIds = ['54876'];

        // GIVEN
        const subscriptionId = faker.string.alphanumeric(10);

        // WHEN
        const response = await acsAPI.getSubscriptionAttributes({
          subscriptionId,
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
