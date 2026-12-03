const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const postAccountPrincipalResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.principals/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Add a Principal to an Account', () => {
  const endpoint = 'POST /accounts/{account_id}/principals';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      [
        {
          principalType: 'USER',
          roles: ['USER', 'REPORT_VIEWER'],
          testRailId: '57659'
        },
        {
          principalType: 'SERVICE',
          roles: ['USER', 'ACCOUNT_ADMIN', 'REPORT_VIEWER'],
          testRailId: '57807'
        }
      ].forEach(({ principalType, roles, testRailId }) => {
        it(`C${testRailId}: Should add a principal of type ${principalType} (@smoke, @regression, )`, async function () {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const { body: { account_id: accountId } } = await acsAPI.postAccount();
          const { body: { principal_id: principalId, name, principal_type: type } } = await acsAPI.putPrincipalShallowcopy({
            principalType
          });
          const correlationId = faker.string.uuid();

          // WHEN
          const response = await acsAPI.postAccountPrincipal({
            accountId,
            principalId,
            roles,
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(201);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountPrincipalResponseSchema);
          expect(response.body, 'Response.body issue').to.containSubset({
            account_id: accountId,
            principal: {
              principal_id: principalId,
              name,
              roles
            }
          });

          // WHEN
          const getAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId });
          // THEN
          expect(getAccountPrincipalsResponse.body, 'getAccountPrincipalsResponse.body issue').to.containSubset([{
            principal_id: principalId,
            name,
            type,
            roles
          }]);
        });
      });

      it(`C59417: Should be able to add principal to multiple accounts (@regression)`, async function () {
        this.test.testRailIds = ['59417'];

        // GIVEN
        const { body: { account_id: accountId1 } } = await acsAPI.postAccount();
        const { body: { account_id: accountId2 } } = await acsAPI.postAccount();
        const { body: { principal_id: principalId, name, principal_type: type } } = await acsAPI.putPrincipalShallowcopy();
        const roles = ['USER'];
        await acsAPI.postAccountPrincipal({
          accountId: accountId1,
          principalId,
          roles
        });

        // WHEN
        const response = await acsAPI.postAccountPrincipal({
          accountId: accountId2,
          principalId,
          roles
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountPrincipalResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          account_id: accountId2,
          principal: {
            principal_id: principalId,
            name,
            roles
          }
        });

        // WHEN
        const getAccountPrincipalsResponse = await acsAPI.getAccountPrincipals({ accountId: accountId2 });
        // THEN
        expect(getAccountPrincipalsResponse.body, 'getAccountPrincipalsResponse.body issue').to.containSubset([{
          principal_id: principalId,
          name,
          type,
          roles
        }]);
      });

      it(`C58064: Should also create a new outbound subscription and assign the principal to it (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['58064'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();

        // WHEN
        const response = await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountPrincipalResponseSchema);

        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.have.lengthOf(1);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.containSubset([{
          account_id: accountId
        }]);
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.have.lengthOf(1);
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.containSubset([{
          service_type: 'FAX_OUTBOUND',
          account_id: accountId,
          entitlements: ['CREATE', 'READ', 'UPDATE', 'DELETE']
        }]);
        expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse.body.attributes issue').to.include({
          primary_outbound_subscription: getPrincipalByIdResponse.body.subscriptions[0].subscription_id
        });
      });

      it(`C60511: Should NOT create a new outbound subscription if "create_outbound_subs" generic attribute is set to false (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['60511'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();

        // WHEN
        const response = await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountPrincipalResponseSchema);

        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.have.lengthOf(1);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.containSubset([
          { account_id: accountId }
        ]);
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.have.lengthOf(0);
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.containSubset([]);
        expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse.body.attributes issue').to.include({
          primary_outbound_subscription: ''
        });
      });

      it(`C60512: Should create a new outbound subscription but not override "primary_outbound_subscription" attribute value (@regression, )`, async function () {
        this.test.testRailIds = ['60512'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { account_id: anotherAccountId } } = await acsAPI.postAccount();
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({
          accountId: anotherAccountId,
          principalId,
          roles: ['USER']
        });

        // WHEN
        const response = await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountPrincipalResponseSchema);

        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.have.lengthOf(2);
        expect(getPrincipalByIdResponse.body.accounts, 'getPrincipalByIdResponse.body.accounts issue').to.containSubset([
          { account_id: accountId },
          { account_id: anotherAccountId }
        ]);
        // bug: FRACS-1509
        expect(getPrincipalByIdResponse.body.subscriptions, 'getPrincipalByIdResponse.body.subscriptions issue').to.have.lengthOf(2);

        // WHEN
        const getAccountSubscriptionsResponse = await acsAPI.getAccountSubscriptions({ accountId: anotherAccountId });
        expect(getAccountSubscriptionsResponse.body, 'getPrincipalByIdResponse.body.subscriptions issue').to.have.lengthOf(1);
        const subscriptionId = getAccountSubscriptionsResponse.body[0].subscription_id;

        expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse.body.attributes issue').to.include({
          primary_outbound_subscription: subscriptionId
        });
      });

      it(`C67410: Should also update principal's "primary_account" attribute value (@regression, )`, async function () {
        this.test.testRailIds = ['67410'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();

        // WHEN
        const response = await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountPrincipalResponseSchema);

        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        addContext(this, { title: `"getPrincipalById" response`, value: obfuscateSensitiveData(getPrincipalByIdResponse) });
        this.test.capturedDataObjects.push({
          name: `"getPrincipalById" response`,
          value: getPrincipalByIdResponse
        });
        // THEN
        expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse.body.attributes issue').to.include({
          primary_account: accountId
        });
      });
    });

    describe('Validate ERROR message', () => {
      it('C57808: Should return 404 ERROR if provided account_id does not exist (@regression,)', async function () {
        this.test.testRailIds = ['57808'];

        // GIVEN
        const accountId = '11111111-1111-1111-1111-111111111111';
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();

        // WHEN
        const response = await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER'],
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

      it('C57809: Should return 404 ERROR if provided principal_id does not exist (@regression,)', async function () {
        this.test.testRailIds = ['57809'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.postAccountPrincipal({
          accountId,
          principalId: principalIdInvalid,
          roles: ['USER'],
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

      it('C57822: Should return 400 ERROR if provided role name does not exist (@regression)', async function () {
        this.test.testRailIds = ['57822'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        const roles = ['SUPERADMINROLENAME'];

        // WHEN
        const response = await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles,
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

      it('C59441: Should return 400 ERROR if roles are not provided (@regression)', async function () {
        this.test.testRailIds = ['59441'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();

        // WHEN
        const response = await acsAPI.postAccountPrincipal({
          accountId,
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
    });
  });
});
