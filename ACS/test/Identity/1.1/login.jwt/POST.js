const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { config, addContext, expect, faker, jwtDecode } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const { createPrincipalWithRetry, generateKeyWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let outboundServiceId

describe('JWT-based authentication', () => {
  
  const endpoint = 'POST /login/jwt';
  before('set latest data from config file', async () => {
    outboundServiceId = config.get('account_details.outbound_service_id');
  });

  after('delete created test data', async () => {
    await identityDbCrudAPI.deleteKeyStores(identityAPI.created_key_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    const userPrincipalPlatformRoles = ['USER', 'TENANT_ADMIN'];
    const userPrincipalAccountRoles = ['USER', 'REPORT_VIEWER'];
    const userPrincipalSubscriptionEntitlements = ['READ'];

    describe('Validate Success', () => {
      context('when authenticate on behalf of another principal', () => {
        let servicePrincipal;
        let servicePrincipalKey;
        let userPrincipal;
        let userPrincipalAccount;
        let userPrincipalSubscription;

        before('create test data', async () => {
          // create a principal that will be authenticated (precondition; SUT is login JWT).
          // Retry-resilient against transient 4xx under load.
          servicePrincipal = await createPrincipalWithRetry(identityAPI, {
            subjectType: 'SERVICE'
          });
          // generate a key for just created principal
          servicePrincipalKey = await generateKeyWithRetry(identityAPI, {
            tenantId: servicePrincipal.tenant.tenant_id,
            principalId: servicePrincipal.principal_id,
          });
          // create a principal for whom the session token will be minted
          userPrincipal = await createPrincipalWithRetry(identityAPI, {
            subjectType: 'USER',
            externalId: faker.string.alphanumeric(20),
            roles: userPrincipalPlatformRoles
          });
          // create an account and a subscription for it
          const postAccountResponse = await acsAPI.postAccount({
            createOutboundSubs: false
          });
          userPrincipalAccount = postAccountResponse.body;
          const postSubscriptionResponse = await acsAPI.postSubscription({
            accountId: userPrincipalAccount.account_id,
            serviceId: outboundServiceId
          });
          userPrincipalSubscription = postSubscriptionResponse.body;
          // add the principal to the account
          await acsAPI.postAccountPrincipal({
            accountId: userPrincipalAccount.account_id,
            principalId: userPrincipal.principal_id,
            roles: userPrincipalAccountRoles
          });
          // assign the principal to the subscription
          await acsAPI.postSubscriptionPrincipal({
            subscriptionId: userPrincipalSubscription.subscription_id,
            principalId: userPrincipal.principal_id,
            entitlements: userPrincipalSubscriptionEntitlements
          });
        });

        [
          { loginOption: 'login_as', testRailId: '68316' },
          { loginOption: 'login_as_email', testRailId: '68317' },
          { loginOption: 'login_as_external_id', testRailId: '68318' }
        ].forEach(({ loginOption, testRailId }) => {
          it(`C${testRailId}: using "${loginOption}" login option (@regression, )`, async function one() {
            this.test.testRailIds = [testRailId];

            // GIVEN
            this.test.capturedDataObjects = [
              { name: `the principal that will be authenticated`, value: servicePrincipal },
              { name: `the key`, value: servicePrincipalKey },
              { name: `the principal for whom the session token will be minted`, value: userPrincipal },
              { name: `the account the USER is added to`, value: userPrincipalAccount },
              { name: `the roles the USER is granted on the account`, value: userPrincipalAccountRoles },
              { name: `the subscription the USER is assigned to`, value: userPrincipalSubscription },
              { name: `the entitlements the USER is granted on the subscription`, value: userPrincipalSubscriptionEntitlements }
            ];
            const correlationId = faker.string.uuid();

            // WHEN
            // get session token using "loginAs" option
            const response = await identityAPI.postLoginJWT({
              subject: servicePrincipal,
              key: servicePrincipalKey,
              ...(loginOption === 'login_as' ? { loginAs: userPrincipal.principal_id } : {}),
              ...(loginOption === 'login_as_email' ? { loginAsEmail: userPrincipal.subject.email } : {}),
              ...(loginOption === 'login_as_external_id' ? { loginAsExternalId: userPrincipal.subject.federation.external_id } : {}),
              additionalHeaders: { 'X-Correlation-Id': correlationId }
            });
            addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
            this.test.capturedDataObjects.push({
              name: `"${endpoint}" response`,
              value: response
            });

            // THEN
            // validate the response
            expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(201);
            expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not equal to one sent in the request`).to.equal(correlationId);
            expect(response.headers['content-type'], `"${endpoint}" response header 'content-type' issue`).to.include('text/plain');

            // WHEN
            // decode response jwt
            const decodedToken = jwtDecode(response.text);
            this.test.capturedDataObjects.push({
              name: `Decoded token`,
              value: decodedToken
            });

            // THEN
            // validate data in the token
            expect(decodedToken, 'Decoded JWT data issue').to.containSubset({
              tenant_id: userPrincipal.tenant.tenant_id,
              sub: userPrincipal.principal_id,
              subscriptions: [{
                subscription_id: userPrincipalSubscription.subscription_id,
                entitlements: userPrincipalSubscriptionEntitlements
              }],
              platform_roles: userPrincipalPlatformRoles,
              sub_type: "user",
              original_sub: servicePrincipal.principal_id,
              accounts: [{
                account_id: userPrincipalAccount.account_id,
                roles: userPrincipalAccountRoles
              }],
              user: {
                last_name: userPrincipal.subject.last_name,
                first_name: userPrincipal.subject.first_name,
                email: userPrincipal.subject.email
              }
            });
          });
        });
      });

      it('C68319: when authenticate itself (@regression, )', async function two() {
        this.test.testRailIds = ['68319'];

        // GIVEN
        // create a principal for whom the session token should be minted
        const userPrincipal = await createPrincipalWithRetry(identityAPI, {
          subjectType: 'USER',
          externalId: faker.string.alphanumeric(20),
          roles: userPrincipalPlatformRoles
        });
        // generate a key for just created principal
        const userPrincipalKey = await generateKeyWithRetry(identityAPI, {
          tenantId: userPrincipal.tenant.tenant_id,
          principalId: userPrincipal.principal_id,
        });
        // create an account and a subscription for it
        const { body: userPrincipalAccount } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: userPrincipalSubscription } = await acsAPI.postSubscription({
          accountId: userPrincipalAccount.account_id,
          serviceId: outboundServiceId
        });
        // add the principal to the account
        await acsAPI.postAccountPrincipal({
          accountId: userPrincipalAccount.account_id,
          principalId: userPrincipal.principal_id,
          roles: userPrincipalAccountRoles
        });
        // assign the principal to the subscription
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: userPrincipalSubscription.subscription_id,
          principalId: userPrincipal.principal_id,
          entitlements: userPrincipalSubscriptionEntitlements
        });

        this.test.capturedDataObjects = [
          { name: `the USER that will be authenticated`, value: userPrincipal },
          { name: `the key`, value: userPrincipalKey },
          { name: `the account the USER is added to`, value: userPrincipalAccount },
          { name: `the roles the USER is granted on the account`, value: userPrincipalAccountRoles },
          { name: `the subscription the USER is assigned to`, value: userPrincipalSubscription },
          { name: `the entitlements the USER is granted on the subscription`, value: userPrincipalSubscriptionEntitlements }
        ];

        // WHEN
        // get session token
        const response = await identityAPI.postLoginJWT({
          subject: userPrincipal,
          key: userPrincipalKey
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response`,
          value: response
        });

        // THEN
        // validate the response
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(201);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.headers['content-type'], `"${endpoint}" response header 'content-type' issue`).to.include('text/plain');

        // WHEN
        // decode response jwt
        const decodedToken = jwtDecode(response.text);
        this.test.capturedDataObjects.push({
          name: `Decoded token`,
          value: decodedToken
        });

        // THEN
        // validate data in the token
        expect(decodedToken, 'Decoded JWT data issue').to.containSubset({
          tenant_id: userPrincipal.tenant.tenant_id,
          sub: userPrincipal.principal_id,
          subscriptions: [{
            subscription_id: userPrincipalSubscription.subscription_id,
            entitlements: userPrincipalSubscriptionEntitlements
          }],
          platform_roles: userPrincipalPlatformRoles,
          sub_type: "user",
          accounts: [{
            account_id: userPrincipalAccount.account_id,
            roles: userPrincipalAccountRoles
          }],
          user: {
            last_name: userPrincipal.subject.last_name,
            first_name: userPrincipal.subject.first_name,
            email: userPrincipal.subject.email
          }
        });
      });

      it('C73966: when authenticate itself and pass issue_lite_token as true (@regression, )', async function three() {
        this.test.testRailIds = ['73966'];

        // GIVEN
        // create a principal for whom the session token should be minted
        const userPrincipal = await createPrincipalWithRetry(identityAPI, {
          subjectType: 'USER',
          externalId: faker.string.alphanumeric(20),
          roles: userPrincipalPlatformRoles
        });
        // generate a key for just created principal
        const userPrincipalKey = await generateKeyWithRetry(identityAPI, {
          tenantId: userPrincipal.tenant.tenant_id,
          principalId: userPrincipal.principal_id,
        });
        // create an account and a subscription for it
        const { body: userPrincipalAccount } = await acsAPI.postAccount({
          createOutboundSubs: false
        });
        const { body: userPrincipalSubscription } = await acsAPI.postSubscription({
          accountId: userPrincipalAccount.account_id,
          serviceId: outboundServiceId
        });
        // add the principal to the account
        await acsAPI.postAccountPrincipal({
          accountId: userPrincipalAccount.account_id,
          principalId: userPrincipal.principal_id,
          roles: userPrincipalAccountRoles
        });
        // assign the principal to the subscription
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: userPrincipalSubscription.subscription_id,
          principalId: userPrincipal.principal_id,
          entitlements: userPrincipalSubscriptionEntitlements
        });

        this.test.capturedDataObjects = [
          { name: `the USER that will be authenticated`, value: userPrincipal },
          { name: `the key`, value: userPrincipalKey },
          { name: `the account the USER is added to`, value: userPrincipalAccount },
          { name: `the roles the USER is granted on the account`, value: userPrincipalAccountRoles },
          { name: `the subscription the USER is assigned to`, value: userPrincipalSubscription },
          { name: `the entitlements the USER is granted on the subscription`, value: userPrincipalSubscriptionEntitlements }
        ];

        // WHEN
        // get session token
        const response = await identityAPI.postLoginJWT({
          subject: userPrincipal,
          key: userPrincipalKey,
          issueLiteToken: true
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response`,
          value: response
        });

        // THEN
        // validate the response
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(201);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.headers['content-type'], `"${endpoint}" response header 'content-type' issue`).to.include('text/plain');

        // WHEN
        // decode response jwt
        const decodedToken = jwtDecode(response.text);
        this.test.capturedDataObjects.push({
          name: `Decoded token`,
          value: decodedToken
        });

        // THEN
        // validate data in the token
        expect(decodedToken, 'Decoded JWT data issue').to.containSubset({
          tenant_id: userPrincipal.tenant.tenant_id,
          sub: userPrincipal.principal_id,
          subscriptions: [],
          platform_roles: userPrincipalPlatformRoles,
          sub_type: "user",
          accounts: [],
          user: {
            last_name: userPrincipal.subject.last_name,
            first_name: userPrincipal.subject.first_name,
            email: userPrincipal.subject.email
          }
        });
      });
    });

    describe('Validate Error', () => {
      context('when authenticate on behalf of another principal', () => {
        it(`C68320: but the key is generated for a different SERVICE principal (@regression, )`, async function four() {
          this.test.testRailIds = ['68320'];

          // GIVEN
          // create a principal that will be authenticated
          const servicePrincipal = await createPrincipalWithRetry(identityAPI, {
            subjectType: 'SERVICE'
          });
          // create a different principal the key will be generated for
          const differentServicePrincipal = await createPrincipalWithRetry(identityAPI, {
            subjectType: 'SERVICE'
          });
          // generate a key for {differentServicePrincipal}
          const differentServicePrincipalKey = await generateKeyWithRetry(identityAPI, {
            tenantId: differentServicePrincipal.tenant.tenant_id,
            principalId: differentServicePrincipal.principal_id,
          });
          // create a principal for whom the session token generation will be attempted
          const userPrincipal = await createPrincipalWithRetry(identityAPI, {
            subjectType: 'USER',
            externalId: faker.string.alphanumeric(20),
            roles: userPrincipalPlatformRoles
          });

          this.test.capturedDataObjects = [
            { name: `the principal that will be authenticated`, value: servicePrincipal },
            { name: `the key`, value: differentServicePrincipalKey },
            { name: `the principal for whom the session token generation will be attempted`, value: userPrincipal }
          ];

          // WHEN
          // try to get a session token when "subject" and "key" don't match
          const response = await identityAPI.postLoginJWT({
            subject: servicePrincipal,
            key: differentServicePrincipalKey,
            loginAs: userPrincipal.principal_id,
            allowErrors: true
          });
          addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
          this.test.capturedDataObjects.push({
            name: `"${endpoint}" response`,
            value: response
          });

          // THEN
          // validate the response
          expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
          expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(401);
          expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        });

        it(`C68321: principal of type USER tries to authenticate on behalf of another principal (@regression, )`, async function five() {
          this.test.testRailIds = ['68321'];

          // GIVEN
          // create a USER principal that will be authenticated
          const principal = await createPrincipalWithRetry(identityAPI, {
            subjectType: 'USER'
          });
          // generate a key for created USER principal
          const principalKey = await generateKeyWithRetry(identityAPI, {
            tenantId: principal.tenant.tenant_id,
            principalId: principal.principal_id,
          });
          // create a principal for whom the session token generation will be attempted
          const userPrincipal = await createPrincipalWithRetry(identityAPI, {
            subjectType: 'USER',
            externalId: faker.string.alphanumeric(20),
            roles: userPrincipalPlatformRoles
          });

          this.test.capturedDataObjects = [
            { name: `the principal that will be authenticated`, value: principal },
            { name: `the key`, value: principalKey },
            { name: `the principal for whom the session token generation will be attempted`, value: userPrincipal }
          ];

          // WHEN
          // try to get a session token
          const response = await identityAPI.postLoginJWT({
            subject: principal,
            key: principalKey,
            loginAs: userPrincipal.principal_id,
            allowErrors: true
          });
          addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
          this.test.capturedDataObjects.push({
            name: `"${endpoint}" response`,
            value: response
          });

          // THEN
          // validate the response
          expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
          expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(401);
          expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        });
      });

      context('when authenticate itself', () => {
        it(`C68322: but the key is generated for a different USER principal (@regression, )`, async function six() {
          this.test.testRailIds = ['68322'];

          // GIVEN
          // create a principal that will be authenticated
          const userPrincipal = await createPrincipalWithRetry(identityAPI, {
            subjectType: 'USER'
          });
          // create a principal for whom the session token generation will be attempted
          const anotherUserPrincipal = await createPrincipalWithRetry(identityAPI, {
            subjectType: 'USER'
          });
          // generate a key for just created principal
          const anotherUserPrincipalKey = await generateKeyWithRetry(identityAPI, {
            tenantId: anotherUserPrincipal.tenant.tenant_id,
            principalId: anotherUserPrincipal.principal_id,
          });

          this.test.capturedDataObjects = [
            { name: `the principal that will be authenticated`, value: userPrincipal },
            { name: `the key`, value: anotherUserPrincipalKey }
          ];

          // WHEN
          // try to get a session token on behalf of user principal
          const response = await identityAPI.postLoginJWT({
            subject: userPrincipal,
            key: anotherUserPrincipalKey,
            allowErrors: true
          });
          addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
          this.test.capturedDataObjects.push({
            name: `"${endpoint}" response`,
            value: response
          });

          // THEN
          // validate the response
          expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
          expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(401);
          expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        });
      });
    });
  });
});
