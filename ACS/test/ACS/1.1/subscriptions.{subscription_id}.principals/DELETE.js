const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const deleteSubscriptionPrincipalResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.principals/DELETE');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId
describe('Remove a principal from a subscription', () => {
  const endpoint = 'DELETE /subscriptions/{subscription_id}/principals';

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
      it(`C58017: Should remove the principal from the subscription (@smoke, @regression)`, async function () {
        this.test.testRailIds = ['58017'];

        // GIVEN
        // create an account and outbound subscription for it
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        // create two principals and add them to the account
        const { body: { principal_id: principal1Id, name: principal1Name } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { principal_id: principal2Id, name: principal2Name } } = await acsAPI.putPrincipalShallowcopy();
        await Promise.all([principal1Id, principal2Id].map(principalId => acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        })));
        // assign both principals to the subscription
        await Promise.all([principal1Id, principal2Id].map(principalId => acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId,
          roles: ['USER']
        })));

        // WHEN
        // remove one of the principals from the subscription
        const response = await acsAPI.deleteSubscriptionPrincipal({
          subscriptionId,
          principalId: principal1Id
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body issue').to.be.jsonSchema(deleteSubscriptionPrincipalResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          subscription_id: subscriptionId,
          service_id: outboundServiceId,
          service_type: 'FAX_OUTBOUND',
          account_id: accountId
        });
        // only principal2 should remain being a subscriber
        expect(response.body.subscribers, 'Response.body.subscribers issue').to.not.containSubset([{
          principal_id: principal1Id, name: principal1Name
        }]);
        expect(response.body.subscribers, 'Response.body.subscribers issue').to.containSubset([{
          principal_id: principal2Id, name: principal2Name
        }]);

        // validate that only principal2 remains being assigned to the subscription
        // WHEN
        const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({
          subscriptionId
        });
        // THEN
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.have.lengthOf(1);
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.containSubset([{
          principal_id: principal2Id, name: principal2Name
        }]);
      });

      it(`C58046: Should update principal's "primary_outbound_subscription" attribute value with empty string (@smoke, @regression)`, async function () {
        this.test.testRailIds = ['58046'];

        // GIVEN
        // create an account and outbound subscription for it
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        // create a principal and add it to the account
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        // assign the principal to the subscription
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId
        });


        // WHEN
        const response = await acsAPI.deleteSubscriptionPrincipal({
          subscriptionId,
          principalId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body issue').to.be.jsonSchema(deleteSubscriptionPrincipalResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          subscription_id: subscriptionId,
          service_id: outboundServiceId,
          service_type: 'FAX_OUTBOUND',
          account_id: accountId
        });
        expect(response.body.subscribers, 'Response.body.subscribers issue').to.deep.equal([]);

        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.containSubset([{
          account_id: accountId
        }]);
        expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse.body.attributes issue').to.include({
          'primary_outbound_subscription': ''
        });
      });

      it(`C58051: Should update principal's "primary_outbound_subscription" attribute value with another fax_outbound subscription_id (@regression, )`, async function () {
        this.test.testRailIds = ['58051'];

        // GIVEN
        // create an account and outbound subscription for it
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        // create a principal and add it to the account
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        // assign the principal to the subscription
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId
        });
        // create another account and a subscription for it
        const { body: { account_id: anotherAccountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { subscription_id: anotherAccountSubscriptionId } } = await acsAPI.postSubscription({
          accountId: anotherAccountId,
          serviceId: outboundServiceId
        });
        // add the principal to another account, and assign it to another account subscription
        await acsAPI.postAccountPrincipal({
          accountId: anotherAccountId,
          principalId,
          roles: ['USER']
        });
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: anotherAccountSubscriptionId,
          principalId
        });

        // WHEN
        const response = await acsAPI.deleteSubscriptionPrincipal({
          subscriptionId,
          principalId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body issue').to.be.jsonSchema(deleteSubscriptionPrincipalResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          subscription_id: subscriptionId,
          service_id: outboundServiceId,
          service_type: 'FAX_OUTBOUND',
          account_id: accountId
        });
        expect(response.body.subscribers, 'Response.body.subscribers issue').to.deep.equal([]);

        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.containSubset([{
          account_id: accountId
        }]);
        expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse.body.attributes issue').to.include({
          'primary_outbound_subscription': anotherAccountSubscriptionId
        });
      });

      // ADDED DUE TO ECFAX-664
      it(`C83155: Should make status SUSPENDED for subscriptions  when remove all principals from subscription (@smoke, @regression)`, async function () {
        this.test.testRailIds = ['83155'];

        // GIVEN
        // create an account and outbound subscription for it
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        // create two principals and add them to the account
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        // assign both principals to the subscription
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId,
          entitlements: ['CREATE']
        });

        // WHEN
        // remove one of the principals from the subscription
        const response = await acsAPI.deleteSubscriptionPrincipal({
          subscriptionId,
          principalId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body issue').to.be.jsonSchema(deleteSubscriptionPrincipalResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          subscription_id: subscriptionId,
          service_id: outboundServiceId,
          status: "SUSPENDED",
          service_type: 'FAX_OUTBOUND',
          account_id: accountId
        });
      });
    });

    describe('Validate ERROR message', () => {
      it('C58052: Should return 404 ERROR if provided subscription_id does not exist (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['58052'];

        // GIVEN
        const subscriptionId = '11111111-1111-1111-1111-111111111111';
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.deleteSubscriptionPrincipal({
          subscriptionId,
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

      it('C58121: Should return 404 ERROR if provided principal_id does not exist (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['58121'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.deleteSubscriptionPrincipal({
          subscriptionId,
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
