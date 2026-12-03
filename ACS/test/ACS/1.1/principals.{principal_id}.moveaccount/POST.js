const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker, lodash: { sampleSize } } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const postPrincipalMoveaccountResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/principals.{principal_id}.moveaccount/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId
let inboundServiceId

describe('Move a principal from one account to another', () => {
  const endpoint = 'POST /principals/{principal_id}/moveaccount';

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
      it(`C58075: Should also move subscriptions if they don't have other subscribers (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['58075'];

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
        // create a principal:
        const { body: { principal_id: principalId, name: principalName } } = await acsAPI.putPrincipalShallowcopy({ principalType: 'USER' });
        // add the principal to the source account:
        const roles = sampleSize(['USER', 'ACCOUNT_ADMIN', 'REPORT_VIEWER'], 1);
        await acsAPI.postAccountPrincipal({ accountId: sourceAccountId, principalId, roles });
        // assign the principal to the inbound subscription of the source account:
        const entitlements = ['CREATE', 'READ', 'UPDATE', 'DELETE'];
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: inboundSubscriptionId,
          principalId,
          entitlements
        });
        // assign the principal to the outbound subscription of the source account:
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: outboundSubscriptionId,
          principalId,
          entitlements
        });
        // create a destination account:
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.postPrincipalMoveaccount({
          principalId,
          sourceAccountId,
          destinationAccountId,
          moveSubscriptions: true,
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrincipalMoveaccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          principal_id: principalId,
          principal_name: principalName,
          source_account_id: sourceAccountId,
          destination_account_id: destinationAccountId
        });
        expect(response.body.subscriptions_moved, 'Response.body.subscriptions_moved issue').to.have.lengthOf(2);
        expect(response.body.subscriptions_moved, 'Response.body.subscriptions_moved issue').to.containSubset([
          { subscription_id: outboundSubscriptionId, service_type: 'FAX_OUTBOUND' },
          { subscription_id: inboundSubscriptionId, service_type: 'FAX_INBOUND' }
        ]);
        expect(response.body.subscriptions_not_moved, 'Response.body.subscriptions_not_moved issue').to.have.lengthOf(0);
        expect(response.body.subscriptions_not_moved, 'Response.body.subscriptions_not_moved issue').to.deep.equal([]);

        // validate the principal is removed from the source account
        // WHEN
        const getSourceAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({
          accountId: sourceAccountId
        });
        // THEN
        expect(getSourceAccountPrincipalsResponse.body, 'getSourceAccountPrincipalsResponse.body issue').to.deep.equal([]);

        // validate the principal is now added to the destination account
        // WHEN
        const getDestinationAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({
          accountId: destinationAccountId
        });
        // THEN
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.have.lengthOf(1);
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.containSubset([
          { principal_id: principalId, roles }
        ]);

        // validate the subscriptions are moved to the destination account
        // WHEN
        const getDestinationAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({
          accountId: destinationAccountId
        });
        // THEN
        expect(getDestinationAccountSubscriptionsResponse.body, 'getDestinationAccountSubscriptionsResponse.body issue').to.have.lengthOf(2);
        expect(getDestinationAccountSubscriptionsResponse.body, 'getDestinationAccountSubscriptionsResponse.body issue').to.containSubset([
          { subscription_id: inboundSubscriptionId },
          { subscription_id: outboundSubscriptionId }
        ]);

        // validate the principal remain assigned to the subscriptions
        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({
          principalId
        });
        // THEN
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.have.lengthOf(2);
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.containSubset([
          { subscription_id: inboundSubscriptionId, account_id: destinationAccountId, entitlements },
          { subscription_id: outboundSubscriptionId, account_id: destinationAccountId, entitlements }
        ]);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts array issue').to.have.lengthOf(1);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts array issue').to.containSubset([
          { account_id: destinationAccountId, roles }
        ]);
      });

      it(`C58079: Should NOT move subscriptions if they have other subscribers (@smoke, @regression )`, async function () {
        this.test.testRailIds = ['58079'];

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
        // create two principals:
        const { body: { principal_id: principal1Id } } = await acsAPI.putPrincipalShallowcopy({ principalType: 'USER' });
        const { body: { principal_id: principal2Id } } = await acsAPI.putPrincipalShallowcopy({ principalType: 'USER' });
        // add both principals to the source account:
        const roles = sampleSize(['USER', 'ACCOUNT_ADMIN', 'REPORT_VIEWER'], 1);
        await Promise.all([
          principal1Id,
          principal2Id
        ].map(principalId => acsAPI.postAccountPrincipal({
          accountId: sourceAccountId,
          principalId,
          roles
        })));
        // assign the principals to both subscriptions:
        const entitlements = ['CREATE', 'READ', 'UPDATE', 'DELETE'];
        await Promise.all([
          { principalId: principal1Id, subscriptionId: inboundSubscriptionId },
          { principalId: principal1Id, subscriptionId: outboundSubscriptionId },
          { principalId: principal2Id, subscriptionId: inboundSubscriptionId },
          { principalId: principal2Id, subscriptionId: outboundSubscriptionId }
        ].map(({ principalId, subscriptionId }) => acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId,
          entitlements
        })));
        // create a destination account:
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();

        // WHEN
        // bug: FRACS-1515
        const response = await acsAPI.postPrincipalMoveaccount({
          principalId: principal1Id,
          sourceAccountId,
          destinationAccountId,
          moveSubscriptions: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrincipalMoveaccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          principal_id: principal1Id,
          source_account_id: sourceAccountId,
          destination_account_id: destinationAccountId
        });
        expect(response.body.subscriptions_moved, 'Response.body.subscriptions_moved issue').to.have.lengthOf(0);
        expect(response.body.subscriptions_moved, 'Response.body.subscriptions_moved issue').to.deep.equal([]);
        expect(response.body.subscriptions_not_moved, 'Response.body.subscriptions_not_moved issue').to.have.lengthOf(2);
        expect(response.body.subscriptions_not_moved, 'Response.body.subscriptions_not_moved issue').to.containSubset([
          { subscription_id: outboundSubscriptionId, service_type: 'FAX_OUTBOUND' },
          { subscription_id: inboundSubscriptionId, service_type: 'FAX_INBOUND' }
        ]);

        // validate that only principal2 is still added to the source account
        // WHEN
        const getSourceAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId: sourceAccountId });
        // THEN
        expect(getSourceAccountPrincipalsResponse.body, 'getSourceAccountPrincipalsResponse.body issue').to.have.lengthOf(1);
        expect(getSourceAccountPrincipalsResponse.body, 'getSourceAccountPrincipalsResponse.body issue').to.containSubset([
          { principal_id: principal2Id }
        ]);

        // validate that the principal1 is now added to the destination account
        // WHEN
        const getDestinationAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId: destinationAccountId });
        // THEN
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.have.lengthOf(1);
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.containSubset([
          { principal_id: principal1Id }
        ]);

        // validate that the subscriptions are still owned by source account
        // WHEN
        const getSourceAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({ accountId: sourceAccountId });
        // THEN
        expect(getSourceAccountSubscriptionsResponse.body, 'getSourceAccountSubscriptionsResponse.body issue').to.have.lengthOf(2);
        expect(getSourceAccountSubscriptionsResponse.body, 'getSourceAccountSubscriptionsResponse.body issue').to.containSubset([
          { subscription_id: inboundSubscriptionId },
          { subscription_id: outboundSubscriptionId }
        ]);

        // validate that the principal1 is no longer assigned to any of {outboundSubscriptionId}, {inboundSubscriptionId}
        for (const subscriptionId of [inboundSubscriptionId, outboundSubscriptionId]) {
          // WHEN
          // eslint-disable-next-line no-await-in-loop
          const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({ subscriptionId });
          // THEN
          expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.have.lengthOf(1);
          expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.containSubset([
            { principal_id: principal2Id }
          ]);
        }

        // validate the principal entity relations
        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId: principal1Id });
        // THEN
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.not.containSubset([
          { subscription_id: inboundSubscriptionId },
          { subscription_id: outboundSubscriptionId }
        ]);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.have.lengthOf(1);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.containSubset([
          { account_id: destinationAccountId }
        ]);
      });

      it(`C58080: Should NOT move subscriptions if move_subscriptions property is set to FALSE (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['58080'];

        // GIVEN
        // create a source account:
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        // create a subscription for the source account:
        const { body: { subscription_id: outboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId: sourceAccountId,
          serviceId: outboundServiceId
        });
        // create a principal:
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        // add the principal to the source account:
        const roles = sampleSize(['USER', 'ACCOUNT_ADMIN', 'REPORT_VIEWER'], 1);
        await acsAPI.postAccountPrincipal({
          accountId: sourceAccountId,
          principalId,
          roles
        });
        // assign the principal to the subscription:
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: outboundSubscriptionId,
          principalId
        });
        // create a destination account:
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();

        // WHEN
        const response = await acsAPI.postPrincipalMoveaccount({
          principalId,
          sourceAccountId,
          destinationAccountId,
          moveSubscriptions: false
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrincipalMoveaccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          principal_id: principalId,
          source_account_id: sourceAccountId,
          destination_account_id: destinationAccountId
        });

        // validate that the principal is removed from the source account
        // WHEN
        const getSourceAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId: sourceAccountId });
        // THEN
        expect(getSourceAccountPrincipalsResponse.body, 'getSourceAccountPrincipalsResponse.body issue').to.have.lengthOf(0);

        // validate that the principal is now added to the destination account
        // WHEN
        const getDestinationAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId: destinationAccountId });
        // THEN
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.have.lengthOf(1);
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.containSubset([
          { principal_id: principalId }
        ]);

        // validate that the subscription is still owned by source account
        // WHEN
        const getSourceAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({ accountId: sourceAccountId });
        // THEN
        expect(getSourceAccountSubscriptionsResponse.body, 'getSourceAccountSubscriptionsResponse.body issue').to.have.lengthOf(1);
        expect(getSourceAccountSubscriptionsResponse.body, 'getSourceAccountSubscriptionsResponse.body issue').to.containSubset([
          { subscription_id: outboundSubscriptionId }
        ]);

        // validate that the principal is no longer assigned to {outboundSubscriptionId}
        // WHEN
        const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({ subscriptionId: outboundSubscriptionId });
        // THEN
        // bug: FRACS-1508
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.have.lengthOf(0);

        // validate the principal entity relations
        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.not.containSubset([
          { subscription_id: outboundSubscriptionId }
        ]);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.have.lengthOf(1);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.containSubset([
          { account_id: destinationAccountId }
        ]);
      });

      it(`C58103: Should NOT move subscriptions by default (@regression, )`, async function () {
        this.test.testRailIds = ['58103'];

        // GIVEN
        // create a source account:
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        // create a subscription for the source account:
        const { body: { subscription_id: outboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId: sourceAccountId,
          serviceId: outboundServiceId
        });
        // create a principal:
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        // add the principal to the source account:
        const roles = sampleSize(['USER', 'ACCOUNT_ADMIN', 'REPORT_VIEWER'], 1);
        await acsAPI.postAccountPrincipal({
          accountId: sourceAccountId,
          principalId,
          roles
        });
        // assign the principal to the subscription:
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: outboundSubscriptionId,
          principalId
        });
        // create a destination account:
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();

        // WHEN
        const response = await acsAPI.postPrincipalMoveaccount({
          principalId,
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrincipalMoveaccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          principal_id: principalId,
          source_account_id: sourceAccountId,
          destination_account_id: destinationAccountId
        });

        // validate that the principal is removed from the source account
        // WHEN
        const getSourceAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({
          accountId: sourceAccountId
        });
        // THEN
        expect(getSourceAccountPrincipalsResponse.body, 'getSourceAccountPrincipalsResponse.body issue').to.have.lengthOf(0);

        // validate that the principal is now added to the destination account
        // WHEN
        const getDestinationAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({
          accountId: destinationAccountId
        });
        // THEN
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.have.lengthOf(1);
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.containSubset([
          { principal_id: principalId }
        ]);

        // validate that the subscription is still owned by source account
        // WHEN
        const getSourceAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({
          accountId: sourceAccountId
        });
        // THEN
        expect(getSourceAccountSubscriptionsResponse.body, 'getSourceAccountSubscriptionsResponse.body issue').to.have.lengthOf(1);
        expect(getSourceAccountSubscriptionsResponse.body, 'getSourceAccountSubscriptionsResponse.body issue').to.containSubset([
          { subscription_id: outboundSubscriptionId }
        ]);

        // validate that the principal is no longer assigned to {outboundSubscriptionId}
        // WHEN
        const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({
          subscriptionId: outboundSubscriptionId
        });
        // THEN
        // bug: FRACS-1508
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.have.lengthOf(0);

        // validate the principal entity relations
        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({
          principalId
        });
        // THEN
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.not.containSubset([
          { subscription_id: outboundSubscriptionId }
        ]);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.have.lengthOf(1);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.containSubset([
          { account_id: destinationAccountId }
        ]);
      });

      ['INACTIVE', 'SUSPENDED'].forEach(destinationAccountStatus => {
        it(`C58104: Should still move principal even if destination account is ${destinationAccountStatus} (@regression, )`, async function () {
          this.test.testRailIds = ['58104'];

          // GIVEN
          // create a source account:
          const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount({
            createOutboundSubs: false
          });
          // create an outbound subscription for the source account:
          const { body: { subscription_id: outboundSubscriptionId } } = await acsAPI.postSubscription({
            accountId: sourceAccountId,
            serviceId: outboundServiceId
          });
          // create a principal:
          const { body: { principal_id: principalId, name: principalName } } = await acsAPI.putPrincipalShallowcopy({ principalType: 'USER' });
          // add the principal to the source account:
          const roles = sampleSize(['USER', 'ACCOUNT_ADMIN', 'REPORT_VIEWER'], 1);
          await acsAPI.postAccountPrincipal({ accountId: sourceAccountId, principalId, roles });
          // assign the principal to the subscription:
          await acsAPI.postSubscriptionPrincipal({
            subscriptionId: outboundSubscriptionId,
            principalId
          });
          // create a destination account:
          const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount({
            status: destinationAccountStatus
          });

          // WHEN
          const response = await acsAPI.postPrincipalMoveaccount({
            principalId,
            sourceAccountId,
            destinationAccountId,
            moveSubscriptions: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;
          // validate response:
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrincipalMoveaccountResponseSchema);
          expect(response.body, 'Response.body issue').to.containSubset({
            principal_id: principalId,
            principal_name: principalName,
            source_account_id: sourceAccountId,
            destination_account_id: destinationAccountId
          });
          expect(response.body.subscriptions_moved, 'Response.body.subscriptions_moved issue').to.have.lengthOf(1);
          expect(response.body.subscriptions_moved, 'Response.body.subscriptions_moved issue').to.containSubset([
            { subscription_id: outboundSubscriptionId, service_type: 'FAX_OUTBOUND' }
          ]);
          expect(response.body.subscriptions_not_moved, 'Response.body.subscriptions_not_moved issue').to.have.lengthOf(0);
          expect(response.body.subscriptions_not_moved, 'Response.body.subscriptions_not_moved issue').to.deep.equal([]);

          // validate the principal is removed from the source account
          // WHEN
          const getSourceAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({
            accountId: sourceAccountId
          });
          // THEN
          expect(getSourceAccountPrincipalsResponse.body, 'getSourceAccountPrincipalsResponse.body issue').to.deep.equal([]);

          // validate the principal is now added to the destination account
          // WHEN
          const getDestinationAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({
            accountId: destinationAccountId
          });
          // THEN
          expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.have.lengthOf(1);
          expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.containSubset([
            { principal_id: principalId, roles }
          ]);

          // validate the subscriptions are moved to the destination account
          // WHEN
          const getDestinationAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({
            accountId: destinationAccountId
          });
          // THEN
          expect(getDestinationAccountSubscriptionsResponse.body, 'getDestinationAccountSubscriptionsResponse.body issue').to.have.lengthOf(1);
          expect(getDestinationAccountSubscriptionsResponse.body, 'getDestinationAccountSubscriptionsResponse.body issue').to.containSubset([
            { subscription_id: outboundSubscriptionId }
          ]);

          // validate the principal remain assigned to the subscriptions
          // WHEN
          const getPrincipalByIdResponse = await acsAPI.getPrincipalById({
            principalId
          });
          // THEN
          expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.have.lengthOf(1);
          expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.containSubset([
            { subscription_id: outboundSubscriptionId }
          ]);
          expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.have.lengthOf(1);
          expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.containSubset([
            { account_id: destinationAccountId, roles }
          ]);
        });
      });

      it(`C58108: Should NOT touch the principal in other accounts (@regression, )`, async function () {
        this.test.testRailIds = ['58108'];

        // GIVEN
        // create a source account:
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        // create an outbound subscriptions for the source account:
        const { body: { subscription_id: sourceAccountSubscriptionId } } = await acsAPI.postSubscription({
          accountId: sourceAccountId,
          serviceId: outboundServiceId
        });
        // create a principal:
        const { body: { principal_id: principalId, name: principalName } } = await acsAPI.putPrincipalShallowcopy();
        // add the principal to the source account:
        const roles = sampleSize(['USER', 'ACCOUNT_ADMIN', 'REPORT_VIEWER'], 1);
        await acsAPI.postAccountPrincipal({
          accountId: sourceAccountId,
          principalId, roles
        });
        // assign the principal to the subscription:
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: sourceAccountSubscriptionId,
          principalId
        });
        // create a destination account:
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();
        // create another account
        const { body: { account_id: anotherAccountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        // create a subscription for the another account
        const { body: { subscription_id: anotherAccountSubscriptionId } } = await acsAPI.postSubscription({
          accountId: anotherAccountId,
          serviceId: outboundServiceId
        });
        // add the principal to the another account
        await acsAPI.postAccountPrincipal({
          accountId: anotherAccountId,
          principalId, roles
        });
        // assign the principal to another account subscription
        const anotherAccountSubscriptionEntitlements = sampleSize(['CREATE', 'READ', 'UPDATE', 'DELETE'], 2);
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: anotherAccountSubscriptionId,
          principalId,
          entitlements: anotherAccountSubscriptionEntitlements
        });

        // WHEN
        const response = await acsAPI.postPrincipalMoveaccount({
          principalId,
          sourceAccountId,
          destinationAccountId,
          moveSubscriptions: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrincipalMoveaccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          principal_id: principalId,
          principal_name: principalName,
          source_account_id: sourceAccountId,
          destination_account_id: destinationAccountId
        });
        expect(response.body.subscriptions_moved, 'Response.body.subscriptions_moved issue').to.have.lengthOf(1);
        expect(response.body.subscriptions_moved, 'Response.body.subscriptions_moved issue').to.containSubset([
          { subscription_id: sourceAccountSubscriptionId }
        ]);
        expect(response.body.subscriptions_not_moved, 'Response.body.subscriptions_not_moved issue').to.have.lengthOf(1);
        expect(response.body.subscriptions_not_moved, 'Response.body.subscriptions_not_moved issue').to.containSubset([
          { subscription_id: anotherAccountSubscriptionId }
        ]);

        // validate the principal is removed from the source account
        // WHEN
        const getSourceAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId: sourceAccountId });
        // THEN
        expect(getSourceAccountPrincipalsResponse.body, 'getSourceAccountPrincipalsResponse.body issue').to.deep.equal([]);

        // validate the principal is now added to the destination account
        // WHEN
        const getDestinationAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId: destinationAccountId });
        // THEN
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.have.lengthOf(1);
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.containSubset([
          { principal_id: principalId, roles }
        ]);

        // validate the principal is still added to the another account
        // WHEN
        const getAnotherAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId: anotherAccountId });
        // THEN
        expect(getAnotherAccountPrincipalsResponse.body, 'getAnotherAccountPrincipalsResponse.body issue').to.have.lengthOf(1);
        expect(getAnotherAccountPrincipalsResponse.body, 'getAnotherAccountPrincipalsResponse.body issue').to.containSubset([
          { principal_id: principalId, roles }
        ]);

        // validate that the source account subscription is moved to the destination account
        // WHEN
        const getDestinationAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({ accountId: destinationAccountId });
        // THEN
        expect(getDestinationAccountSubscriptionsResponse.body, 'getDestinationAccountSubscriptionsResponse.body issue').to.have.lengthOf(1);
        expect(getDestinationAccountSubscriptionsResponse.body, 'getDestinationAccountSubscriptionsResponse.body issue').to.containSubset([
          { subscription_id: sourceAccountSubscriptionId }
        ]);

        // validate that the another account subscription is not moved
        // WHEN
        const getAnotherAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({ accountId: anotherAccountId });
        // THEN
        expect(getAnotherAccountSubscriptionsResponse.body, 'getAnotherAccountSubscriptionsResponse.body issue').to.have.lengthOf(1);
        expect(getAnotherAccountSubscriptionsResponse.body, 'getAnotherAccountSubscriptionsResponse.body issue').to.containSubset([
          { subscription_id: anotherAccountSubscriptionId }
        ]);

        // validate the principal entity relations
        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.have.lengthOf(2);
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.containSubset([
          { subscription_id: sourceAccountSubscriptionId, account_id: destinationAccountId },
          { subscription_id: anotherAccountSubscriptionId, account_id: anotherAccountId, entitlements: anotherAccountSubscriptionEntitlements }
        ]);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.have.lengthOf(2);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.containSubset([
          { account_id: destinationAccountId, roles },
          { account_id: anotherAccountId, roles }
        ]);
      });

      //  PSRV-1313 bug 
      it(`C59470: Should NOT move subscriptions if they are INACTIVE (@p4_priority, @fixit)`, async function () {
        this.test.testRailIds = ['59470'];

        // GIVEN
        // create a source account:
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount();
        // create a subscription for the source account:
        const { body: { subscription_id: outboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId: sourceAccountId,
          serviceId: outboundServiceId
        });
        // create a principal:
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        // add the principal to the source account:
        const roles = sampleSize(['USER', 'ACCOUNT_ADMIN', 'REPORT_VIEWER'], 1);
        await acsAPI.postAccountPrincipal({
          accountId: sourceAccountId,
          principalId,
          roles
        });
        // assign the principal to the subscription:
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: outboundSubscriptionId,
          principalId
        });
        // update the subscription with INACTIVE status
        await acsAPI.patchSubscription({
          subscriptionId: outboundSubscriptionId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: 'INACTIVE'
          }]
        });
        // create a destination account:
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();

        // WHEN
        const response = await acsAPI.postPrincipalMoveaccount({
          principalId,
          sourceAccountId,
          destinationAccountId,
          moveSubscriptions: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrincipalMoveaccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          principal_id: principalId,
          source_account_id: sourceAccountId,
          destination_account_id: destinationAccountId
        });
        // bug: FRACS-1313
        expect(response.body.subscriptions_moved, 'Response.body.subscriptions_moved issue').to.have.lengthOf(0);
        expect(response.body.subscriptions_not_moved, 'Response.body.subscriptions_not_moved issue').to.have.lengthOf(1);
        expect(response.body.subscriptions_not_moved, 'Response.body.subscriptions_not_moved issue').to.containSubset([
          { subscription_id: outboundSubscriptionId }
        ]);

        // validate that the principal is removed from the source account
        // WHEN
        const getSourceAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({
          accountId: sourceAccountId
        });
        // THEN
        expect(getSourceAccountPrincipalsResponse.body, 'getSourceAccountPrincipalsResponse.body issue').to.have.lengthOf(0);

        // validate that the principal is now added to the destination account
        // WHEN
        const getDestinationAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({
          accountId: destinationAccountId
        });
        // THEN
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.have.lengthOf(1);
        expect(getDestinationAccountPrincipalsResponse.body, 'getDestinationAccountPrincipalsResponse.body issue').to.containSubset([
          { principal_id: principalId }
        ]);

        // validate that the subscription is still owned by source account
        // WHEN
        const getSourceAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({
          accountId: sourceAccountId
        });
        // THEN
        expect(getSourceAccountSubscriptionsResponse.body, 'getSourceAccountSubscriptionsResponse.body issue').to.have.lengthOf(1);
        expect(getSourceAccountSubscriptionsResponse.body, 'getSourceAccountSubscriptionsResponse.body issue').to.containSubset([
          { subscription_id: outboundSubscriptionId }
        ]);

        // validate that the principal is no longer assigned to {outboundSubscriptionId}
        // WHEN
        const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({
          subscriptionId: outboundSubscriptionId
        });
        // THEN
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.have.lengthOf(0);

        // validate the principal entity relations
        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({
          principalId
        });
        // THEN
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.not.containSubset([
          { subscription_id: outboundSubscriptionId }
        ]);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.have.lengthOf(1);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.containSubset([
          { account_id: destinationAccountId }
        ]);
      });
    });

    describe('Validate ERROR message', () => {
      it('C58106: Should return 400 ERROR if a principal is not added to source account (@regression, )', async function () {
        this.test.testRailIds = ['58106'];

        // GIVEN
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount();
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();

        // WHEN
        const response = await acsAPI.postPrincipalMoveaccount({
          principalId,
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

      it('C58107: Should return 404 ERROR if a principal does not exist (@regression, )', async function () {
        this.test.testRailIds = ['58107'];

        // GIVEN
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount();
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.postPrincipalMoveaccount({
          principalId: principalIdInvalid,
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

      it('C58109: Should return 404 error when "destination" account does not exist (@regression, )', async function () {
        this.test.testRailIds = ['58109'];

        // GIVEN
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount();
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({
          accountId: sourceAccountId,
          principalId,
          roles: ['USER']
        });
        const destinationAccountId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.postPrincipalMoveaccount({
          principalId,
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

      it('C58110: Should return 404 error when "source" account does not exist (@regression, )', async function () {
        this.test.testRailIds = ['58110'];

        // GIVEN
        const sourceAccountId = '11111111-1111-1111-1111-111111111111';
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();

        // WHEN
        const response = await acsAPI.postPrincipalMoveaccount({
          principalId,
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

      it('C58112: Should return 400 error when "source_account_id" is not provided (@regression, )', async function () {
        this.test.testRailIds = ['58112'];

        // GIVEN
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();

        // WHEN
        const response = await acsAPI.postPrincipalMoveaccount({
          principalId,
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

      it('C58111: Should return 400 error when "destination_account_id" is not provided (@regression, )', async function () {
        this.test.testRailIds = ['58111'];

        // GIVEN
        const { body: { account_id: sourceAccountId } } = await acsAPI.postAccount();
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({
          accountId: sourceAccountId,
          principalId,
          roles: ['USER']
        });

        // WHEN
        const response = await acsAPI.postPrincipalMoveaccount({
          principalId,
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
