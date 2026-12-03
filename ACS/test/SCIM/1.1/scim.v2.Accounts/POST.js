const ScimAPI = require('../../../../helpers/apis/SCIM/1.1');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { addContext, expect, faker, config } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const { setupSessionToken } = require('../../../../helpers/apis/Identity/1.1/sessionToken');
const postSCIMV2AccountsResponseSchema = require('../../../../helpers/apis/SCIM/1.1/validation_schema/scim.v2.Accounts/POST');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();


describe('Create new account via @SCIM', () => {
  const endpoint = 'POST /scim/v2/accounts';
  let registration;
  let rootAccountId;
  let scimAPI;
  let tenantId;

  after('delete created test data', async () => {
      await identityDbCrudAPI.deleteKeyStores(identityAPI.created_key_ids);
      await acsDbCrudAPI.deleteAccountsAndRelatedData([...acsAPI.created_account_ids, ...scimAPI.created_account_ids]);
      await acsDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
      await identityDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
  });

  before('get registration', async () => {
      tenantId = config.get('account_details.tenant_id');
      rootAccountId = config.get('account_details.account_id');
      const { body: registrations } = await identityAPI.getSSORelyingPartyRegistrations();
      registration = registrations.find(r => r.tenant_id === tenantId);
      
      // Initialize scimAPI once to accumulate IDs across all runs
      scimAPI = new ScimAPI({ URL2: config.get('apis.web.baseUrl') });
  });

  [
    { run: 'Identity' },
    { run: 'WEB' },
    { run: 'proxy' }
  ].forEach(({ run }) => {
    describe(`${endpoint} - ${run} run`, () => {
      let sessionToken;

  before('get a session token', async () => {
    // Create principal + key + session token, retrying the sequence on transient
    // failures (propagation/contention races surface as opaque 400s otherwise).
    ({ sessionToken } = await setupSessionToken(identityAPI, {
      tenantId,
      externalSystemUrl: registration.external_system
    }));
  });

    describe('Validate SUCCESS message', () => {
      it('C67015: Validate success and Create new account using SCIM (@regression)', async function one() {
          this.test.testRailIds = ['67015'];

          // GIVEN
          const displayName = `ACS SCIM Test Account (can be deleted) ${faker.string.uuid()}`;
          const orgLevel = faker.string.alphanumeric(10);
          const externalId = faker.string.alphanumeric(20);
          const { body: rootAccount } = await acsAPI.getAccount({ accountId: rootAccountId });
          const payload = {
              "parent": { "value": rootAccount.account_id },
              "displayName": displayName,
              "active": true,
              "externalId": externalId,
              "orgLevel": orgLevel
          };
          this.test.capturedDataObjects = [
              { name: `the root account`, value: rootAccount },
              { name: `${endpoint} payload`, value: payload }
          ];

          // WHEN
          // POST /scim/v2/Users
          const response = await scimAPI.postV2Accounts({
              payload,
              sessionToken
          });
          addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
          this.test.capturedDataObjects.push({ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });

          // THEN
          expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(201);
          expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(postSCIMV2AccountsResponseSchema);

          // WHEN
          // GET /accounts/{accountId}
          const getAccountByIdResponse = await acsAPI.getAccount({
              accountId: response.body.id
          })
          addContext(this, { title: `"ACS API GET /accounts/{accountId}" response`, value: obfuscateSensitiveData(getAccountByIdResponse) });
          this.test.capturedDataObjects.push({ name: `"ACS API GET /accounts/{accountId}" response`, value: obfuscateSensitiveData(getAccountByIdResponse) });

          // THEN
          expect(getAccountByIdResponse.status, 'Response status code is incorrect').to.equal(200);
          expect(getAccountByIdResponse.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(getAccountByIdResponse.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      });
    });

    describe('Validate Error message', () => {
      it('C67020: Validate error when create same name account using SCIM (@regression)', async function two() {
          this.test.testRailIds = ['67020'];

          // GIVEN
          // Get Root account
          const { body: rootAccount } = await acsAPI.getAccount({ accountId: rootAccountId });
          // Create sub-account
          const { body: parentAccount } = await acsAPI.postAccount({
              tenantId,
              parentId: rootAccount.account_id,
              orgLevel: faker.string.alphanumeric(10),
          });
          const existingName = parentAccount.name;
          const orgLevel = faker.string.alphanumeric(10);
          const externalId = faker.string.alphanumeric(20);
          // generate payload
          const payload = {
              "parent": { "value": rootAccount.account_id },
              "displayName": existingName,
              "active": true,
              "externalId": externalId,
              "orgLevel": orgLevel
          };
          this.test.capturedDataObjects = [
              { name: `the root account`, value: rootAccount },
              { name: `sub account account parent`, value: parentAccount },
              { name: `${endpoint} payload`, value: payload }
          ];

          // WHEN
          // POST /scim/v2/Accounts
          const response = await scimAPI.postV2Accounts({
              payload,
              sessionToken,
              allowErrors: true
          });
          addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
          this.test.capturedDataObjects.push({ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });

          // THEN
          expect(response, 'Response is not an Error').to.be.an('error');
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      });
    });
  });
  });
});
