const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const postSubscriptionPrincipalResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.principals/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId
let inboundServiceId

describe('Add a principal to a subscription', () => {
  const endpoint = 'POST /subscriptions/{subscription_id}/principals';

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
      context('when assign a principal to INBOUND Subscription', () => {
        const testRailId = '58003';
        let accountId;
        let subscriptionId;

        before('create an account and a subscription', async () => {
          const postAccountResponse = await acsAPI.postAccount({
            createOutboundSubs: false
          });
          accountId = postAccountResponse.body.account_id;
          const postSubscriptionResponse = await acsAPI.postSubscription({
            accountId,
            serviceId: inboundServiceId
          });
          subscriptionId = postSubscriptionResponse.body.subscription_id;
        });


        ['USER', 'SERVICE'].forEach(principalType => {
          it(`C${testRailId}: principal_type = ${principalType} (@smoke, @regression)`, async function () {
            this.test.testRailIds = [testRailId];

            // GIVEN
            const { body: { principal_id: principalId, name: principalName } } = await acsAPI.putPrincipalShallowcopy({
              principalType
            });
            // create another account and add the principal to it
            // NOTE: it will also assign the principal to outbound subscription of that account
            const { body: { account_id: anotherAccountId } } = await acsAPI.postAccount();
            await acsAPI.postAccountPrincipal({ accountId: anotherAccountId, principalId, roles: ['USER'] });
            // now add the principal to the destination account:
            await acsAPI.postAccountPrincipal({
              accountId,
              principalId,
              roles: ['USER']
            });
            // clean up the principal's "primary_outbound_subscription" attribute
            await acsAPI.patchPrincipalAttribute({
              principalId,
              payload: {
                attribute_name: 'primary_outbound_subscription',
                new_value: ''
              }
            });
            const payload = {
              principal_id: principalId,
              entitlements: ['CREATE', 'READ', 'UPDATE', 'DELETE']
            }
            const correlationId = faker.string.uuid();

            // WHEN
            const response = await acsAPI.postSubscriptionPrincipal({
              subscriptionId,
              payload,
              additionalHeaders: { 'X-Correlation-Id': correlationId }
            });
            addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
            this.test.capturedDataObjects = [{
              name: `"${endpoint}" response`,
              value: response
            }];

            // THEN
            // validate response:
            expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(201);
            expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not equal to one sent in the request`).to.equal(correlationId);
            expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(postSubscriptionPrincipalResponseSchema);
            expect(response.body.subscribers, `"${endpoint}" response body "subscribers" issue`).to.containSubset([{
              ...payload,
              name: principalName
            }]);

            // the subscription should now include {principalId} as a subscriber:
            // WHEN
            const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({
              subscriptionId
            });
            addContext(this, { title: `"getSubscriptionPrincipalsResponse" response`, value: obfuscateSensitiveData(getSubscriptionPrincipalsResponse) });
            this.test.capturedDataObjects.push({
              name: `"getSubscriptionPrincipalsResponse" response`,
              value: getSubscriptionPrincipalsResponse
            });
            // THEN
            expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.containSubset([{
              ...payload,
              name: principalName
            }]);

            // WHEN
            const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
            addContext(this, { title: `"getPrincipalByIdResponse" response`, value: obfuscateSensitiveData(getPrincipalByIdResponse) });
            this.test.capturedDataObjects.push({
              name: `"getPrincipalByIdResponse" response`,
              value: getPrincipalByIdResponse
            });
            // THEN
            // the principal's "primary_outbound_subscription" attribute must continue to be empty:
            expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse.body.attributes issue').to.include({
              'primary_outbound_subscription': ''
            });
            // the principal's "primary_inbound_subscription" attribute value must be equal to inbound {subscriptionId}:
            expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse.body.attributes issue').to.include({
              'primary_inbound_subscription': subscriptionId
            });
          });
        });
      });

      context('when assign a principal to OUTBOUND Subscription', () => {
        const testRailId = '58005';
        let accountId;
        let subscriptionId;

        before('create an account and a subscription', async () => {
          const postAccountResponse = await acsAPI.postAccount({
            createOutboundSubs: false
          });
          accountId = postAccountResponse.body.account_id;
          const postSubscriptionResponse = await acsAPI.postSubscription({
            accountId,
            serviceId: outboundServiceId
          });
          subscriptionId = postSubscriptionResponse.body.subscription_id;
        });


        ['USER', 'SERVICE'].forEach(principalType => {
          it(`C${testRailId}: principal_type = ${principalType} (@regression, )`, async function () {
            this.test.testRailIds = [testRailId];

            // GIVEN
            const { body: { principal_id: principalId, name: principalName } } = await acsAPI.putPrincipalShallowcopy({
              principalType
            });
            // create another account and add the principal to it
            // NOTE: it will also assign the principal to outbound subscription of that account
            const { body: { account_id: anotherAccountId } } = await acsAPI.postAccount();
            await acsAPI.postAccountPrincipal({ accountId: anotherAccountId, principalId, roles: ['USER'] });
            // now add the principal to the destination account:
            await acsAPI.postAccountPrincipal({
              accountId,
              principalId,
              roles: ['USER']
            });
            // clean up the principal's "primary_outbound_subscription" attribute
            await acsAPI.patchPrincipalAttribute({
              principalId,
              payload: {
                attribute_name: 'primary_outbound_subscription',
                new_value: ''
              }
            });
            const payload = {
              principal_id: principalId,
              entitlements: ['READ', 'UPDATE']
            }

            // WHEN
            const response = await acsAPI.postSubscriptionPrincipal({
              subscriptionId,
              payload
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;
            // validate response:
            expect(response.status, 'Response status code is incorrect').to.equal(201);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postSubscriptionPrincipalResponseSchema);
            expect(response.body.subscribers, 'Response.body.subscribers issue').to.containSubset([{
              ...payload,
              name: principalName
            }]);

            // the subscription should now include {principalId} as a subscriber:
            // WHEN
            const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({
              subscriptionId
            });
            // THEN
            expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.containSubset([{
              ...payload,
              name: principalName
            }]);

            // the principal's "primary_outbound_subscription" attribute must be equal to {subscriptionId}:
            // WHEN
            const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
            // THEN
            expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse.body.attributes issue').to.containSubset({
              'primary_outbound_subscription': subscriptionId
            });
          });
        });
      });

      it(`C59684: when USER already has one OUTBOUND subscription (@smoke, @regression)`, async function () {
        this.test.testRailIds = ['59684'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { principal_id: principalId, name: principalName } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { subscription_id: firstSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: firstSubscriptionId,
          principalId
        });
        const { body: { subscription_id: secondSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        const secondSubscriptionEntitlements = ['READ', 'UPDATE', 'DELETE'];

        // WHEN
        const response = await acsAPI.postSubscriptionPrincipal({
          subscriptionId: secondSubscriptionId,
          principalId,
          entitlements: secondSubscriptionEntitlements
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postSubscriptionPrincipalResponseSchema);
        expect(response.body, 'Response.body issue').to.include({ subscription_id: secondSubscriptionId });
        expect(response.body.subscribers, 'Response.body.subscribers issue').to.containSubset([{
          principal_id: principalId,
          name: principalName,
          entitlements: secondSubscriptionEntitlements
        }]);

        // the second subscription should now include {principalId} as a subscriber:
        // WHEN
        const getSecondSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({
          subscriptionId: secondSubscriptionId
        });
        // THEN
        expect(getSecondSubscriptionPrincipalsResponse.body, 'getSecondSubscriptionPrincipalsResponse.body issue').to.containSubset([{
          principal_id: principalId,
          name: principalName,
          entitlements: secondSubscriptionEntitlements
        }]);

        // the first subscription should continue to include {principalId} as a subscriber:
        // WHEN
        const getFirstSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({
          subscriptionId: firstSubscriptionId
        });
        // THEN
        expect(getFirstSubscriptionPrincipalsResponse.body, 'getFirstSubscriptionPrincipalsResponse.body issue').to.containSubset([{
          principal_id: principalId,
          name: principalName
        }]);

        // the principal's "primary_outbound_subscription" attribute must be equal to {firstSubscriptionId}:
        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse.body.attributes issue').to.containSubset({
          'primary_outbound_subscription': firstSubscriptionId
        });
      });

      // Added Due to ECFAX-665
      it(`C83267: Should remian "SUSPEND" subscription even user assign to subscription (@smoke, @regression)`, async function () {
        this.test.testRailIds = ['83267'];

        // GIVEN
        // Create account, 2 principals, and a subscription and make it suspend using patch
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { principal_id: principalId1 } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { principal_id: principalId2 } } = await acsAPI.putPrincipalShallowcopy();
        const subscriptionEntitlements = ['READ', 'UPDATE', 'DELETE'];

        // assign the both principal to account
        await Promise.all([principalId1, principalId2].map(principalId => acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        })));


        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });

        await acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId: principalId1,
          entitlements: subscriptionEntitlements
        });

        // WHEN
        const responsePatchSubscription = await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: "SUSPENDED"
          }]
        });

        // THEN
        expect(responsePatchSubscription.status, 'Response status code is incorrect').to.equal(200);
        expect(responsePatchSubscription.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(responsePatchSubscription.body, 'responsePatchSubscription Response.body issue').to.include({
          status: "SUSPENDED"
        });

        // WHEN
        const response = await acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId: principalId2,
          entitlements: subscriptionEntitlements
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postSubscriptionPrincipalResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          subscription_id: subscriptionId,
          status: "SUSPENDED",
          service_type: "FAX_OUTBOUND"
        });
      });

      it(`C83144: Should "ACTIVE" subscription on first user assign (@smoke, @regression)`, async function () {
        this.test.testRailIds = ['83144'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();

        // WHEN
        const responseSubscription = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        const subscriptionId = responseSubscription.body.subscription_id;

        // THEN
        expect(responseSubscription.status, 'Response status code is incorrect').to.equal(201);
        expect(responseSubscription.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(responseSubscription.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(responseSubscription.body, 'Response.body issue').to.containSubset({
          account_id: accountId,
          status: 'SUSPENDED'
        });

        // WHEN
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        const response = await acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId,
          entitlements: ['READ', 'UPDATE', 'DELETE']
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postSubscriptionPrincipalResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          subscription_id: subscriptionId,
          status: "ACTIVE",
          service_type: "FAX_OUTBOUND"
        });
      });
    });

    describe('Validate ERROR message', () => {
      it('C58006: when assign a principal to not existing subscription_id (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['58006'];

        // GIVEN
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        const subscriptionId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.postSubscriptionPrincipal({
          subscriptionId,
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

      it('C58007: when assign not existing principal_id (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['58007'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.postSubscriptionPrincipal({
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

      it('C58015: when assign already assigned principal_id (@regression, )', async function () {
        this.test.testRailIds = ['58015'];

        // GIVEN
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId
        });

        // WHEN
        const response = await acsAPI.postSubscriptionPrincipal({
          subscriptionId,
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

      it('C59734: when one of the provided entitlements is unknown (@regression, )', async function () {
        this.test.testRailIds = ['59734'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });

        // WHEN
        const response = await acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId,
          entitlements: ["CREATE", "UNKNOWN", "READ"],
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
