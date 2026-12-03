const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getPrincipalResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/principals.byemail.{email_address}/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId

describe('Retrieve a complete principal by its email address', () => {
  const endpoint = 'GET /principals/byemail/{email_address}';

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
      it(`C54391: Should retrieve a Principal along with related accounts/subscriptions (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['54391'];

        // GIVEN
        const { body: { principal_id: principalId, name: principalName, email_address: principalEmailAddress } } = await acsAPI.putPrincipalShallowcopy({ principalType: 'USER' });
        // create account1 and a subscription for it:
        const { body: { account_id: account1Id, name: account1Name } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { subscription_id: account1SubscriptionId1 } } = await acsAPI.postSubscription({
          accountId: account1Id,
          serviceId: outboundServiceId
        });
        // create account2 and two subscriptions for it:
        const { body: { account_id: account2Id, name: account2Name } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { subscription_id: account2SubscriptionId1 } } = await acsAPI.postSubscription({
          accountId: account2Id,
          serviceId: outboundServiceId
        });
        const { body: { subscription_id: account2SubscriptionId2 } } = await acsAPI.postSubscription({
          accountId: account2Id,
          serviceId: outboundServiceId
        });
        // add the principal to both accounts:
        const roles = ['USER'];
        await Promise.all([account1Id, account2Id].map(accountId => acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles
        })));
        // assign the principal to the subscription of account1:
        const entitlements = ['READ', 'UPDATE', 'DELETE'];
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: account1SubscriptionId1,
          principalId,
          entitlements
        });
        // assign the principal to both subscriptions of account2:
        await Promise.all([
          account2SubscriptionId1,
          account2SubscriptionId2,
        ].map(subscriptionId => acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId,
          entitlements
        })));
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getPrincipalByEmailAddress({
          emailAddress: principalEmailAddress,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalResponseSchema);

        expect(response.body, 'Response.body issue').to.containSubset({
          principal_id: principalId,
          name: principalName,
          principal_type: 'USER',
          email_address: principalEmailAddress
        });

        expect(response.body.attributes, 'Response.body.attributes issue').to.containSubset({
          timezone: '',
          notifications_enabled: true,
          primary_outbound_subscription: account1SubscriptionId1,
          default_cover_page: '',
          fax_inbound_file_type: 'PDF'
        });

        expect(response.body.accounts, 'Response.body.accounts issue').to.have.lengthOf(2);
        expect(response.body.accounts, 'Response.body.accounts issue').to.containSubset([
          { account_id: account1Id, name: account1Name, roles },
          { account_id: account2Id, name: account2Name, roles }
        ]);

        expect(response.body.subscriptions, 'Response.body.subscriptions issue').to.have.lengthOf(3);
        expect(response.body.subscriptions, 'Response.body.subscriptions issue').to.containSubset([
          { subscription_id: account1SubscriptionId1, account_id: account1Id },
          { subscription_id: account2SubscriptionId1, account_id: account2Id, entitlements },
          { subscription_id: account2SubscriptionId2, account_id: account2Id, entitlements }
        ]);
      });

      it(`C54397: Should retrieve a Principal even if there are no linked accounts/subscriptions (@regression, )`, async function () {
        this.test.testRailIds = ['54397'];

        // GIVEN
        const { body: { principal_id: principalId, name: principalName, email_address: principalEmailAddress } } = await acsAPI.putPrincipalShallowcopy({ principalType: 'USER' });

        // WHEN
        const response = await acsAPI.getPrincipalByEmailAddress({
          emailAddress: principalEmailAddress
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalResponseSchema);

        expect(response.body, 'Response.body issue').to.containSubset({
          principal_id: principalId,
          name: principalName,
          principal_type: 'USER',
          email_address: principalEmailAddress
        });

        expect(response.body.attributes, 'Response.body.attributes issue').to.containSubset({
          timezone: '',
          notifications_enabled: true,
          primary_outbound_subscription: '',
          default_cover_page: '',
          fax_inbound_file_type: 'PDF'
        });

        expect(response.body.accounts, 'Response.body.accounts issue').to.deep.equal([]);
        expect(response.body.subscriptions, 'Response.body.subscriptions issue').to.deep.equal([]);
      });
    });

    describe('Validate ERROR message', () => {
      it('C57628: when pass not existing email_address (@regression, )', async function () {
        this.test.testRailIds = ['57628'];

        // GIVEN
        const notExistingEmailAddress = faker.internet.email();

        // WHEN
        const response = await acsAPI.getPrincipalByEmailAddress({
          emailAddress: notExistingEmailAddress,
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
