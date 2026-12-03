const ScimAPI = require('../../../../helpers/apis/SCIM/1.1');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { addContext, expect, faker, lodash: { sample }, config } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const { setupSessionToken } = require('../../../../helpers/apis/Identity/1.1/sessionToken');
const postSCIMV2UsersResponseSchema = require('../../../../helpers/apis/SCIM/1.1/validation_schema/scim.v2.Users/POST');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();


describe('Provision new user via @SCIM', () => {
  const endpoint = 'POST /scim/v2/Users';
  let registration;
  let rootAccountId;
  let scimAPI;
  let tenantId;

  after('delete created test data', async () => {
    // DEBUG: Log what we're about to delete
    console.log('=== SCIM CLEANUP DEBUG ===');
    console.log('identityAPI.created_principal_ids:', identityAPI.created_principal_ids.length, 'principals');
    console.log('scimAPI.created_principal_ids:', scimAPI.created_principal_ids.length, 'principals');
    console.log('acsAPI.created_account_ids:', acsAPI.created_account_ids.length, 'accounts');
    console.log('scimAPI.created_account_ids:', scimAPI.created_account_ids.length, 'accounts');
    console.log('identityAPI.created_key_ids:', identityAPI.created_key_ids.length, 'keys');
    
    await identityDbCrudAPI.deleteKeyStores(identityAPI.created_key_ids);
    await acsDbCrudAPI.deleteAccountsAndRelatedData([...acsAPI.created_account_ids, ...scimAPI.created_account_ids]);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
    
    console.log('=== SCIM CLEANUP COMPLETE ===');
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

    it('C68836: when user account already exists (@regression)', async function uno() {
      this.test.testRailIds = ['68836'];      
      // GIVEN
      const givenName = faker.person.firstName();
      const familyName = faker.person.lastName();
      const email = `${givenName}.${familyName}.${Date.now()}@gmail.com`;
      const externalId = faker.string.alphanumeric(20);
      const faxInboundFileType = sample(['TIFF', 'PDF']);
      const { body: rootAccount } = await acsAPI.getAccount({ accountId: rootAccountId });
      const { body: parentAccount } = await acsAPI.postAccount({
        tenantId,
        parentId: rootAccount.account_id,
        orgLevel: faker.string.alphanumeric(10),
      });     
      const { body: destinationAccount } = await acsAPI.postAccount({
        tenantId,
        parentId: parentAccount.account_id,
        orgLevel: faker.string.alphanumeric(10),
      });
      const payload = {
        "schemas": [
          "urn:ietf:params:scim:schemas:core:2.0:User",
          "urn:ccsi:params:scim:schemas:extension:custom:2.0:User"
        ],
        "name": {
          "givenName": givenName,
          "familyName": familyName
        },
        "displayName": `${givenName} ${familyName}`,
        "emails": [
          {
            "value": email
          }
        ],
        "userName": email,
        "timezone": "America/Chicago",
        "externalId": externalId,
        "urn:ccsi:params:scim:schemas:extension:custom:2.0:User": {
          "accountIdTargetStructure": {
            "orgName": rootAccount.name,
            "orgLevel": rootAccount.attributes.org_level,
            "child": {
              "orgName": parentAccount.name,
              "orgLevel": parentAccount.attributes.org_level,
              "child": {
                "orgName": destinationAccount.name,
                "orgLevel": destinationAccount.attributes.org_level
              }
            }
          },
          "attributes": {
            "faxInboundFileType": faxInboundFileType
          }
        }
      };
      this.test.capturedDataObjects = [
        { name: `the root account`, value: rootAccount },
        { name: `parent of destination account parent`, value: parentAccount },
        { name: `the destination account`, value: destinationAccount },
        { name: `${endpoint} payload`, value: payload }
      ];

      // WHEN
      // POST /scim/v2/Users
      const response = await scimAPI.postV2Users({
        payload,
        sessionToken
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects.push({ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.be.a.oneOf([200, 201]);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(postSCIMV2UsersResponseSchema);

      // WHEN
      // GET /principals/byid/{principal_id}
      const getPrincipalByIdResponse = await acsAPI.getPrincipalById({
        principalId: response.body.id
      })
      addContext(this, { title: `"ACS API GET /principals/byid/{principal_id}" response`, value: obfuscateSensitiveData(getPrincipalByIdResponse) });
      this.test.capturedDataObjects.push({ name: `"ACS API GET /principals/byid/{principal_id}" response`, value: obfuscateSensitiveData(getPrincipalByIdResponse) });

      // THEN
      expect(getPrincipalByIdResponse.body, `"ACS API GET /principals/byid/{principal_id}" response body issue`).to.containSubset({
        name: payload.displayName,
        tenant_id: tenantId,
        email_address: email,
        principal_type: 'USER',
        status: 'ACTIVE',
        principal_id: response.body.id,
        accounts: [{
          account_id: response.body['urn:ccsi:params:scim:schemas:extension:custom:2.0:User'].attributes.primaryAccount,
          name: destinationAccount.name,
          roles: ['USER']
        }],
        attributes: {
          fax_inbound_file_type: faxInboundFileType,
          timezone: payload.timezone,
          primary_account: response.body['urn:ccsi:params:scim:schemas:extension:custom:2.0:User'].attributes.primaryAccount
        }
      });
    });

    it('C63553: when user account not yet exists (should be created automatically) (@regression)', async function duo() {
      this.test.testRailIds = ['63553'];

      // GIVEN
      const givenName = faker.person.firstName();
      const familyName = faker.person.lastName();
      const email = `${givenName}.${familyName}.${Date.now()}@gmail.com`;
      const externalId = faker.string.alphanumeric(20);
      const faxInboundFileType = sample(['TIFF', 'PDF']);
      const { body: rootAccount } = await acsAPI.getAccount({ accountId: rootAccountId });
      const { body: parentAccount } = await acsAPI.postAccount({
        tenantId,
        parentId: rootAccount.account_id,
        orgLevel: faker.string.alphanumeric(10),
        allowSubaccountAutocreate: true
      });
      const newAccountName = `Automatically created account ${Date.now()}`;
      const newAccountOrgLevel = Date.now();
      const payload = {
        schemas: [
          'urn:ietf:params:scim:schemas:core:2.0:User',
          'urn:ccsi:params:scim:schemas:extension:custom:2.0:User'
        ],
        name: { givenName, familyName },
        displayName: `${givenName} ${familyName}`,
        emails: [{ value: email }],
        userName: email,
        timezone: 'America/Chicago',
        externalId,
        'urn:ccsi:params:scim:schemas:extension:custom:2.0:User': {
          accountIdTargetStructure: {
            orgName: rootAccount.name,
            orgLevel: rootAccount.attributes.org_level,
            child: {
              orgName: parentAccount.name,
              orgLevel: parentAccount.attributes.org_level,
              child: {
                orgName: newAccountName,
                orgLevel: newAccountOrgLevel
              }
            }
          },
          attributes: {
            faxInboundFileType
          }
        }
      };
      this.test.capturedDataObjects = [
        { name: `the root account`, value: rootAccount },
        { name: `parent of destination account parent`, value: parentAccount },
        { name: `destination account name`, value: newAccountName },
        { name: `destination account org_level`, value: newAccountOrgLevel },
        { name: `${endpoint} payload`, value: payload }
      ];

      // WHEN
      // POST /scim/v2/Users
      const response = await scimAPI.postV2Users({
        payload,
        sessionToken
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects.push({ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.be.a.oneOf([200, 201]);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(postSCIMV2UsersResponseSchema);
      expect(response.body, `"${endpoint}" response body issue`).to.containSubset({
        timezone: payload.timezone,
        displayName: payload.displayName,
        roles: [{ value: 'USER', display: 'USER' }],
        'urn:ccsi:params:scim:schemas:extension:custom:2.0:User': {
          attributes: { faxInboundFileType }
        },
        active: true,
        externalId,
        userName: email,
        emails: [{ value: email }],
        meta: { resourceType: 'User' },
        schemas: [
          'urn:ietf:params:scim:schemas:core:2.0:User',
          'urn:ccsi:params:scim:schemas:extension:custom:2.0:User'
        ],
        name: { givenName, familyName }
      });

      // WHEN
      const getPrincipalByIdResponse = await acsAPI.getPrincipalById({
        principalId: response.body.id
      })
      addContext(this, { title: `"ACS API GET /principals/byid/{principal_id}" response`, value: obfuscateSensitiveData(getPrincipalByIdResponse) });
      this.test.capturedDataObjects.push({ name: `"ACS API GET /principals/byid/{principal_id}" response`, value: obfuscateSensitiveData(getPrincipalByIdResponse) });

      // THEN
      expect(getPrincipalByIdResponse.body, `"ACS API GET /principals/byid/{principal_id}" response body issue`).to.containSubset({
        name: payload.displayName,
        tenant_id: tenantId,
        email_address: email,
        principal_type: 'USER',
        status: 'ACTIVE',
        principal_id: response.body.id,
        accounts: [{
          account_id: response.body['urn:ccsi:params:scim:schemas:extension:custom:2.0:User'].attributes.primaryAccount,
          name: newAccountName,
          roles: ['USER']
        }],
        attributes: {
          fax_inbound_file_type: faxInboundFileType,
          timezone: payload.timezone,
          primary_account: response.body['urn:ccsi:params:scim:schemas:extension:custom:2.0:User'].attributes.primaryAccount
        }
      });
    });

    it('C75479: when supply invalid AccountIdTargetStructure (@regression)', async function tre() {
      this.test.testRailIds = ['75479'];

      // GIVEN
      const givenName = faker.person.firstName();
      const familyName = faker.person.lastName();
      const email = `${givenName}.${familyName}.${Date.now()}@gmail.com`;
      const externalId = faker.string.alphanumeric(20);
      const faxInboundFileType = sample(['TIFF', 'PDF']);
      const { body: rootAccount } = await acsAPI.getAccount({ accountId: rootAccountId });
      const { body: parentAccount } = await acsAPI.postAccount({
        tenantId,
        parentId: rootAccount.account_id,
        orgLevel: faker.string.alphanumeric(10),
      });
      const destinationAccount = `inavlid account - ${faker.string.alphanumeric(10)}`;
      const payload = {
        "schemas": [
          "urn:ietf:params:scim:schemas:core:2.0:User",
          "urn:ccsi:params:scim:schemas:extension:custom:2.0:User"
        ],
        "name": {
          "givenName": givenName,
          "familyName": familyName
        },
        "displayName": `${givenName} ${familyName}`,
        "emails": [
          {
            "value": email
          }
        ],
        "userName": email,
        "timezone": "America/Chicago",
        "externalId": externalId,
        "urn:ccsi:params:scim:schemas:extension:custom:2.0:User": {
          "accountIdTargetStructure": {
            "orgName": rootAccount.name,
            "orgLevel": rootAccount.attributes.org_level,
            "child": {
              "orgName": parentAccount.name,
              "orgLevel": parentAccount.attributes.org_level,
              "child": {
                "orgName": destinationAccount,
                "orgLevel": faker.string.alphanumeric(10)
              }
            }
          },
          "attributes": {
            "faxInboundFileType": faxInboundFileType
          }
        }
      };
      this.test.capturedDataObjects = [
        { name: `the root account`, value: rootAccount },
        { name: `parent of destination account parent`, value: parentAccount },
        { name: `the destination account`, value: destinationAccount },
        { name: `${endpoint} payload`, value: payload }
      ];

      // WHEN
      // POST /scim/v2/Users
      const response = await scimAPI.postV2Users({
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
      expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.response.body.detail, 'Detail error message have issue').to.include('Create failed to add a new principal due ');
    });
  });
});
});
