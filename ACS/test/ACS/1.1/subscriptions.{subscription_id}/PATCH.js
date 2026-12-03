const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker, moment } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const patchSubscriptionResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}/PATCH');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let outboundServiceId

describe('Update the core attributes of a subscription', () => {
  const endpoint = 'PATCH /subscriptions/{subscription_id}';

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
      it('C58180: Should move subscription that has no subscribers to another account (@regression, @smoke, )', async function one() {
        this.test.testRailIds = ['58180'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/account_id',
            value: destinationAccountId
          }],
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // Validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchSubscriptionResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          subscription_id: subscriptionId,
          account_id: destinationAccountId
        });

        // WHEN
        const getAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({
          accountId: destinationAccountId
        });

        // THEN
        // Validate that the subscription is moved to {destinationAccountId}
        expect(getAccountSubscriptionsResponse.body, 'getAccountSubscriptionsResponse.body issue').to.containSubset([{
          subscription_id: subscriptionId,
        }]);
      });

      it('C58188: Should unassigned all subscribers and move subscription to another account (@regression, @smoke, )', async function two() {
        this.test.testRailIds = ['58188'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        // Create a subscription and note its {subscriptionId}
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        // Create a principal and note its {principalId}
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        // Add {principalId} to {accountId}
        // NOTE: it will also assign the principal to outbound subscription of the account
        await acsAPI.postAccountPrincipal({ accountId, principalId, roles: ['USER'] });
        // Create destination account
        const { body: { account_id: destinationAccountId } } = await acsAPI.postAccount();

        // WHEN
        const response = await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/account_id',
            value: destinationAccountId
          }]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // Validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchSubscriptionResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          subscription_id: subscriptionId,
          account_id: destinationAccountId
        });

        // WHEN
        const getAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({
          accountId: destinationAccountId
        });

        // THEN
        // Validate that the subscription is moved to {destinationAccountId}
        expect(getAccountSubscriptionsResponse.body, 'getAccountSubscriptionsResponse.body issue').to.containSubset([{
          subscription_id: subscriptionId,
        }]);

        // WHEN
        const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({
          subscriptionId
        });

        // THEN
        // Validate that all the principals are unassigned from the {subscriptionId}
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse.body issue').to.eql([]);
      });

      context(`Should patch subscription's "status" if provided value is valid`, () => {
        const testRailId = '58182';
        let subscriptionId;

        before('create a subscription', async () => {
          console.log('-------------creating----------------')
          const { body: { account_id: accountId } } = await acsAPI.postAccount();
          const postSubscriptionResponse = await acsAPI.postSubscription({
            accountId,
            serviceId: outboundServiceId
          });
          subscriptionId = postSubscriptionResponse.body.subscription_id;
        });

        ['INACTIVE', 'SUSPENDED'].forEach(status => {
          it(`C${testRailId}: status = ${status}  (@regression, )`, async function three() {
            this.test.testRailIds = [testRailId];
            console.log('---------------status change-------------------------')
            // WHEN

            const response = await acsAPI.patchSubscription({
              subscriptionId,
              payload: [{
                op: 'replace',
                path: '/status',
                value: status
              }]
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;
            // Validate response
            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchSubscriptionResponseSchema);
            expect(response.body, 'Response.body issue').to.include({
              status
            });

            // WHEN
            const getSubscriptionResponse = await acsAPI.getSubscription({
              subscriptionId
            });

            // THEN
            // Validate that subscription's is updated
            expect(getSubscriptionResponse.body, 'getSubscriptionResponse.body issue').to.include({
              status
            });
          });
        });
      });

      it(`C58183: Should patch subscription's "start_date" if provided value is lower than "end_date" (@regression, @smoke, )`, async function four() {
        this.test.testRailIds = ['58183'];

        // GIVEN
        const subscriptionStartDate = moment().utc().format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
        const subscriptionEndDate = moment(subscriptionStartDate).utc().add(1, 'day').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId,
        });
        await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/end_date',
            value: subscriptionEndDate
          }]
        });

        // WHEN
        const response = await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/start_date',
            value: subscriptionStartDate
          }]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // Validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchSubscriptionResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          start_date: subscriptionStartDate,
          end_date: subscriptionEndDate
        });

        // WHEN
        const getSubscriptionResponse = await acsAPI.getSubscription({
          subscriptionId
        });

        // THEN
        // Validate that "start_date" and "end_date" properties are updated
        expect(getSubscriptionResponse.body, 'getSubscriptionResponse.body issue').to.containSubset({
          start_date: subscriptionStartDate,
          end_date: subscriptionEndDate
        });
      });

      it(`C58185: Should patch subscription's "end_date" if provided value is greater than "start_date" (@regression, @smoke, )`, async function five() {
        this.test.testRailIds = ['58185'];

        // GIVEN
        const subscriptionStartDate = moment().utc().format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
        const subscriptionEndDate = moment(subscriptionStartDate).utc().add(1, 'day').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId,
        });
        await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/start_date',
            value: subscriptionStartDate
          }]
        });

        // WHEN
        const response = await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/end_date',
            value: subscriptionEndDate
          }]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // Validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchSubscriptionResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          start_date: subscriptionStartDate,
          end_date: subscriptionEndDate
        });

        // WHEN
        const getSubscriptionResponse = await acsAPI.getSubscription({
          subscriptionId
        });

        // THEN
        // Validate that "start_date" and "end_date" properties are updated
        expect(getSubscriptionResponse.body, 'getSubscriptionResponse.body issue').to.containSubset({
          start_date: subscriptionStartDate,
          end_date: subscriptionEndDate
        });
      });
    });

    describe('Validate ERROR message', () => {
      let subscriptionId;

      before('create a subscription', async () => {
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const postSubscriptionResponse = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        subscriptionId = postSubscriptionResponse.body.subscription_id;
      });

      it('C84502: Should not alllow patch "ACTIVE" status if subscriber not exist (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['84502'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchSubscription({
          subscriptionId,
          payload: [
            {
              op: 'replace',
              path: '/status',
              value: 'ACTIVE',
            },
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true,
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(
          response.response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(
          response.response.headers['x-correlation-id'],
          `Response header 'x-correlation-id' is not a uuid`
        ).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(
          genericErrorResponseSchema
        );
      });

      it('C58192: Should return 404 ERROR if provided "subscription_id" does not exist (random uuid) (@regression, )', async function six() {
        this.test.testRailIds = ['58192'];

        // GIVEN
        const notExistingSubscriptionId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchSubscription({
          subscriptionId: notExistingSubscriptionId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: 'INACTIVE'
          }],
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

      context('Should return 400 ERROR if remove operation passed for not allowed "path"', () => {
        const testRailId = '58186';

        ['account_id', 'status', 'start_date'].forEach(field => {
          it(`C${testRailId}: op = "remove" and path = "/${field}" (@regression, )`, async function seven() {
            this.test.testRailIds = [testRailId];

            // WHEN
            const response = await acsAPI.patchSubscription({
              subscriptionId,
              payload: [{
                op: 'remove',
                path: `/${field}`
              }],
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

      it('C58187: Should return 400 ERROR if patch account_id with not existing value (@regression, )', async function eight() {
        this.test.testRailIds = ['58187'];

        // GIVEN
        const notExistingAccountId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/account_id',
            value: notExistingAccountId
          }],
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

      it('C58190: Should return 400 ERROR if patch end_date with value lower than start_date (@regression, )', async function nine() {
        this.test.testRailIds = ['58190'];

        // GIVEN
        const subscriptionEndDate = moment().utc().subtract(10, 'minute').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')

        // WHEN
        const response = await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/end_date',
            value: subscriptionEndDate
          }],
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

      it('C58191: Should return 400 ERROR if patch start_date with value greater than end_date (@regression, )', async function ten() {
        this.test.testRailIds = ['58191'];

        // GIVEN
        const subscriptionEndDate = moment().utc().add(2, 'days').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
        const subscriptionStartDate = moment(subscriptionEndDate).utc().add(1, 'minute').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
        await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/end_date',
            value: subscriptionEndDate
          }]
        });


        // WHEN
        const response = await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/start_date',
            value: subscriptionStartDate
          }],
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

      it('C58189: Should return 400 ERROR if patch status with not allowed value (@regression, )', async function eleven() {
        this.test.testRailIds = ['58189'];

        // GIVEN
        const notAllowedStatus = 'LOST';

        // WHEN
        const response = await acsAPI.patchSubscription({
          subscriptionId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: notAllowedStatus
          }],
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // bug: FRACS-1395
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
