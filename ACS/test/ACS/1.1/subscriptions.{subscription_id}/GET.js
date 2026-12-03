const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getSubscriptionResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
// const moose = require('../../../../helpers/jwt')

let outboundServiceId

describe('Retrieve a subscription by subscription_id', () => {
  const endpoint = 'GET /subscriptions/{subscription_id}';

  before('set latest data from config file', async () => {
    outboundServiceId = config.get('account_details.outbound_service_id');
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
      it('C54560: Should retrieve a subscription by its subscription_id (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['54560'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getSubscription({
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getSubscriptionResponseSchema);
        expect(response.body, 'Response.body issue').to.include({ subscription_id: subscriptionId });
      });
    });

    describe('Validate ERROR message', () => {
      it('C54562: Should return 404 ERROR if subscription_id does not exist (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['54562'];

        // GIVEN
        const subscriptionId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.getSubscription({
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

      it('C57618: Should return 400 ERROR if subscription_id is invalid (random string) (@regression, )', async function () {
        this.test.testRailIds = ['57618'];

        // GIVEN
        const subscriptionId = faker.string.alphanumeric(10);

        // WHEN
        const response = await acsAPI.getSubscription({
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
