const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker, jwtDecode } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');
const { skipIfNoServiceToken, createPrincipalWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let outboundServiceId
let tenantId

describe('Create a session token on behalf of a user', () => {
  const endpoint = 'POST /services/mint_user_token';

  before('set latest data from config file', async function setup() {
    // mint_user_token authenticates via Identity.authHeader2 (the ACS Identity service
    // token), which is only populated when GET_FROM_ENV=false. Skip the whole suite when
    // that token is unavailable rather than failing with an opaque 403.
    if (skipIfNoServiceToken(this)) return;
    tenantId = config.get('account_details.tenant_id');
    outboundServiceId = config.get('account_details.outbound_service_id');
  })
  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => {
      const principalPlatformRoles = ['TENANT_ADMIN'];
      const principalAccountRoles = ['USER'];
      const principalSubscriptionEntitlements = ['READ', 'UPDATE'];
      let principal;
      let account;
      let subscription;

      before('create principal/account/subscription', async () => {
        // create a principal

        // precondition (SUT is mint_user_token); retry-resilient against transient 4xx.
        principal = await createPrincipalWithRetry(identityAPI, {
          tenantId,
          roles: principalPlatformRoles
        });
        // create an account
        const postAccountResponse = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        account = postAccountResponse.body;

        // create a subscription
        const postSubscriptionResponse = await acsAPI.postSubscription({
          accountId: account.account_id,
          serviceId: outboundServiceId
        });
        subscription = postSubscriptionResponse.body;

        // add the principal to the account
        await acsAPI.postAccountPrincipal({
          accountId: account.account_id,
          principalId: principal.principal_id,
          roles: principalAccountRoles
        });
        // assign the principal to the subscription
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: subscription.subscription_id,
          principalId: principal.principal_id,
          entitlements: principalSubscriptionEntitlements
        });
      });

      [
        {
          providedParameters: ['principal_id', 'email_address'],
          testRailId: '62205',
          tags: '(@smoke, @regression, )'
        },
        {
          providedParameters: ['principal_id'],
          testRailId: '62264',
          tags: '(@regression, )'
        },
        {
          providedParameters: ['email_address'],
          testRailId: '62265',
          tags: '(@regression, )'
        }
      ].forEach(({ providedParameters, testRailId, tags }) => {
        it(`C${testRailId}: when provide a valid USER type ${providedParameters.join(' and ')} ${tags}`, async function one() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          this.test.capturedDataObjects = [{
            name: 'Created principal',
            value: principal
          }];
          this.test.capturedDataObjects.push({
            name: 'Created account',
            value: account
          });
          this.test.capturedDataObjects.push({
            name: 'Created subscription',
            value: subscription
          });
          const correlationId = faker.string.uuid();

          // WHEN
          const response = await identityAPI.postMintUserToken({
            ...(providedParameters.includes('principal_id') ? { principalId: principal.principal_id } : {}),
            ...(providedParameters.includes('email_address') ? { emailAddress: principal.subject.email } : {}),
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.capturedDataObjects.push({
            name: `"${endpoint}" response`,
            value: response
          });

          // THEN
          expect(response.status, 'Response status code is incorrect').to.equal(201);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          // eslint-disable-next-line no-unused-expressions
          expect(response).to.have.property('text').that.is.not.empty;

          // WHEN
          const decodedToken = jwtDecode(response.text);
          addContext(this, { title: 'Decoded token', value: obfuscateSensitiveData(decodedToken) });
          this.test.capturedDataObjects.push({
            name: `Decoded token`,
            value: decodedToken
          });

          // THEN
          expect(decodedToken, 'Decoded token does not include some required fields').to.containSubset({
            sub: principal.principal_id,
            subscriptions: [{
              subscription_id: subscription.subscription_id,
              entitlements: principalSubscriptionEntitlements,
              account_id: account.account_id,
              servicekey: subscription.servicekey
            }],
            platform_roles: principalPlatformRoles,
            sub_type: 'user',
            accounts: [{
              account_id: account.account_id,
              name: account.name,
              roles: principalAccountRoles
            }],
            user: {
              first_name: principal.subject.first_name,
              last_name: principal.subject.last_name,
              email: principal.subject.email
            }
          });
        });
      });
    });

    describe('Validate Error', () => {
      // Due to ECFAX-3445 test case invalid
      xit('C62267: when provide SERVICE type principal_id (@regression, )', async function two() {
        this.test.testRailIds = ['62267'];

        // GIVEN
        // precondition (SUT is mint_user_token); retry-resilient against transient 4xx.
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, {
          subjectType: 'SERVICE'
        });

        // WHEN
        const response = await identityAPI.postMintUserToken({
          principalId,
          allowErrors: true
        });
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(401);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C62266: when provide USER type principal_id with INACTIVE status (@regression, )', async function three() {
        this.test.testRailIds = ['62266'];

        // GIVEN
        // precondition (SUT is mint_user_token); retry-resilient against transient 4xx.
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, {
          subjectType: 'USER',
          status: 'INACTIVE'
        });

        // WHEN
        const response = await identityAPI.postMintUserToken({
          principalId,
          allowErrors: true
        });
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(401);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C62206: when provide not existing principal_id (random uuid) (@regression, )', async function four() {
        this.test.testRailIds = ['62206'];

        // GIVEN
        const principalId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.postMintUserToken({
          principalId,
          allowErrors: true
        });

        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(401);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
