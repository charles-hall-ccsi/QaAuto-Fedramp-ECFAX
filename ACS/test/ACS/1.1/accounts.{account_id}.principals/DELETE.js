const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

// const moose = require('../../../../helpers/jwt')

let outboundServiceId
let inboundServiceId

describe('Remove a principal from an account', () => {
  const endpoint = 'DELETE /accounts/{account_id}/principals';

  before('set latest data from config file', async () => {
    outboundServiceId = config.get('account_details.outbound_service_id');
    inboundServiceId = config.get('account_details.inbound_service_id');
  });

  after('delete created test data', async () => {
    // Delete subscriptions via API first (cascades faxnumber cleanup and principal_subscription removal)
    for (const subscriptionId of acsAPI.created_subscription_ids) {
      // eslint-disable-next-line no-await-in-loop
      try { await acsAPI.deleteSubscription({ subscriptionId, allowErrors: true }); } catch (e) { /* already deleted */ }
    }
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);
    // Reset all fax numbers used by subscriptions during this run back to AVAILABLE
    await acsAPI.resetUsedFaxnumbers();
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it(`C60118: when a principal is not subscribed to any subscription (@smoke, @regression,)`, async function () {
        this.test.testRailIds = ['60118'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.deleteAccountPrincipal({
          accountId,
          principalId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(204);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);

        // WHEN
        const getAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId });
        // THEN
        expect(getAccountPrincipalsResponse.body, 'getAccountPrincipalsResponse.body issue: not empty').to.eql([]);
      });

      it(`C60119: when a principal is subscribed to one subscription (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['60119'];

        // GIVEN
        // Create account, principal and subscription
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        // Add the principal to the account
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        // assign the principal to both subscriptions
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId,
          entitlements: ['CREATE', 'READ', 'UPDATE', 'DELETE']
        });
        // Add principal to another account/subscription
        const { body: { account_id: accountId2 } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { subscription_id: anotherAccountSubscriptionId } } = await acsAPI.postSubscription({
          accountId: accountId2,
          serviceId: outboundServiceId
        });
        await acsAPI.postAccountPrincipal({
          accountId: accountId2,
          principalId,
          roles: ['USER']
        });
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: anotherAccountSubscriptionId,
          principalId,
          entitlements: ['CREATE', 'READ', 'UPDATE', 'DELETE']
        });

        // WHEN
        const response = await acsAPI.deleteAccountPrincipal({
          accountId,
          principalId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(204);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

        // Should be removed from account
        // WHEN
        const getAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId });
        // THEN
        expect(getAccountPrincipalsResponse.body, 'getAccountPrincipalsResponse.body issue: not empty').to.eql([]);

        // Should be unassigned from account's subscription
        // WHEN
        const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({ subscriptionId });
        // THEN
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue: not empty').to.eql([]);

        // Should remain being added to the second account
        // WHEN
        const getAnotherAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId: accountId2 });
        // THEN
        expect(getAnotherAccountPrincipalsResponse.body, 'getAnotherAccountPrincipalsResponse.body issue: principal is missing').to.containSubset([{
          principal_id: principalId
        }]);

        // Should remain being assigned to another account's subscription
        // WHEN
        const getAnotherAccountSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({ subscriptionId: anotherAccountSubscriptionId });
        // THEN
        expect(getAnotherAccountSubscriptionPrincipalsResponse.body, 'getAnotherAccountSubscriptionPrincipalsResponse.body issue: principal is missing').to.containSubset([{
          principal_id: principalId
        }]);

        // principal's "primary_outbound_subscription" attribute must be updated with new subscription_id value
        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        // bug: FRACS-1308
        expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse.body.attributes issue: "primary_outbound_subscription" value is incorrect').to.include({
          primary_outbound_subscription: anotherAccountSubscriptionId
        });
      });

      it(`C60120: when a principal is subscribed to multiple subscriptions (@@regression, )`, async function () {
        this.test.testRailIds = ['60120'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { subscription_id: inboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId
        });
        const { body: { subscription_id: outboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        // add the principal to the account
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        // assign the principal to both subscriptions
        await Promise.all([inboundSubscriptionId, outboundSubscriptionId].map(subscriptionId => acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId,
          entitlements: ['CREATE', 'READ', 'UPDATE', 'DELETE']
        })));

        // WHEN
        const response = await acsAPI.deleteAccountPrincipal({
          accountId,
          principalId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(204);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

        // WHEN
        const getAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId });
        // THEN
        expect(getAccountPrincipalsResponse.body, 'getAccountPrincipalsResponse.body issue: not empty').to.eql([]);

        // WHEN
        const getInbSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({ subscriptionId: inboundSubscriptionId });
        // THEN
        expect(getInbSubscriptionPrincipalsResponse.body, 'getInbSubscriptionPrincipalsResponse.body issue: not empty').to.eql([]);

        // WHEN
        const getOutbSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({ subscriptionId: outboundSubscriptionId });
        // THEN
        expect(getOutbSubscriptionPrincipalsResponse.body, 'getOutbSubscriptionPrincipalsResponse.body issue: not empty').to.eql([]);

        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        // bugs: FRACS-1308
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue: not empty').to.deep.equal([]);
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue: not empty').to.deep.equal([]);
        expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse.body.attributes issue: "primary_outbound_subscription" value is not empty').to.include({
          'primary_outbound_subscription': ''
        });
      });
    });

    describe('Validate ERROR message', () => {
      it('C57923: Should return 404 ERROR if provided account_id does not exist (@regression, )', async function () {
        this.test.testRailIds = ['57923'];

        // GIVEN
        const accountId = '11111111-1111-1111-1111-111111111111';
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.deleteAccountPrincipal({
          accountId,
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

      it('C57926: Should return 404 ERROR if provided principal_id does not exist (@regression, )', async function () {
        this.test.testRailIds = ['57926'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.deleteAccountPrincipal({
          accountId,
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

      it('C59440: Should return 404 ERROR if provided principal_id is not assigned to the account (@regression, )', async function () {
        this.test.testRailIds = ['59440'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();

        // WHEN
        const response = await acsAPI.deleteAccountPrincipal({
          accountId,
          principalId,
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

      it('C57929: Should return 400 ERROR if provided principal_id is not valid (random string or integer) (@regression, )', async function () {
        this.test.testRailIds = ['57929'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const principalId = faker.string.alphanumeric(10);

        // WHEN
        const response = await acsAPI.deleteAccountPrincipal({
          accountId,
          principalId,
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

      it('C57931: Should return 400 ERROR if provided account_id is not valid (random string or integer) (@regression,)', async function () {
        this.test.testRailIds = ['57931'];

        // GIVEN
        const accountId = faker.string.alphanumeric(10);
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.deleteAccountPrincipal({
          accountId,
          principalId: principalIdInvalid,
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
