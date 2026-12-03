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

describe('Search Accounts via @SCIM', () => {
  const endpoint = 'GET /scim/v2/Accounts';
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

      context('should return filtered results set', () => {
        let account;

        before('create an account', async () => {
          const postAccountResponse = await acsAPI.postAccount({
            withAttributes: true
          });
          account = postAccountResponse.body;
        });

        [
          { field: 'displayName' },
          { field: 'orgLevel' },
          { field: 'externalId' }
        ].forEach(({ field }) => {
          it(`C67167: when search by "${field}" using "start with (sw)" operator (@smoke, @regression, @scim_prod )`, async function one() {
            this.test.testRailIds = ['67167'];

            // GIVEN
            this.test.capturedDataObjects = [{ name: `The account we will be searching for`, account }];
            let filter = `${field} sw `;
            let searchText;
            if (field === 'displayName') {
              const displayName = account.name;
              searchText = displayName.substring(0, 3);
            }
            if (field === 'orgLevel') {
              const orgLevel = account.attributes.org_level;
              searchText = orgLevel.substring(0, 5);
            }
            if (field === 'externalId') {
              const externalId = account.attributes.external_id;
              searchText = externalId.substring(0, 5);
            }
            filter += searchText;

            // WHEN
            // GET /scim/v2/Accounts?filter=...
            const response = await scimAPI.getV2Accounts({
              filter,
              sessionToken
            });
            addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
            this.test.capturedDataObjects.push({
              name: `"${endpoint}" response`,
              value: obfuscateSensitiveData(response)
            });

            // THEN
            expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
            expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.headers['content-type'], `"${endpoint}" response header issue`).to.be.oneOf(['application/scim+json', 'application/json']);
            expect(response.body, `"${endpoint}" response body issue`).to.have.property('Resources').that.is.an('array');
            expect(response.body.Resources, `"${endpoint}" response body "Resources" issue`).to.have.lengthOf.at.least(1);
            response.body.Resources.forEach(accountFilter => {
              if (field === 'externalId') expect(accountFilter[field], `one of the returned accounts has incorrect "${field}"`).to.startWith(searchText);
              if (field === 'orgLevel') expect(accountFilter[field], `one of the returned accounts has incorrect "${field}"`).to.startWith(searchText);
              if (field === 'displayName') expect(accountFilter[field], `one of the returned accounts has incorrect "${field}"`).to.startWith(searchText);
            });
          });

          it(`C67167: when search by "${field}" using "end with (ew)" operator (@regression, @scim_prod )`, async function two() {
            this.test.testRailIds = ['67167'];

            // GIVEN
            this.test.capturedDataObjects = [{ name: `The principal we will be searching for`, account }];

            let filter = `${field} ew `;
            let searchText;
            if (field === 'displayName') {
              const displayName = account.name;
              searchText = displayName.slice(-15);
            }
            if (field === 'orgLevel') {
              const orgLevel = account.attributes.org_level;
              searchText = orgLevel.slice(-15);
            }
            if (field === 'externalId') {
              const externalId = account.attributes.external_id;
              searchText = externalId.slice(-15);
            }
            filter += searchText;

            // WHEN
            // GET /scim/v2/Accounts?filter=...
            const response = await scimAPI.getV2Accounts({
              filter,
              sessionToken
            });
            addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
            this.test.capturedDataObjects.push({
              name: `"${endpoint}" response`,
              value: obfuscateSensitiveData(response)
            });

            // THEN
            expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
            expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.headers['content-type'], `"${endpoint}" response header issue`).to.be.oneOf(['application/scim+json', 'application/json']);
            expect(response.body, `"${endpoint}" response body issue`).to.have.property('Resources').that.is.an('array');
            expect(response.body.Resources, `"${endpoint}" response body "Resources" issue`).to.have.lengthOf.at.least(1);
            response.body.Resources.forEach(accountFilter => {
              if (field === 'externalId') expect(accountFilter[field], `one of the returned accounts has incorrect "${field}"`).to.endWith(searchText);
              if (field === 'orgLevel') expect(accountFilter[field], `one of the returned accounts has incorrect "${field}"`).to.endWith(searchText);
              if (field === 'displayName') expect(accountFilter[field], `one of the returned accounts has incorrect "${field}"`).to.endWith(searchText);
            });
          });
        });
      });
    });
  });
});
