const ScimAPI = require('../../../../helpers/apis/SCIM/1.1');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { addContext, expect, config } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const { setupSessionToken, createPrincipalWithRetry } = require('../../../../helpers/apis/Identity/1.1/sessionToken');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('DELETE user via @SCIM', () => {
  const endpoint = 'DELETE /scim/v2/Users/{id}';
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

    it('C68995: Delete User > should deactivate user in Identity and ACS (@regression)', async function one() {
      this.test.testRailIds = ['68995'];

      // GIVEN
      // create a principal
      const identityPrincipal = await createPrincipalWithRetry(identityAPI, {
        roles: ['USER'],
        externalSystemUrl: registration.external_system
      });

      // WHEN
      // delete the principal (user)
      const response = await scimAPI.deleteV2UserByID({ id: identityPrincipal.principal_id, sessionToken });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(204);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

      // WHEN
      // GET /scim/v2/Users/{id}
      const getSCIMPrincipalresponse = await scimAPI.getV2UserByID({
        id: identityPrincipal.principal_id,
        sessionToken
      });

      // THEN
      expect(getSCIMPrincipalresponse.body, `"GET /scim/v2/Users/{id} response body issue`).to.containSubset({ active: false });

      // WHEN
      // ACS API GET /principals/byid/{principal_id}
      const getAcsPrincipalResponse = await acsAPI.getPrincipalById({ principalId: identityPrincipal.principal_id });
      addContext(this, { title: `"ACS API GET /principals/byid/{principal_id}" response`, value: obfuscateSensitiveData(getAcsPrincipalResponse) });
      this.test.capturedDataObjects.push({ name: `"ACS API GET /principals/byid/{principal_id}" response`, value: obfuscateSensitiveData(getAcsPrincipalResponse) });

      // THEN
      expect(getAcsPrincipalResponse.body, `"ACS API GET /principals/byid/{principal_id}" response body issue`).to.containSubset({
        status: 'INACTIVE',
        subscriptions: [],
        accounts: []
      });
    });
  });
});
});
