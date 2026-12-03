const ScimAPI = require('../../../../helpers/apis/SCIM/1.1');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { addContext, expect, config } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const { setupSessionToken } = require('../../../../helpers/apis/Identity/1.1/sessionToken');
const getSCIMV2UserByIdResponseSchema = require('../../../../helpers/apis/SCIM/1.1/validation_schema/scim.v2.Accounts.{id}/GET');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Retrieve account details via @SCIM', () => {
  const endpoint = 'GET /scim/v2/Accounts/{id}';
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

    it('C67016: when provide valid/existing account_id (@smoke, @regression, @scim_prod )', async function one() {
      this.test.testRailIds = ['67016'];

      // GIVEN
      const { body: account } = await acsAPI.postAccount({
        withAttributes: true
      });
      this.test.capturedDataObjects = [
        { name: `the account object in ACS`, value: account }
      ];

      // WHEN
      // GET /scim/v2/Users/{id}
      const response = await scimAPI.getV2AccountByID({
        id: account.account_id,
        sessionToken
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects.push({ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getSCIMV2UserByIdResponseSchema);
      expect(response.body, `"${endpoint}" response body issue`).to.containSubset({
        displayName: account.name,
        parent: { value: account.parent_id },
        active: true,
        orgLevel: account.attributes.org_level,
        externalId: account.attributes.external_id,
        id: account.account_id,
        meta: { resourceType: 'Account' },
        schemas: [
          'urn:ccsi:params:scim:schemas:custom:2.0:Account'
        ]
      });
    });
  });
});
});
