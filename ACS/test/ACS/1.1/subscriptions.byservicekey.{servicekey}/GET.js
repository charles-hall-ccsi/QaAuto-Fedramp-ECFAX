const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getSubscriptionByServicekeyResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.byservicekey.{servicekey}/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let inboundServiceId
let outboundServiceId

describe('Retrieve a subscription by its servicekey', () => {
  const endpoint = 'GET /subscriptions/byservicekey/{servicekey}';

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
      it('C58065: Should retrieve inbound subscription by its servicekey (@smoke, @regression)', async function () {
        this.test.testRailIds = ['58065'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId, servicekey } } = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getSubscriptionByServiceKey({
          servicekey,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getSubscriptionByServicekeyResponseSchema);
        expect(response.body, 'Response.body issue').to.include({ subscription_id: subscriptionId });
      });

      it('C58066: Should retrieve outbound subscription by its servicekey (@smoke, @regression)', async function () {
        this.test.testRailIds = ['58066'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId, servicekey } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });

        // WHEN
        const response = await acsAPI.getSubscriptionByServiceKey({
          servicekey
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getSubscriptionByServicekeyResponseSchema);
        expect(response.body, 'Response.body issue').to.include({ subscription_id: subscriptionId });
      });
    });

    describe('Validate ERROR message', () => {
      it('C58072: Should return 404 ERROR if provided servicekey does not exist (@regression,)', async function () {
        this.test.testRailIds = ['58072'];

        // GIVEN
        const servicekey = '999999999';

        // WHEN
        const response = await acsAPI.getSubscriptionByServiceKey({
          servicekey,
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
    });
  });
});
