const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getSubscriptionPrincipalsResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.principals/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId

describe('Retrieve a list of principals that are assigned to a subscription', () => {
  const endpoint = 'GET /subscriptions/{subscription_id}/principals';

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
      context(`Should return a list of assigned principals despite a subscription's status`, () => {
        const testRailId = '54580';
        let subscriptionId;
        let userPrincipalId;
        let servicePrincipalId;

        before(
          `create an account, 
          create USER and SERVICE principals,
          add the principals to the account,
          create a subscription for the account
          assign principals to the subscription`, async () => {
          const { body: { account_id: accountId } } = await acsAPI.postAccount();
          const putUserPrincipalShallowcopyResponse = await acsAPI.putPrincipalShallowcopy({ principalType: 'USER' });
          userPrincipalId = putUserPrincipalShallowcopyResponse.body.principal_id;
          const putServicePrincipalShallowcopyResponse = await acsAPI.putPrincipalShallowcopy({ principalType: 'SERVICE' });
          servicePrincipalId = putServicePrincipalShallowcopyResponse.body.principal_id;
          await acsAPI.postAccountPrincipal({ accountId, principalId: userPrincipalId, roles: ['USER'] });
          await acsAPI.postAccountPrincipal({ accountId, principalId: servicePrincipalId, roles: ['USER'] });
          const postSubscriptionResponse = await acsAPI.postSubscription({
            accountId,
            serviceId: outboundServiceId,
            subscribers: [
              { principal_id: userPrincipalId, entitlements: 'READ' },
              { principal_id: servicePrincipalId, entitlements: 'READ' },
            ]
          });
          subscriptionId = postSubscriptionResponse.body.subscription_id
        });



        it(`C${testRailId}: status = ACTIVE (@smoke, @regression)`, async function () {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const correlationId = faker.string.uuid();

          // WHEN
          const response = await acsAPI.getSubscriptionPrincipals({
            subscriptionId,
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
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getSubscriptionPrincipalsResponseSchema);
          expect(response.body, 'Response.body.subscribers issue').to.containSubset([
            { principal_id: userPrincipalId },
            { principal_id: servicePrincipalId }
          ]);
        });

        it(`C${testRailId}: status = SUSPENDED (@fixit, @smoke, @regression)`, async function () {
          this.test.testRailIds = [testRailId];

          // GIVEN
          await acsAPI.patchSubscription({
            subscriptionId,
            payload: [{
              op: 'replace',
              path: '/status',
              value: 'SUSPENDED'
            }]
          })

          // WHEN
          const response = await acsAPI.getSubscriptionPrincipals({
            subscriptionId
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;
          // validate response:
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getSubscriptionPrincipalsResponseSchema);
          expect(response.body, 'Response.body.subscribers issue').to.containSubset([
            { principal_id: userPrincipalId },
            { principal_id: servicePrincipalId }
          ]);

        });

        it(`C${testRailId}: status = CLOSED (@smoke, @regression)`, async function () {
          this.test.testRailIds = [testRailId];

          // GIVEN
          await acsAPI.deleteSubscription({
            subscriptionId
          })

          // WHEN
          const response = await acsAPI.getSubscriptionPrincipals({
            subscriptionId
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;
          // validate response:
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getSubscriptionPrincipalsResponseSchema);
          expect(response.body, 'Response.body.subscribers issue').to.deep.equal([]);
        });
      });

      it(`C54581: Should return empty array if there are no subscribers (@regression, )`, async function () {
        this.test.testRailIds = ['54581'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });

        // WHEN
        const response = await acsAPI.getSubscriptionPrincipals({
          subscriptionId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body.subscribers issue').to.deep.equal([]);
      });
    });

    describe('Validate ERROR message', () => {
      it('C55742: Should return 404 ERROR if provided subscription_id does not exist (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['55742'];

        // GIVEN
        const subscriptionId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.getSubscriptionPrincipals({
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

      it('C55741: Should return 400 ERROR if provided subscription_id is not valid (random string) (@regression, )', async function () {
        this.test.testRailIds = ['55741'];

        // GIVEN
        const subscriptionId = faker.string.alphanumeric(10);

        // WHEN
        const response = await acsAPI.getSubscriptionPrincipals({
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
    });
  });
});
