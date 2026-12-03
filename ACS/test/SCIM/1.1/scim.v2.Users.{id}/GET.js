const ScimAPI = require('../../../../helpers/apis/SCIM/1.1');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { addContext, expect, config } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const { setupSessionToken, createPrincipalWithRetry } = require('../../../../helpers/apis/Identity/1.1/sessionToken');
const getSCIMV2UserByIdResponseSchema = require('../../../../helpers/apis/SCIM/1.1/validation_schema/scim.v2.Users.{id}/GET');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Retrieve user details via @SCIM', () => {
  const endpoint = 'GET /scim/v2/Users/{id}';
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

    it('C63554: when provide valid/existing principal_id (@smoke, @regression, @scim_prod,  )', async function one() {
      this.test.testRailIds = ['63554'];

      // GIVEN
      // create a principal
      const identityPrincipal = await createPrincipalWithRetry(identityAPI, {
        roles: ['USER'],
        externalSystemUrl: registration.external_system
      });
      const { body: acsPrincipal } = await acsAPI.getPrincipalById({
        principalId: identityPrincipal.principal_id
      });
      this.test.capturedDataObjects = [
        { name: `principal object in Identity`, value: identityPrincipal },
        { name: `principal object in ACS`, value: acsPrincipal }
      ];

      // WHEN
      // GET /scim/v2/Users/{id}
      const response = await scimAPI.getV2UserByID({
        id: identityPrincipal.principal_id,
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
        timezone: acsPrincipal.attributes.timezone,
        displayName: acsPrincipal.name,
        roles: identityPrincipal.platform_roles.map(r => ({ value: r.name })),
        'urn:ccsi:params:scim:schemas:extension:custom:2.0:User': {
          attributes: {
            faxInboundFileType: acsPrincipal.attributes.fax_inbound_file_type
          }
        },
        active: true,
        externalId: identityPrincipal.subject.federation.external_id,
        userName: acsPrincipal.email_address,
        emails: [{ value: acsPrincipal.email_address }],
        meta: { resourceType: 'User' },
        schemas: [
          'urn:ietf:params:scim:schemas:core:2.0:User',
          'urn:ccsi:params:scim:schemas:extension:custom:2.0:User'
        ],
        name: {
          givenName: identityPrincipal.subject.first_name,
          familyName: identityPrincipal.subject.last_name
        }
      });
    });

    it('C63557: Validate error when access SCIM call without access token (@regression, )', async function two() {
      this.test.testRailIds = ['63557'];

      // GIVEN
      // create a principal
      const identityPrincipal = await createPrincipalWithRetry(identityAPI, {
        roles: ['USER'],
        externalSystemUrl: registration.external_system
      });

      // WHEN
      // GET /scim/v2/Users/{id}
      const response = await scimAPI.getV2UserByID({
        id: identityPrincipal.principal_id,
        sessionToken: `${sessionToken}change`,
        allowErrors: true
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) }];

      // THEN
      expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
      // expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(401);
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.be.oneOf([403, 401]);
      expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
    });
  });
});
});
