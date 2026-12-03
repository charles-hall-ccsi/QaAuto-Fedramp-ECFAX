const ScimAPI = require('../../../../helpers/apis/SCIM/1.1');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { addContext, expect, faker, config } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const { setupSessionToken, createPrincipalWithRetry } = require('../../../../helpers/apis/Identity/1.1/sessionToken');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();


describe('Search users via @SCIM', () => {
  const endpoint = 'GET /scim/v2/Users';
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

    it(`C63555: should retrieve only specified attributes (@smoke, @regression, @scim_prod ) - ${run}`, async function one() {
      this.test.testRailIds = ['63555'];

      // GIVEN
      const attributes = ['name','externalId','id','active'];

      // WHEN
      // GET /scim/v2/Users?attributes=name,externalId,id,active
      const response = await scimAPI.getV2Users({
        attributes: attributes.join(','),
        sessionToken
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.headers['content-type'], `"${endpoint}" response header issue`).to.be.oneOf(['application/scim+json', 'application/json']);
      expect(response.body, `"${endpoint}" response body issue`).to.have.property('Resources').that.is.an('array');
      expect(response.body.Resources, `"${endpoint}" response body "Resources" issue`).to.have.lengthOf.at.least(1);
      response.body.Resources.forEach(user => {
        expect(user).to.have.all.keys([...attributes, 'schemas']);
      });
    });

    context('should return filtered results set', () => {
      let principal;

      before('create a user', async () => {
        // Retry on transient failures (opaque 400s under load otherwise abort the block).
        principal = await createPrincipalWithRetry(identityAPI, {
          roles: ['USER'],
          tenantId,
          externalId: faker.string.alphanumeric(25),
          externalSystemUrl: registration.external_system
        });
      });

      [
        { field: 'email', testRailId: '68903' },
        { field: 'userName', testRailId: '68906' },
        { field: 'externalId', testRailId: '68907' }
      ].forEach(({ field, testRailId }) => {
        it(`C${testRailId}: when search by "${field}" using "start with" operator (@smoke, @regression, @scim_prod )`, async function two() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          this.test.capturedDataObjects = [{ name: `The principal we will be searching for`, principal }];

          let filter = `${field} sw `;
          let searchText;
          if (field === 'email') {
            const { email } = principal.subject;
            searchText = email.substring(0, 10);
          }
          if (field === 'userName') {
            const userName = principal.subject.email;
            searchText = userName.substring(0, 10);
          }
          if (field === 'externalId') {
            const externalId = principal.subject.federation.external_id;
            searchText = externalId.substring(0, 10);
          }
          filter += searchText;

          // WHEN
          // GET /scim/v2/Users?filter=...
          const response = await scimAPI.getV2Users({
            filter,
            sessionToken
          });
          addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
          this.test.capturedDataObjects.push({ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });

          // THEN
          expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
          expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.headers['content-type'], `"${endpoint}" response header issue`).to.be.oneOf(['application/scim+json', 'application/json']);
          expect(response.body, `"${endpoint}" response body issue`).to.have.property('Resources').that.is.an('array');
          expect(response.body.Resources, `"${endpoint}" response body "Resources" issue`).to.have.lengthOf.at.least(1);
          response.body.Resources.forEach(user => {
            if (field === 'externalId') expect(user[field], `one of the returned users has incorrect "${field}"`).to.startWith(searchText);
            if (field === 'userName') expect(user[field], `one of the returned users has incorrect "${field}"`).to.startWith(searchText);
            if (field === 'email') expect(user.emails[0].value, `one of the returned users has incorrect "${field}"`).to.startWith(searchText);
          });
        });

        it(`C${testRailId}: when search by "${field}" using "end with" operator (@regression, @scim_prod)`, async function three() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          this.test.capturedDataObjects = [{ name: `The principal we will be searching for`, principal }];

          let filter = `${field} ew `;
          let searchText;
          if (field === 'email') {
            const { email } = principal.subject;
            searchText = email.slice(-15);
          }
          if (field === 'userName') {
            const userName = principal.subject.email;
            searchText = userName.slice(-15);
          }
          if (field === 'externalId') {
            const externalId = principal.subject.federation.external_id;
            searchText = externalId.slice(-15);
          }
          filter += searchText;

          // WHEN
          // GET /scim/v2/Users?filter=...
          const response = await scimAPI.getV2Users({
            filter,
            sessionToken
          });
          addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
          this.test.capturedDataObjects.push({ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });

          // THEN
          expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
          expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.headers['content-type'], `"${endpoint}" response header issue`).to.be.oneOf(['application/scim+json', 'application/json']);
          expect(response.body, `"${endpoint}" response body issue`).to.have.property('Resources').that.is.an('array');
          expect(response.body.Resources, `"${endpoint}" response body "Resources" issue`).to.have.lengthOf.at.least(1);
          response.body.Resources.forEach(user => {
            if (field === 'externalId') expect(user[field], `one of the returned users has incorrect "${field}"`).to.endWith(searchText);
            if (field === 'userName') expect(user[field], `one of the returned users has incorrect "${field}"`).to.endWith(searchText);
            if (field === 'email') expect(user.emails[0].value, `one of the returned users has incorrect "${field}"`).to.endWith(searchText);
          });
        });

        it(`C${testRailId}: when search by "${field}" using "equal to" operator (@regression, @scim_prod)`, async function four() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          this.test.capturedDataObjects = [{ name: `The principal we will be searching for`, principal }];

          let filter = `${field} eq `;
          let searchText;
          if (field === 'email') {
            searchText = principal.subject.email;
          }
          if (field === 'userName') {
            searchText = principal.subject.email;
          }
          if (field === 'externalId') {
            searchText = principal.subject.federation.external_id;
          }
          filter += searchText;

          // WHEN
          // GET /scim/v2/Users?filter=...
          const response = await scimAPI.getV2Users({
            filter,
            sessionToken
          });
          addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
          this.test.capturedDataObjects.push({ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });

          // THEN
          expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
          expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.headers['content-type'], `"${endpoint}" response header issue`).to.be.oneOf(['application/scim+json', 'application/json']);
          expect(response.body, `"${endpoint}" response body issue`).to.have.property('Resources').that.is.an('array');
          expect(response.body.Resources, `"${endpoint}" response body "Resources" issue`).to.have.lengthOf.at.least(1);
          response.body.Resources.forEach(user => {
            if (field === 'externalId') expect(user[field], `one of the returned users has incorrect "${field}"`).to.include(searchText);
            if (field === 'userName') expect(user[field], `one of the returned users has incorrect "${field}"`).to.include(searchText);
            if (field === 'email') expect(user.emails[0].value, `one of the returned users has incorrect "${field}"`).to.include(searchText);
          });
        });
      });
    });
  });
});
});
