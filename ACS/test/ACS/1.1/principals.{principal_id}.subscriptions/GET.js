const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getPrincipalSubscriptionsResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/principals.{principal_id}.subscriptions/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId
let inboundServiceId

describe(`Retrieve a principal's subscriptions`, () => {
  const endpoint = 'GET /principals/{principal_id}/subscriptions';

  before('set latest data from config file', async () => {
    outboundServiceId = config.get('account_details.outbound_service_id');
    inboundServiceId = config.get('account_details.inbound_service_id');
  });

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);

    // Reset all fax numbers used by subscriptions during this run back to AVAILABLE
    await acsAPI.resetUsedFaxnumbers();
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it(`C63316: when provide "principal_id" that is assigned to some subscriptions (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['63316'];

        // GIVEN
        // create an account
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        // create outbound and inbound subscription for the account
        const { body: { subscription_id: outboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        const { body: { subscription_id: inboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId
        });
        // create a principal
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        // add the principal to the account
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        // assign the principal to both subscriptions
        await Promise.all([outboundSubscriptionId, inboundSubscriptionId].map(subscriptionId => acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId
        })));
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getPrincipalSubscriptions({
          principalId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalSubscriptionsResponseSchema);
        expect(response.body, 'Response.body issue').to.have.lengthOf(2);
        expect(response.body, 'Response.body issue').to.containSubset([
          { subscription_id: outboundSubscriptionId },
          { subscription_id: inboundSubscriptionId }
        ]);
      });

      xit('C63318: should support pagination (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['63318'];

        // GIVEN
        // create an account
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        // create 3 subscription for the account
        const subscriptionIds = await Promise.all([...Array(3)].map(() => acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        }))).then(responses => responses.map(i => i.body.subscription_id));
        // create a principal
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        // add the principal to the account
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        // assign the principal to all 3 subscriptions
        await Promise.all(subscriptionIds.map(subscriptionId => acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId
        })));
        const firstPage = '0';

        // WHEN
        const response1 = await acsAPI.getPrincipalSubscriptions({
          principalId,
          page: firstPage,
          size: 2
        });

        // THEN
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response1.body (when page=1 and size=2)`,
          value: response1.body
        }];
        expect(response1.body, 'Response1.body issue').to.have.lengthOf(2);

        // WHEN
        const response2 = await acsAPI.getPrincipalSubscriptions({
          principalId,
          page: firstPage + 1,
          size: 2
        });

        // THEN
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response2.body (when page=2 and size=2)`,
          value: response2.body
        });
        expect(response2.body, 'Response2.body issue').to.have.lengthOf(1);

        expect([
          ...response1.body,
          ...response2.body
        ]).to.containSubset(subscriptionIds.map(subscriptionId => ({ subscription_id: subscriptionId })));
      });

      it(`C63319: should return empty list if the principal is not assigned to any subscription (@regression, )`, async function () {
        this.test.testRailIds = ['63319'];

        // GIVEN
        // create a principal
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();

        // WHEN
        const response = await acsAPI.getPrincipalSubscriptions({
          principalId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalSubscriptionsResponseSchema);
        expect(response.body, 'Response.body issue').to.deep.equal([]);
      });
    });

    describe('Validate ERROR message', () => {
      it('C63320: if provided "principal_id" does not exist (@regression, )', async function () {
        this.test.testRailIds = ['63320'];

        // GIVEN
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.getPrincipalSubscriptions({
          principalId: principalIdInvalid,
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
