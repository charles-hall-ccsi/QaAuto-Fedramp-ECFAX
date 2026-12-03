const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker, lodash: { sampleSize } } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const putPrincipalEntitlementsOnSubscriptionResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.principals.{principal_id}.entitlements/PUT');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId

describe(`Update a principal's entitlements on a subscription`, () => {
  const endpoint = 'PUT /subscriptions/{subscription_id}/principals/{principal_id}/entitlements';

  before('set latest data from config file', async () => {
    outboundServiceId = config.get('account_details.outbound_service_id');
  })

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);

    // Reset all fax numbers used by subscriptions during this run back to AVAILABLE
    await acsAPI.resetUsedFaxnumbers();
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      [
        'USER',
        'SERVICE'
      ].forEach(principalType => {
        it(`C62425: principal_type=${principalType} > when provide valid/available entitlement names (@smoke, @regression)`, async function () {
          this.test.testRailIds = ['62425'];

          // GIVEN
          // create an account
          const { body: { account_id: accountId } } = await acsAPI.postAccount();
          // create a subscription for the account
          const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
            accountId,
            serviceId: outboundServiceId
          });
          // create a principal
          const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy({
            principalType
          });
          // add the principal to the account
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
          const expectedEntitlementNames = sampleSize(['CREATE', 'READ', 'UPDATE', 'DELETE'], 2);
          const correlationId = faker.string.uuid();

          // WHEN
          const response = await acsAPI.putSubscriptionPrincipalEntitlements({
            subscriptionId,
            principalId,
            entitlementNames: expectedEntitlementNames,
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
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(putPrincipalEntitlementsOnSubscriptionResponseSchema);
          expect(response.body.subscriptions, 'Response.body.subscriptions issue').to.containSubset([{
            subscription_id: subscriptionId,
            entitlements: expectedEntitlementNames
          }]);

          // ensure data is saved
          // WHEN
          const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
          // THEN
          expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.containSubset([{
            subscription_id: subscriptionId,
            entitlements: expectedEntitlementNames
          }]);
        });
      });
    });

    describe('Validate ERROR message', () => {
      it('C62427: if provided entitlement does not exist (@regression, )', async function () {
        this.test.testRailIds = ['62427'];

        // GIVEN
        // create an account
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        // create a subscription for the account
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        // create a principal
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        // add the principal to the account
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
        const invalidEntitlementNames = ['CREATE', 'REDO'];

        // WHEN
        const response = await acsAPI.putSubscriptionPrincipalEntitlements({
          subscriptionId,
          principalId,
          entitlementNames: invalidEntitlementNames,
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

      it('C62428: if provided subscription_id does not exist (@regression, )', async function () {
        this.test.testRailIds = ['62428'];

        // GIVEN
        // create a principal
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        const subscriptionId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.putSubscriptionPrincipalEntitlements({
          subscriptionId,
          principalId,
          entitlementNames: ['CREATE'],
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

      it('C62429: if provided principal_id does not exist (@regression, )', async function () {
        this.test.testRailIds = ['62429'];

        // GIVEN
        // create an account
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        // create a subscription for the account
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.putSubscriptionPrincipalEntitlements({
          subscriptionId,
          principalId: principalIdInvalid,
          entitlementNames: ['CREATE'],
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
