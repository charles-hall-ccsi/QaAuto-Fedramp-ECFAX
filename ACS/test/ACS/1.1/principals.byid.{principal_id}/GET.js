const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getPrincipalResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/principals.byid.{principal_id}/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId
let inboundServiceId

describe('Retrieve a complete principal entity by its Id', () => {
  const endpoint = 'GET /principals/byid/{principal_id}';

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
      ['USER', 'SERVICE'].forEach(principalType => {
        it(`C54388: Should retrieve a complete ${principalType} principal entity with accounts/subscriptions (@smoke, @regression, )`, async function () {
          this.test.testRailIds = ['54388'];

          // GIVEN
          const { body: { principal_id: principalId, name: principalName, email_address: principalEmailAddress } } = await acsAPI.putPrincipalShallowcopy({
            principalType
          });
          // create account1 and a subscription for it:
          const { body: { account_id: account1Id, name: account1Name } } = await acsAPI.postAccount({
            createOutboundSubs: false
          });
          const { body: { subscription_id: account1OutboundSubscriptionId } } = await acsAPI.postSubscription({
            accountId: account1Id,
            serviceId: outboundServiceId
          });
          // create account2 and two subscriptions for it:
          const { body: { account_id: account2Id, name: account2Name } } = await acsAPI.postAccount({
            createOutboundSubs: false
          });
          const { body: { subscription_id: account2OutboundSubscriptionId } } = await acsAPI.postSubscription({
            accountId: account2Id,
            serviceId: outboundServiceId
          });
          const { body: { subscription_id: account2InboundSubscriptionId } } = await acsAPI.postSubscription({
            accountId: account2Id,
            serviceId: inboundServiceId
          });
          // add the principal to both accounts:
          const roles = ['USER'];
          await acsAPI.postAccountPrincipal({
            accountId: account1Id,
            principalId,
            roles
          });
          await acsAPI.postAccountPrincipal({
            accountId: account2Id,
            principalId,
            roles
          });
          // assign the principal to the subscription of account1:
          const entitlements = ['READ', 'UPDATE', 'DELETE'];
          await acsAPI.postSubscriptionPrincipal({
            subscriptionId: account1OutboundSubscriptionId,
            principalId,
            entitlements
          });
          // assign the principal to both subscriptions of account2:
          await Promise.all([
            account2OutboundSubscriptionId,
            account2InboundSubscriptionId,
          ].map(subscriptionId => acsAPI.postSubscriptionPrincipal({
            subscriptionId,
            principalId,
            entitlements
          })));

          // set primary subscriptions on the principal
          await acsAPI.patchPrincipalAttribute({
            principalId,
            payload: [
              { op: 'replace', path: '/primary_outbound_subscription', value: account1OutboundSubscriptionId },
              { op: 'replace', path: '/primary_inbound_subscription', value: account2InboundSubscriptionId }
            ]
          });

          const correlationId = faker.string.uuid();

          // WHEN
          const response = await acsAPI.getPrincipalById({
            principalId,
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
            principal_type: principalType,
            ...(principalType === 'USER' ? { email_address: principalEmailAddress } : {})
          });

          if (principalType === 'USER') {
            // TODO: clarify whether principals of type SERVICE should have generic attributes
            expect(response.body.attributes, 'Response.body.attributes issue').to.containSubset({
              timezone: '',
              notifications_enabled: true,
              primary_outbound_subscription: account1OutboundSubscriptionId,
              default_cover_page: '',
              fax_inbound_file_type: 'PDF',
              primary_inbound_subscription: account2InboundSubscriptionId,
              primary_account: account1Id
            });
          }

          expect(response.body.accounts, 'Response.body.accounts issue').to.have.lengthOf(2);
          expect(response.body.accounts, 'Response.body.accounts issue').to.containSubset([
            { account_id: account1Id, name: account1Name, roles },
            { account_id: account2Id, name: account2Name, roles }
          ]);

          expect(response.body.subscriptions, 'Response.body.subscriptions issue').to.have.lengthOf(3);
          expect(response.body.subscriptions, 'Response.body.subscriptions issue').to.containSubset([
            { subscription_id: account1OutboundSubscriptionId, account_id: account1Id },
            { subscription_id: account2OutboundSubscriptionId, account_id: account2Id, entitlements },
            { subscription_id: account2InboundSubscriptionId, account_id: account2Id, entitlements }
          ]);
        });

        it(`C57824: Should retrieve a complete ${principalType} principal entity without accounts/subscriptions (@regression, )`, async function () {
          this.test.testRailIds = ['57824'];

          // GIVEN
          const { body: { principal_id: principalId, name: principalName, email_address: principalEmailAddress } } = await acsAPI.putPrincipalShallowcopy({
            principalType
          });

          // WHEN
          const response = await acsAPI.getPrincipalById({
            principalId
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
            principal_type: principalType,
            ...(principalType === 'USER' ? { email_address: principalEmailAddress } : {})
          });

          if (principalType === 'USER') {
            // TODO: clarify whether principals of type SERVICE should have generic attributes
            expect(response.body.attributes, 'Response.body.attributes issue').to.containSubset({
              timezone: '',
              notifications_enabled: true,
              primary_outbound_subscription: '',
              default_cover_page: '',
              fax_inbound_file_type: 'PDF',
              primary_inbound_subscription: '',
              primary_account: ''
            });
          }

          expect(response.body.accounts, 'Response.body.accounts issue').to.deep.equal([]);
          expect(response.body.subscriptions, 'Response.body.subscriptions issue').to.deep.equal([]);
        }); 
      });
    });

    describe('Validate ERROR message', () => {
      it('C54389: when pass not existing principal_id (random UUID) (@regression, )', async function () {
        this.test.testRailIds = ['54389'];

        // GIVEN
        const notExistingPrincipalId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getPrincipalById({
          principalId: notExistingPrincipalId,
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

      it('C54390: when pass invalid principal_id (random integer or string) (@regression, )', async function () {
        this.test.testRailIds = ['54390'];

        // GIVEN
        const invalidPrincipalId = faker.string.alphanumeric(8);

        // WHEN
        const response = await acsAPI.getPrincipalById({
          principalId: invalidPrincipalId,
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
