const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker, lodash: { sample }, config } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const dataGenerator = require('../../../../helpers/apis/Identity/1.1/datasource/payloadGenerator');
const postPrincipalsUsersResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/principals.users/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let DEFAULT_TENANT_ID 
let tenantId 

describe('Create a New ECFax User ', () => {
  const endpoint = 'POST /principals/users';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    let externalSystem;
    let token;
    // let allPlatformRoles;
    // let allAccountRoles;

    before ('create an API user/token', async () => {
      DEFAULT_TENANT_ID = config.get('account_details.tenant_id');
      tenantId = config.get('account_details.tenant_id')
       // get some seed data:
      //  const getRolesResponse = await identityAPI.getRoles();
      //  allPlatformRoles = getRolesResponse.body.filter(role => role.role_type === 'PLATFORM');
      //  allAccountRoles = getRolesResponse.body.filter(role => role.role_type === 'ACCOUNT');

      const getSsoRelyingPartyRegistrationsResponse = await identityDbCrudAPI.getSsoRelyingPartyRegistrations();
      // eslint-disable-next-line no-underscore-dangle
      console.log(getSsoRelyingPartyRegistrationsResponse.body._embedded.db_sso_relying_party_registrations)
      // eslint-disable-next-line no-underscore-dangle
      externalSystem = getSsoRelyingPartyRegistrationsResponse.body._embedded.db_sso_relying_party_registrations.find(i => i.external_system && i.tenant_id === DEFAULT_TENANT_ID).external_system;
     });

     

    describe('Validate Success', () => {
      it(`C62818: when create ECFax user providing only required properties in the request body (@smoke, )`, async function one() {
        this.test.testRailIds = ['62818'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const payload = dataGenerator.postPrincipalUserPayload({
          accountId,
          // since we have more than one registration record for the tenant in TEST env, we must specify exact external_system
          externalSystem
        });
        const correlationId = faker.string.uuid();
        
        // WHEN
        // make a "postPrincipalsUsers" request
        token = config.get('apis.jwt.access_token')
        const response = await identityAPI.postPrincipalsUsers({
          payload,
          additionalHeaders: {
            authorization: `Bearer ${token}`,
            'X-Correlation-Id': correlationId
          }
        });
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];
        
        // THEN
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrincipalsUsersResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          status: 'ACTIVE',
          display_name: `${payload.first_name} ${payload.last_name}`,
          tenant: {
            tenant_id: DEFAULT_TENANT_ID
          },
          subject_type: 'USER',
          platform_roles: [{
            name: 'USER'
          }],
          subject: {
            federation: {             
              external_id: payload.external_id,
              external_system: externalSystem
            },
            last_name: payload.last_name,
            first_name: payload.first_name,
            email: payload.email_address
          }
        });

        // Validate shallow copy of the principal in ACS
        // WHEN
        const getPrincipalResponse = await acsAPI.getPrincipalById({
          principalId: response.body.principal_id
        });
        this.test.capturedDataObjects.push({
          name: `"getPrincipalById" ACS API response`,
          value: getPrincipalResponse
        });
        // THEN
        expect(getPrincipalResponse.body, 'getPrincipalResponse.body issue').to.containSubset({
          name: `${payload.first_name} ${payload.last_name}`,
          tenant_id: tenantId,
          email_address: payload.email_address,
          principal_type: 'USER',
          principal_id: response.body.principal_id,
          status: 'ACTIVE',
          accounts: [{
            account_id: payload.account_id,
            roles: ['USER']
          }],
          attributes: {
            fax_inbound_file_type: 'PDF',
            timezone: '',
            default_cover_page: '',
            notifications_enabled: true
          }
        });
      });

      it(`C67706: when create ECFax user providing all possible properties in the request body (@regression, )`, async function two() {
        this.test.testRailIds = ['67706'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const payload = dataGenerator.postPrincipalUserPayload({
          firstName: faker.person.firstName(),
          lastName: faker.person.lastName(),
          displayName: `${faker.person.firstName()} ${faker.person.lastName()} (yes i'm not match "first_name" and "last_name")`,
          jobTitle: faker.person.jobTitle(),
          externalSystem,
          externalId: `${Date.now()}`,
          externalUsername: `${Date.now()}`,
          platform_roles: [{
            name: 'USER'
          }],
          // platformRoleNames: sampleSize(allPlatformRoles, 2).map(role => role.name),
          accountId,
          // accountRoleNames: sampleSize(allAccountRoles, 2).map(role => role.name),
          accounts: [{            
            roles: ['USER']
          }],
          genericAttributes: [
            {
              name: 'fax_inbound_file_type',
              value: 'TIFF'
            },
            {
              name: 'timezone',
              value: sample(['America/Los_Angeles', 'America/New_York'])
            },
            {
              name: 'default_cover_page',
              value: faker.string.uuid()
            },
            {
              name: 'notifications_enabled',
              value: false
            }
          ]
        });

        // WHEN
        // make a "postPrincipalsUsers" request
        const response = await identityAPI.postPrincipalsUsers({
          payload
          // additionalHeaders: { authorization: `Bearer ${token}` }
        });
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        // validate response:
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrincipalsUsersResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          status: 'ACTIVE',
          display_name: payload.display_name,
          tenant: {
            tenant_id: tenantId
          },
          subject_type: 'USER',
          platform_roles: [{
            'name' :'USER'
          }],
          subject: {
            federation: {
              external_id: payload.external_id,
              external_system: externalSystem
            },
            last_name: payload.last_name,
            first_name: payload.first_name,
            job_title: payload.job_title,
            email: payload.email_address
          }
        });

        // Validate shallow copy of the principal in ACS
        // WHEN
        const getPrincipalResponse = await acsAPI.getPrincipalById({
          principalId: response.body.principal_id
        });
        this.test.capturedDataObjects.push({
          name: `"getPrincipalById" ACS API response`,
          value: getPrincipalResponse
        });
        // THEN
        expect(getPrincipalResponse.body, 'getPrincipalResponse.body issue').to.containSubset({
          name: payload.display_name,
          tenant_id: tenantId,
          email_address: payload.email_address,
          principal_type: 'USER',
          principal_id: response.body.principal_id,
          status: 'ACTIVE',
          accounts: [{
            account_id: payload.account_id,
            roles: ['USER']
          }],
          attributes: payload.generic_attributes.reduce((a, v) => ({ ...a, [v.name]: v.value}), {})
        });
      });
    });

    describe('Validate Error', () => {
      context('when provide invalid value (@regression, )', () => {
        const testRailId = '62820';

        it(`C${testRailId}: account_id`, async function three() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const accountId = '11111111-1111-1111-1111-111111111111';

          // WHEN
          const response = await identityAPI.postPrincipalsUsers({
            accountId,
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
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });

        it(`C${testRailId}: account role name`, async function four() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const { body: { account_id: accountId } } = await acsAPI.postAccount();
          const accountRoleNames = ['USER', 'NOT_EXIST'];

          // WHEN
          const response = await identityAPI.postPrincipalsUsers({
            accountId,
            accountRoleNames,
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
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });

        it(`C${testRailId}: platform role name`, async function five() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const { body: { account_id: accountId } } = await acsAPI.postAccount();
          const platformRoleNames = ['USER', 'NOT_EXIST'];

          // WHEN
          const response = await identityAPI.postPrincipalsUsers({
            accountId,
            platformRoleNames,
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
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });

        it(`C${testRailId}: attribute name`, async function six() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const { body: { account_id: accountId } } = await acsAPI.postAccount();
          const genericAttributes = [{
            name: 'not_existing_attribute_name',
            value: 'string'
          }];

          // WHEN
          const response = await identityAPI.postPrincipalsUsers({
            accountId,
            genericAttributes,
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
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });
      });
    });
  });
});
