const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getAccountSubscriptionsResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.subscriptions/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');
// const moose = require('../../../../test/ACS/1.1/accounts/POST');
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId

describe('List all subscriptions owned by an account', () => {
  const endpoint = 'GET /accounts/{account_id}/subscriptions';

  before('set latest data from config file', async () => {
    outboundServiceId = config.get('account_details.outbound_service_id');
  });

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);

    // Reset all fax numbers used by subscriptions during this run back to AVAILABLE
    await acsAPI.resetUsedFaxnumbers();
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C57997: Should retrieve all subscriptions owned by an account (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['57997'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: activeSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        const { body: { subscription_id: inactiveSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        await acsAPI.patchSubscription({
          subscriptionId: inactiveSubscriptionId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: 'INACTIVE'
          }]
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAccountSubscriptions({
          accountId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountSubscriptionsResponseSchema);
        expect(response.body, 'Response.body issue').to.have.lengthOf(2);
        expect(response.body, 'Response.body issue').to.containSubset([
          { subscription_id: activeSubscriptionId, status: 'SUSPENDED' },
          { subscription_id: inactiveSubscriptionId, status: 'INACTIVE' }
        ]);
      });

      it('C57998: Should return empty array if account does not have any subscription (@regression)', async function () {
        this.test.testRailIds = ['57998'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();

        // WHEN
        const response = await acsAPI.getAccountSubscriptions({
          accountId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body issue').to.eql([]);
      });
    });

    describe('Validate ERROR message', () => {
      it('C58000: Should return 404 ERROR if provided "account_id" does not exist (@regression)', async function () {
        this.test.testRailIds = ['58000'];

        // GIVEN
        const accountId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.getAccountSubscriptions({
          accountId,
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

      it('C58001: Should return 400 ERROR if provided "account_id" value is invalid (not a uuid)  (@regression)', async function () {
        this.test.testRailIds = ['58001'];

        // GIVEN
        const accountId = faker.string.alphanumeric(10);

        // WHEN
        const response = await acsAPI.getAccountSubscriptions({
          accountId,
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
