const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker, moment } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId
let inboundServiceId

describe('Delete a Subscription', () => {
  const endpoint = 'DELETE /subscriptions/{subscription_id}';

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
      it('C58130: INBOUND subscription > Should unassigned all principals, set status INACTIVE and set status RECYCLING for the fax_number (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['58130'];

        // GIVEN
        // create an account
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        // create a couple of principals
        const { body: { principal_id: principal1Id } } = await acsAPI.putPrincipalShallowcopy({ principalType: 'USER' });
        const { body: { principal_id: principal2Id } } = await acsAPI.putPrincipalShallowcopy({ principalType: 'SERVICE' });
        // add both principals to the account
        // NOTE: it will also assign the principal to outbound subscription of the account
        await Promise.all([principal1Id, principal2Id].map(principalId => acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        })));
        // create INBOUND subscription for the account and assign both principals to it
        let faxNumber;
        try {
          const getFaxnumbersByTenantIdResponse = await acsAPI.getFaxnumbersByTenantId({ status: 'AVAILABLE' });
          faxNumber = getFaxnumbersByTenantIdResponse.body.fax_numbers[0].did_number;
        } catch (e) {
          faxNumber = await acsAPI.getFaxNumber({ status: 'AVAILABLE' });
        }
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId,
          faxNumber,
          subscribers: [
            { principal_id: principal1Id, entitlements: 'READ' },
            { principal_id: principal2Id, entitlements: 'READ' }
          ]
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.deleteSubscription({
          subscriptionId,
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
        const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({ subscriptionId });
        // THEN
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.deep.equal([]);

        // WHEN
        // bug: FRACS-1319
        const getSubscriptionResponse = await acsAPI.getSubscription({ subscriptionId });
        // THEN
        expect(getSubscriptionResponse.body.status, 'getSubscriptionResponse.body.status issue').to.equal('INACTIVE');
        expect(getSubscriptionResponse.body, 'getSubscriptionResponse.body issue').to.have.property('end_date');
        expect(new Date(getSubscriptionResponse.body.end_date).getTime(), 'getSubscriptionResponse.body.end_date issue').to.be.closeTo(moment().utc().toDate().getTime(), 60 * 1000);

        // WHEN
        const getFaxnumberByDidResponse = await acsAPI.getFaxnumberByDid({ didNumber: faxNumber });
        // THEN
        expect(getFaxnumberByDidResponse.body.status, 'getFaxnumberByDidResponse.body.status issue').to.equal('RECYCLING');
      });

      it('C58134: OUTBOUND subscription > Should unassigned all principals and set status INACTIVE (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['58134'];

        // GIVEN
        // create an account
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        // create OUTBOUND subscription for the account
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        // create a couple of principals
        const { body: { principal_id: principal1Id } } = await acsAPI.putPrincipalShallowcopy({ principalType: 'USER' });
        const { body: { principal_id: principal2Id } } = await acsAPI.putPrincipalShallowcopy({ principalType: 'SERVICE' });
        // add both principals to the account
        // NOTE: it will also assign the principal to outbound subscription of the account
        await Promise.all([principal1Id, principal2Id].map(principalId => acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        })));

        // WHEN
        const response = await acsAPI.deleteSubscription({
          subscriptionId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(204);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

        // WHEN
        const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({ subscriptionId });
        // THEN
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.deep.equal([]);

        // WHEN
        const getSubscriptionResponse = await acsAPI.getSubscription({ subscriptionId });
        // THEN
        expect(getSubscriptionResponse.body.status, 'getSubscriptionResponse.body.status issue').to.equal('INACTIVE');
        expect(getSubscriptionResponse.body, 'getSubscriptionResponse.body issue').to.have.property('end_date');
        expect(new Date(getSubscriptionResponse.body.end_date).getTime(), 'getSubscriptionResponse.body.end_date issue').to.be.closeTo(moment().utc().toDate().getTime(), 60 * 1000);
      });
    });

    describe('Validate ERROR message', () => {
      it('C58135: Should return 404 ERROR if subscription_id does not exist (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['58135'];

        // GIVEN
        const subscriptionId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.deleteSubscription({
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

      it('C58138: Should return 400 ERROR if subscription_id is invalid (random string) (@regression, )', async function () {
        this.test.testRailIds = ['58138'];

        // GIVEN
        const subscriptionId = faker.string.alphanumeric(10);

        // WHEN
        const response = await acsAPI.deleteSubscription({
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

      // Exist Bug PSRV-1544 
      it('C58140: Should return 400 ERROR if subscription is already deleted (@p4_priority, @fixit)', async function () {
        this.test.testRailIds = ['58140'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        await acsAPI.deleteSubscription({ subscriptionId });

        // WHEN
        const response = await acsAPI.deleteSubscription({
          subscriptionId,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // bug PSRV-1544
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
