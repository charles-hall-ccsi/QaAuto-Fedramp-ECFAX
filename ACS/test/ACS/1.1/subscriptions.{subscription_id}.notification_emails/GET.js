const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getSubscriptionNotificationEmailsResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.notification_emails/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId

describe('List all notification email addresses for a subscription', () => {
  const endpoint = 'GET /subscriptions/{subscription_id}/notification_emails';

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
      it('C54564: Should retrieve a list of all notification email addresses for given subscription_id (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['54564'];

        // GIVEN
        // Create an account and note its {accountId}
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        // Create a subscription for {accountId} and note its {subscriptionId}
        const subscriptionEmailAddresses = [
          'subscription.email.address.1@gmail.com',
          'subscription.email.address.2@gmail.com',
          'subscription.email.address.3@gmail.com'
        ];
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId,
          attributes: {
            external_email_addresses: subscriptionEmailAddresses
          }
        });
        // Add 3 principal to {account_id} and note their principal_ids ({principal_id_1}, {principal_id_2}, {principal_id_3})
        const { body: { principal_id: principalId1, email_address: principal1EmailAddress } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { principal_id: principalId2, email_address: principal2EmailAddress } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { principal_id: principalId3, email_address: principal3EmailAddress } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({ accountId, principalId: principalId1, roles: ['USER'] });
        await acsAPI.postAccountPrincipal({ accountId, principalId: principalId2, roles: ['USER'] });
        await acsAPI.postAccountPrincipal({ accountId, principalId: principalId3, roles: ['USER'] });
        // assign all the principals to the subscription
        await Promise.all([principalId1, principalId2, principalId3].map(principalId => acsAPI.postSubscriptionPrincipal({
          subscriptionId,
          principalId
        })));
        // PATCH {principal_id_2} "notifications_enabled" generic attribute in order to set FALSE value
        await acsAPI.patchPrincipalAttribute({
          principalId: principalId2,
          payload: {
            attribute_name: 'notifications_enabled',
            new_value: false
          }
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getSubscriptionNotificationEmails({
          subscriptionId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getSubscriptionNotificationEmailsResponseSchema);
        expect(response.body.emails, `Response.body.emails property not includes subscription's emails`).to.containSubset(
          subscriptionEmailAddresses
        );
        expect(response.body.emails, `Response.body.emails property not includes principals emails`).to.containSubset([
          principal1EmailAddress,
          principal3EmailAddress
        ]);
        expect(response.body.emails, 'Response.body.emails property includes an email of the principal with turned off notifications').to.not.containSubset([
          principal2EmailAddress
        ]);
      });

      it('C55730: Should return empty array if no notification email addresses exist (@regression, )', async function () {
        this.test.testRailIds = ['55730'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });

        // WHEN
        const response = await acsAPI.getSubscriptionNotificationEmails({
          subscriptionId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getSubscriptionNotificationEmailsResponseSchema);
        expect(response.body.emails, 'Response.body.emails property value is not as expected').to.eql([]);
      });
    });

    describe('Validate ERROR message', () => {
      it('C54566: Should return 400 ERROR if email_notifications_enabled attribute set to FALSE (@smoke, @regression)', async function () {
        this.test.testRailIds = ['54566'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId,
          attributes: {
            email_notifications_enabled: false
          }
        });

        // WHEN
        const response = await acsAPI.getSubscriptionNotificationEmails({
          subscriptionId,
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

      it('C57619: Should return 404 ERROR if provided subscription_id does not exist (@regression, )', async function () {
        this.test.testRailIds = ['57619'];

        // GIVEN
        const subscriptionId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getSubscriptionNotificationEmails({
          subscriptionId,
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
