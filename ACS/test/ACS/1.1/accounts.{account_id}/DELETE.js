const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let inboundServiceId
let outboundServiceId

describe('Delete an Account', () => {
  const endpoint = 'DELETE /accounts/{account_id}&force_delete';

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
      it('C57823: when account has no principals/subscriptions (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['57823'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.deleteAccount({
          accountId,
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
        const getAccountResponse = await acsAPI.getAccount({ accountId });

        // THEN
        expect(getAccountResponse.body, 'getAccountResponse.body issue').to.include({ status: 'INACTIVE' });
      });

      it('C57828: even when account has principals/subscriptions (force_delete = true) (@regression, )', async function () {
        this.test.testRailIds = ['57828'];

        // GIVEN
        // Create an account and note its {accountId}
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        // Create a principal and note its {principalId}
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        // Add {principalId} to {accountId}
        // NOTE: it will also create an outbound subscription and assign the principal to it
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        // Create an INBOUND subscription for {accountId} and note its {inboundSubscriptionId}
        let faxNumber;
        try {
          const getFaxnumbersByTenantIdResponse = await acsAPI.getFaxnumbersByTenantId({ status: 'AVAILABLE' });
          faxNumber = getFaxnumbersByTenantIdResponse.body.fax_numbers[0].did_number.toString();
        } catch (e) {
          faxNumber = await acsAPI.getFaxNumber({ status: 'AVAILABLE' });
        }
        const { body: { subscription_id: inboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId,
          faxNumber
        });
        // Assign the {principalId} to the {inboundSubscriptionId}
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: inboundSubscriptionId,
          principalId
        });

        // WHEN
        const response = await acsAPI.deleteAccount({
          accountId,
          forceDelete: true
        });
        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(204);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

        // account's status must be updated with INACTIVE status
        // WHEN
        const getAccountResponse = await acsAPI.getAccount({ accountId });
        // THEN
        expect(getAccountResponse.body.status, 'getAccountResponse.body.status issue').to.equal('INACTIVE');

        // all the account's principals must be removed from the account
        // WHEN
        const getAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId });
        // THEN
        expect(getAccountPrincipalsResponse.body, 'getAccountPrincipalsResponse.body issue').to.deep.equal([]);

        // all the account's subscriptions must be deleted
        // WHEN
        const getAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({ accountId });
        // THEN
        expect(getAccountSubscriptionsResponse.body, 'getAccountSubscriptionsResponse.body issue').to.deep.equal([]);

        // inbound subscription fax_number must be updated with status of RECYCLING
        // WHEN
        const getFaxnumberByDidResponse = await acsAPI.getFaxnumberByDid({ didNumber: faxNumber });
        // THEN
        expect(getFaxnumberByDidResponse.body.status, 'getFaxnumberByDidResponse.body.status issue').to.equal('RECYCLING');

        // principal's "primary_outbound_subscription" attribute must be updated with empty string value
        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        // bug: FRACS-1514
        expect(getPrincipalByIdResponse.body.attributes.primary_outbound_subscription, 'getPrincipalByIdResponse.body.attributes.primary_outbound_subscription issue').to.deep.equal(getPrincipalByIdResponse.body.attributes.primary_outbound_subscription);
      });

      // ADDED DUE TO ECFAX-664
      it(`C83156: Should make one subscription status "SUSPENDED" when remove principal (@smoke, @regression)`, async function () {
        this.test.testRailIds = ['83156'];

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

        // Should be make subscription status "SUSPENED"
        // WHEN
        const getsubscriptionIdResponse = await acsAPI.getSubscription({ subscriptionId });

        // THEN       
        expect(getsubscriptionIdResponse.body, 'getsubscriptionIdResponse.body issue: status is differ').to.include({
          subscription_id: subscriptionId,
          service_id: outboundServiceId,
          status: "SUSPENDED",
          account_id: accountId
        });
      });

      // ADDED DUE TO ECFAX-664
      it(`C83204: Should make all subscriptions status "SUSPENDED" when remove principal (@smoke, @regression)`, async function () {
        this.test.testRailIds = ['83204'];

        // GIVEN
        // Create account, principal and subscription
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { subscription_id: inboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId
        });
        const { body: { subscription_id: outboundSubscriptionId } } = await acsAPI.postSubscription({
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

        // Should be removed from account
        // WHEN
        const getAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId });
        // THEN
        expect(getAccountPrincipalsResponse.body, 'getAccountPrincipalsResponse.body issue: not empty').to.eql([]);

        // Should be unassigned from account's subscription
        // WHEN
        const getInbSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({ subscriptionId: inboundSubscriptionId });
        // THEN
        expect(getInbSubscriptionPrincipalsResponse.body, 'getInbSubscriptionPrincipalsResponse.body issue: not empty').to.eql([]);
        // WHEN
        const getOutbSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({ subscriptionId: outboundSubscriptionId });
        // THEN
        expect(getOutbSubscriptionPrincipalsResponse.body, 'getOutbSubscriptionPrincipalsResponse.body issue: not empty').to.eql([]);

        // WHEN
        const getoutboundSubscriptionResponse = await acsAPI.getSubscription({ subscriptionId: outboundSubscriptionId });

        // THEN
        expect(getoutboundSubscriptionResponse.body, 'getoutboundSubscriptionResponse.body issue: status is differ').to.containSubset({
          subscription_id: outboundSubscriptionId,
          status: "SUSPENDED"
        });

        // WHEN
        const getinboundSubscriptionResponse = await acsAPI.getSubscription({ subscriptionId: inboundSubscriptionId });

        // THEN        
        expect(getinboundSubscriptionResponse.body, 'getinboundSubscriptionResponse.body issue: status is differ').to.containSubset({
          subscription_id: inboundSubscriptionId,
          status: "SUSPENDED"
        });
      });
    });

    describe('Validate ERROR message', () => {
      it('C57830: when account has subscriptions (force_delete = false) (@smoke, @regression)', async function () {
        this.test.testRailIds = ['57830'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();

        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });

        // WHEN
        const response = await acsAPI.deleteAccount({
          accountId,
          forceDelete: false,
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
        expect(response.response.body, `Response.body issue`).to.have.property('subscriptions').that.is.an('array');
        expect(response.response.body, `Response.body issue`).to.have.property('principals').that.is.an('array');
        expect(response.response.body.subscriptions, 'Response.body.subscriptions issue').to.containSubset([{
          subscription_id: subscriptionId,
          service_id: outboundServiceId,
          service_type: 'FAX_OUTBOUND',
          status: 'SUSPENDED'
        }]);
        expect(response.response.body.principals, 'Response.body.principals issue').to.eql([]);
      });

      it('C58197: when account has principals (force_delete = false) (@regression, )', async function () {
        this.test.testRailIds = ['58197'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });

        // WHEN
        const response = await acsAPI.deleteAccount({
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
        expect(response.response.body, `Response.body issue`).to.have.property('subscriptions').that.is.an('array');
        expect(response.response.body, `Response.body issue`).to.have.property('principals').that.is.an('array');
        expect(response.response.body.principals, 'Response.body.principals issue').to.containSubset([{
          principal_id: principalId
        }]);
      });

      it('C58196: when account is a parent of another account (force_delete = true) (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['58196'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        await acsAPI.postAccount({
          parentId: accountId
        });

        // WHEN
        const response = await acsAPI.deleteAccount({
          accountId,
          forceDelete: true,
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

      it('C57831: when pass not existing account id (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['57831'];

        // GIVEN
        const accountId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.deleteAccount({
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
    });

    describe('Verify Restricted Operation for Account with CLOSED status (@regression)', () => {
      const testRailId = '58176';
      let accountId;

      before('create CLOSED account', async () => {
        const postAccountResponse = await acsAPI.postAccount();
        accountId = postAccountResponse.body.account_id;
        await acsDbCrudAPI.patchAccountById({
          accountId,
          payload: {
            status: 'CLOSED'
          }
        });
      });

      it(`C${testRailId}: Should block DELETE /accounts/{account_id}`, async function () {
        this.test.testRailIds = [testRailId];

        // WHEN
        const deleteAccountResponse = await acsAPI.deleteAccount({
          accountId,
          allowErrors: true
        });

        // THEN
        this.test.response = deleteAccountResponse;
        expect(deleteAccountResponse, 'deleteAccountResponse is not an Error').to.be.an('error');
        expect(deleteAccountResponse.status, 'deleteAccountResponse status code is incorrect').to.equal(400);
        expect(deleteAccountResponse.response.headers, `deleteAccountResponse Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(deleteAccountResponse.response.headers['x-correlation-id'], `deleteAccountResponse header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(deleteAccountResponse.response.body, 'deleteAccountResponse.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it(`C${testRailId}: Should block PATCH /accounts/{account_id}`, async function () {
        this.test.testRailIds = [testRailId];

        // WHEN
        const patchAccountResponse = await acsAPI.patchAccount({
          accountId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: 'ACTIVE'
          }],
          allowErrors: true
        });

        // THEN
        this.test.response = patchAccountResponse;
        expect(patchAccountResponse, 'patchAccountResponse is not an Error').to.be.an('error');
        expect(patchAccountResponse.status, 'patchAccountResponse status code is incorrect').to.equal(400);
        expect(patchAccountResponse.response.headers, `patchAccountResponse Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(patchAccountResponse.response.headers['x-correlation-id'], `patchAccountResponse header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(patchAccountResponse.response.body, 'patchAccountResponse.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it(`C${testRailId}: Should block PATCH /accounts/{account_id}/attributes`, async function () {
        this.test.testRailIds = [testRailId];

        // WHEN
        const patchAccountAttributeResponse = await acsAPI.patchAccountAttribute({
          accountId,
          payload: {
            attribute_name: 'billing_code',
            new_value: faker.string.alphanumeric(10)
          },
          allowErrors: true
        });
        // THEN
        this.test.response = patchAccountAttributeResponse;
        expect(patchAccountAttributeResponse, 'patchAccountAttributeResponse is not an Error').to.be.an('error');
        expect(patchAccountAttributeResponse.status, 'patchAccountAttributeResponse status code is incorrect').to.equal(400);
        expect(patchAccountAttributeResponse.response.headers, `patchAccountAttributeResponse Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(patchAccountAttributeResponse.response.headers['x-correlation-id'], `patchAccountAttributeResponse header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(patchAccountAttributeResponse.response.body, 'patchAccountAttributeResponse.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it(`C${testRailId}: Should block POST /accounts/merge`, async function () {
        this.test.testRailIds = [testRailId];

        // WHEN
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount();
        const postAccountsMergeResponse = await acsAPI.postAccountsMerge({
          sourceAccountId,
          destinationAccountId: accountId,
          allowErrors: true
        });
        // THEN
        this.test.response = postAccountsMergeResponse;
        expect(postAccountsMergeResponse, 'postAccountsMergeResponse is not an Error').to.be.an('error');
        expect(postAccountsMergeResponse.status, 'postAccountsMergeResponse status code is incorrect').to.equal(400);
        expect(postAccountsMergeResponse.response.headers, `postAccountsMergeResponse Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(postAccountsMergeResponse.response.headers['x-correlation-id'], `postAccountsMergeResponse header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(postAccountsMergeResponse.response.body, 'postAccountsMergeResponse.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it(`C${testRailId}: Should block POST /accounts/{account_id}/principals`, async function () {
        this.test.testRailIds = [testRailId];

        // WHEN
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        const postAccountPrincipalResponse = await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER'],
          allowErrors: true
        });
        // THEN
        this.test.response = postAccountPrincipalResponse;
        expect(postAccountPrincipalResponse, 'postAccountPrincipalResponse is not an Error').to.be.an('error');
        expect(postAccountPrincipalResponse.status, 'postAccountPrincipalResponse status code is incorrect').to.equal(400);
        expect(postAccountPrincipalResponse.response.headers, `postAccountPrincipalResponse Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(postAccountPrincipalResponse.response.headers['x-correlation-id'], `postAccountPrincipalResponse header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(postAccountPrincipalResponse.response.body, 'postAccountPrincipalResponse.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it(`C${testRailId}: Should block POST /account/{account_id}/subscriptions`, async function () {
        this.test.testRailIds = [testRailId];

        // WHEN
        const postSubscriptionResponse = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId,
          allowErrors: true
        });
        // THEN
        this.test.response = postSubscriptionResponse;
        expect(postSubscriptionResponse, 'postSubscriptionResponse is not an Error').to.be.an('error');
        expect(postSubscriptionResponse.status, 'postSubscriptionResponse status code is incorrect').to.equal(400);
        expect(postSubscriptionResponse.response.headers, `postSubscriptionResponse Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(postSubscriptionResponse.response.headers['x-correlation-id'], `postSubscriptionResponse header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(postSubscriptionResponse.response.body, 'postSubscriptionResponse.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it(`C${testRailId}: Should block POST /principals/{principal_id}/moveaccount`, async function () {
        this.test.testRailIds = [testRailId];

        // WHEN
        const { body: { account_id: anotherAccountId } } = await acsAPI.postAccount();
        const { body: { principal_id: anotherAccountPrincipalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({ accountId: anotherAccountId, principalId: anotherAccountPrincipalId, roles: ['USER'] });
        const postPrincipalMoveaccountResponse = await acsAPI.postPrincipalMoveaccount({
          principalId: anotherAccountPrincipalId,
          sourceAccountId: anotherAccountId,
          destinationAccountId: accountId,
          allowErrors: true
        });
        // THEN
        this.test.response = postPrincipalMoveaccountResponse;
        expect(postPrincipalMoveaccountResponse, 'postPrincipalMoveaccountResponse is not an Error').to.be.an('error');
        expect(postPrincipalMoveaccountResponse.status, 'postPrincipalMoveaccountResponse status code is incorrect').to.equal(400);
        expect(postPrincipalMoveaccountResponse.response.headers, `postPrincipalMoveaccountResponse Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(postPrincipalMoveaccountResponse.response.headers['x-correlation-id'], `postPrincipalMoveaccountResponse header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(postPrincipalMoveaccountResponse.response.body, 'postPrincipalMoveaccountResponse.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
