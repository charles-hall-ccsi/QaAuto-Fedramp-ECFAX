const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker, lodash: { sampleSize } } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const postAccountsMergeResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.merge/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');


const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let outboundServiceId
let inboundServiceId



describe('Merge two accounts', () => {
  const endpoint = 'POST /accounts/merge';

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
      it('C58053: Should merge two accounts if their status is ACTIVE (@smoke, @regression,  )', async function one() {
        this.test.testRailIds = ['58053'];

        // GIVEN
        // create a source account:
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        // create inbound and outbound subscriptions for the source account:
        const { body: { subscription_id: outboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId: sourceAccountId,
          serviceId: outboundServiceId
        });        
        const { body: { subscription_id: inboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId: sourceAccountId,
          serviceId: inboundServiceId
        });
        // create USER and SERVICE principals:
        const { body: { principal_id: userPrincipalId } } = await acsAPI.putPrincipalShallowcopy({ principalType: 'USER' });
        const { body: { principal_id: servicePrincipalId } } = await acsAPI.putPrincipalShallowcopy({ principalType: 'SERVICE' });
        // add both principals to source account:
        const roles = sampleSize(['USER', 'ACCOUNT_ADMIN', 'REPORT_VIEWER'], 1);
        await Promise.all([userPrincipalId, servicePrincipalId].map(principalId => acsAPI.postAccountPrincipal({
          accountId: sourceAccountId,
          principalId,
          roles
        })));
        // assign both principals to the inbound subscription of the source account:
        const entitlements = ['CREATE', 'READ', 'UPDATE', 'DELETE'];
        await Promise.all([userPrincipalId, servicePrincipalId].map(principalId => acsAPI.postSubscriptionPrincipal({
          subscriptionId: inboundSubscriptionId,
          principalId,
          entitlements
        })));
        // assign both principals to the outbound subscription of the source account:
        await Promise.all([userPrincipalId, servicePrincipalId].map(principalId => acsAPI.postSubscriptionPrincipal({
          subscriptionId: outboundSubscriptionId,
          principalId,
          entitlements
        })));
        // create a destination account:
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.postAccountsMerge({
          sourceAccountId,
          destinationAccountId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountsMergeResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          source_account_id: sourceAccountId,
          destination_account_id: destinationAccountId
        });
        // should transfer both principals
        expect(response.body.principals_transferred, 'Response.body.principals_transferred issue').to.have.lengthOf(2);
        expect(response.body.principals_transferred, 'Response.body.principals_transferred issue').to.containSubset([
          { principal_id: userPrincipalId },
          { principal_id: servicePrincipalId }
        ]);
        // should transfer both subscriptions
        expect(response.body.subscriptions_transferred, 'Response.body.subscriptions_transferred issue').to.have.lengthOf(2);
        expect(response.body.subscriptions_transferred, 'Response.body.subscriptions_transferred issue').to.containSubset([
          { subscription_id: inboundSubscriptionId },
          { subscription_id: outboundSubscriptionId }
        ]);

        // validate source account status is INACTIVE
        // WHEN
        const getSourceAccountResponse = await acsAPI.getAccount({ accountId: sourceAccountId });
        // THEN
        expect(getSourceAccountResponse.body.status, 'getSourceAccountResponse.body.status issue').to.equal('INACTIVE');

        // validate the principals are now added to the destination account
        // WHEN
        const getDestinationAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId: destinationAccountId });
        // THEN
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.have.lengthOf(2);
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.containSubset([
          { principal_id: userPrincipalId, roles },
          { principal_id: servicePrincipalId, roles }
        ]);

        // validate the subscriptions are moved to the destination account
        // WHEN
        const getDestinationAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({ accountId: destinationAccountId });
        // THEN
        expect(getDestinationAccountSubscriptionsResponse.body, 'getDestinationAccountSubscriptionsResponse.body issue').to.have.lengthOf(2);
        expect(getDestinationAccountSubscriptionsResponse.body, 'getDestinationAccountSubscriptionsResponse.body issue').to.containSubset([
          { subscription_id: inboundSubscriptionId },
          { subscription_id: outboundSubscriptionId }
        ]);

        // validate the principals remain assigned to the subscriptions
        for (const subscriptionId of [inboundSubscriptionId, outboundSubscriptionId]) {
          // WHEN
          // eslint-disable-next-line no-await-in-loop
          const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({ subscriptionId });
          // THEN
          expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.have.lengthOf(2);
          expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.containSubset([
            { principal_id: userPrincipalId, entitlements },
            { principal_id: servicePrincipalId, entitlements }
          ]);
        }
      });

      it('C58059: Should move all principals and subscriptions regardless of their status (@smoke, @regression,  )', async function two() {
        this.test.testRailIds = ['58059'];

        // GIVEN
        // create a source account:
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        // create a subscription for the source account:
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId: sourceAccountId,
          serviceId: outboundServiceId
        });
        // create a principal:
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        // add the principal to source account:
        const roles = sampleSize(['USER', 'ACCOUNT_ADMIN', 'REPORT_VIEWER'], 2);
        await acsAPI.postAccountPrincipal({
          accountId: sourceAccountId,
          principalId,
          roles
        });
        // assign the principal to the subscription:
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId
        });
        // patch the subscription's status to SUSPENDED
        await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: 'SUSPENDED'
          }]
        });
        // create a destination account:
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();

        // WHEN
        const response = await acsAPI.postAccountsMerge({
          sourceAccountId,
          destinationAccountId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountsMergeResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          source_account_id: sourceAccountId,
          destination_account_id: destinationAccountId
        });
        expect(response.body.principals_transferred, 'Response.body.principals_transferred issue').to.have.lengthOf(1);
        expect(response.body.principals_transferred, 'Response.body.principals_transferred issue').to.containSubset([
          { principal_id: principalId }
        ]);
        expect(response.body.subscriptions_transferred, 'Response.body.subscriptions_transferred issue').to.have.lengthOf(1);
        expect(response.body.subscriptions_transferred, 'Response.body.subscriptions_transferred issue').to.containSubset([
          { subscription_id: subscriptionId }
        ]);

        // validate source account status is INACTIVE
        // WHEN
        const getSourceAccountResponse = await acsAPI.getAccount({ accountId: sourceAccountId });
        // THEN
        expect(getSourceAccountResponse.body.status, 'getSourceAccountResponse.body.status issue').to.equal('INACTIVE');

        // validate the principal is now added to the destination account
        // WHEN
        const getDestinationAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId: destinationAccountId });
        // THEN
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.have.lengthOf(1);
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.containSubset([
          { principal_id: principalId, roles }
        ]);

        // validate the subscription is moved to the destination account
        // WHEN
        const getDestinationAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({ accountId: destinationAccountId });
        // THEN
        expect(getDestinationAccountSubscriptionsResponse.body, 'getDestinationAccountSubscriptionsResponse.body issue').to.have.lengthOf(1);
        expect(getDestinationAccountSubscriptionsResponse.body, 'getDestinationAccountSubscriptionsResponse.body issue').to.containSubset([
          { subscription_id: subscriptionId, status: 'SUSPENDED' }
        ]);

        // validate the principal remain assigned to the subscription
        // WHEN
        const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({ subscriptionId });
        // THEN
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.have.lengthOf(1);
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.containSubset([
          { principal_id: principalId }
        ]);
      });
    });

    describe('Validate ERROR message', () => {
      it('C58067: Should return 400 error when "source" account has other than ACTIVE status (@regression)', async function three() {
        this.test.testRailIds = ['58067'];

        // GIVEN
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount();
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();
        await acsAPI.patchAccount({
          accountId: sourceAccountId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: 'INACTIVE'
          }]
        });

        // WHEN
        const response = await acsAPI.postAccountsMerge({
          sourceAccountId,
          destinationAccountId,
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

      it('C58068: Should return 400 error when "destination" account has other than ACTIVE status (@smoke, @regression, )', async function four() {
        this.test.testRailIds = ['58068'];

        // GIVEN
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount();
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();
        await acsAPI.patchAccount({
          accountId: destinationAccountId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: 'INACTIVE'
          }]
        });

        // WHEN
        const response = await acsAPI.postAccountsMerge({
          sourceAccountId,
          destinationAccountId,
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

      it('C58069: Should return 400 error when "destination" account is a child of "source" account (@regression)', async function five() {
        this.test.testRailIds = ['58069'];

        // GIVEN
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount();
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount({
          parentId: sourceAccountId
        });

        // WHEN
        const response = await acsAPI.postAccountsMerge({
          sourceAccountId,
          destinationAccountId,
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

      it('C58070: Should return 404 error when "destination" account does not exist (@regression)', async function six() {
        this.test.testRailIds = ['58070'];

        // GIVEN
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount();
        const destinationAccountId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.postAccountsMerge({
          sourceAccountId,
          destinationAccountId,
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

      it('C58071: Should return 404 error when "source" account does not exist (@regression)', async function seven() {
        this.test.testRailIds = ['58071'];

        // GIVEN
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();
        const sourceAccountId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.postAccountsMerge({
          sourceAccountId,
          destinationAccountId,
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

      it('C58073: Should return 400 error when "source_account_id" is not provided (@regression)', async function eight() {
        this.test.testRailIds = ['58073'];

        // GIVEN
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();

        // WHEN
        const response = await acsAPI.postAccountsMerge({
          destinationAccountId,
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

      it('C58074: Should return 400 error when "destination_account_id" is not provided (@regression)', async function nine() {
        this.test.testRailIds = ['58074'];

        // GIVEN
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount();

        // WHEN
        const response = await acsAPI.postAccountsMerge({
          sourceAccountId,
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
