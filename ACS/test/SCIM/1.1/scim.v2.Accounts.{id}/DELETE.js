const ScimAPI = require('../../../../helpers/apis/SCIM/1.1');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { addContext, expect, config } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const { setupSessionToken } = require('../../../../helpers/apis/Identity/1.1/sessionToken');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('DELETE Account via @SCIM', () => {
  const endpoint = 'DELETE /scim/v2/Accounts/{id}';
  let registration;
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

      it('C67017: Delete Account using scim > should deactivate account in ACS (@regression)', async function one() {
        this.test.testRailIds = ['67017'];

        // GIVEN
        const { body: account } = await acsAPI.postAccount({
          withAttributes: true
        });
        this.test.capturedDataObjects = [
          { name: `the account object in ACS`, value: account }
        ];

        // WHEN
        // DELETE /scim/v2/Accounts/{id}
        const response = await scimAPI.deleteV2AccountByID({ id: account.account_id,sessionToken });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(204);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

        // WHEN
        // GET /account/v2/Users/{id}
        const getSCIMAccountResponse = await scimAPI.getV2AccountByID({
          id: account.account_id,
          sessionToken
        });
        addContext(this, { title: `"SCIM API GET /account/{account_id}" response`, value: obfuscateSensitiveData(getSCIMAccountResponse) });
        this.test.capturedDataObjects.push({ name: `"SCIM API GET /account/{account_id}" response`, value: obfuscateSensitiveData(getSCIMAccountResponse) });

        // THEN
        expect(getSCIMAccountResponse.body, `"GET /account/v2/Users/{id} response body issue`).to.containSubset({ active: false });
        expect(getSCIMAccountResponse.body, `"GET /account/v2/Users/{id} response body issue`).to.containSubset({ externalId: account.attributes.external_id });

        // WHEN
        // ACS API GET /account/{account_id}
        const getAcsAccountResponse = await acsAPI.getAccount({ accountId: account.account_id });
        addContext(this, { title: `"ACS API GET /account/{account_id}" response`, value: obfuscateSensitiveData(getAcsAccountResponse) });
        this.test.capturedDataObjects.push({ name: `"ACS API GET /account/{account_id}" response`, value: obfuscateSensitiveData(getAcsAccountResponse) });

        // THEN
        expect(getAcsAccountResponse.body, `"ACS API GET /account/{account_id}" response body issue`).to.containSubset({
          status: 'INACTIVE',
          name: account.name
        });
      });
    });

    describe('Validate Error message', () => {

      it('C67022: error on delete inactive account using SCIM (@regression)', async function two() {
        this.test.testRailIds = ['67022'];

        // GIVEN
        const { body: account } = await acsAPI.postAccount({
          withAttributes: true
        });
        this.test.capturedDataObjects = [
          { name: `the account object in ACS`, value: account }
        ];
        // DELETE /scim/v2/Accounts/{id}
        await acsAPI.deleteAccount({ accountId: account.account_id });

        // WHEN
        // DELETE same account again
        const response = await scimAPI.deleteV2AccountByID({
          id: account.account_id,
          sessionToken,
          allowErrors: true
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) }];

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
