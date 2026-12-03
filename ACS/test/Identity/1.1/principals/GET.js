const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { config, expect, addContext, lodash: { sampleSize } } = require('../../../../helpers/common_libs');
const { skip, obfuscateSensitiveData } = require('../../../../helpers/utils');
const getPrincipalsResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/principals/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');

let DEFAULT_TENANT_ID

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();

describe('Retrieve a list of Principals', () => {
  const endpoint = 'GET /principals';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    // let tenant1;
    let tenant2;
    let token;

    before('get tenants and generate a token', async () => {
      DEFAULT_TENANT_ID = config.get('account_details.tenant_id');
      // get tenants
      const getTenantsResponse = await acsDbCrudAPI.getTenants();      
      // [tenant1, tenant2] = getTenantsResponse.body._embedded.db_tenants;
      // eslint-disable-next-line no-underscore-dangle
      [tenant2] = getTenantsResponse.body._embedded.db_tenants;
      // Generate auth token using any principal associated with {tenant1}
      // const { body: { principal_id: principalId, subject: { email: emailAddress } } } = await identityAPI.postPrincipal({
      //   tenantId: tenant1.tenant_id,
      //   roles: ['TENANT_ADMIN']
      // });
      token = config.get('apis.jwt.access_token');
    });

    describe('Validate Success', () => {
      it(`C63493: should get ONLY principals associated with the provided "tenant_id" (@smoke, @regression)`, async function one() {
        this.test.testRailIds = ['63493'];

        // WHEN
      const response = await identityAPI.getPrincipals({
        tenantId : DEFAULT_TENANT_ID
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getPrincipalsResponseSchema);
      response.body.forEach(principal => {
        expect(principal, `"${endpoint}" response body includes principal with different tenant_id`)
          .to.have.property('tenant')
          .that.is.an('object')
          .that.have.property('tenant_id')
          .that.equal(DEFAULT_TENANT_ID);
      });
      });

      // -- Error : It is creating principal in second tenant which is not allow by JWT token.
      // -- Resolution : remove principal creation code in other tenant and just check current list.
      it(`C63485: should get ONLY principals associated with the provided "tenant_id" and whose names include the text specified in the "name" query parameter (@fixit, @smoke, @regression)`, async function two() {
        this.test.testRailIds = ['63485'];

        // GIVEN
      const { body: { display_name: userPrincipalName } } = await identityAPI.getPrincipal({
        principalId : config.get('account_details.principal_id')
      })

      // WHEN
      const response = await identityAPI.getPrincipals({
        tenantId: DEFAULT_TENANT_ID,
        name: userPrincipalName
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getPrincipalsResponseSchema);
      response.body.forEach(principal => {
        expect(principal.display_name.toLowerCase(), `"${endpoint}" response body includes principal with different name`).to.include(userPrincipalName.toLowerCase());
      });        
      });

      [
        'SERVICE',
        'USER'
      ].forEach(subjectType => {
        it(`C63487: should get ONLY principals associated with the provided "tenant_id" and whose "subject_type" is "${subjectType}" (@regression,  )`, async function three() {
          this.test.testRailIds = ['63487'];

          // WHEN
          // make a "getPrincipals" request
          const response = await identityAPI.getPrincipals({
            tenantId: DEFAULT_TENANT_ID,
            subjectType
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          // AND
          // validate response
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalsResponseSchema);
          for (const principal of sampleSize(response.body, 20)) {
            expect(principal.subject_type, 'Some of the returned principals have different "subject_type"').to.equal(subjectType);
            expect(principal.tenant.tenant_id, 'Some of the returned principals have different "tenant_id"').to.equal(DEFAULT_TENANT_ID);
          }
        });
      });

      [
        'ACTIVE',
        'INACTIVE'
      ].forEach(status => {
        it(`C66820: should get ONLY principals associated with the provided "tenant_id" and whose "status" is "${status}" (@regression, )`, async function four() {
          this.test.testRailIds = ['66820'];

          // WHEN
          const response = await identityAPI.getPrincipals({
            tenantId: DEFAULT_TENANT_ID,
            status
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          // AND
          // validate response
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalsResponseSchema);
          for (const principal of response.body) {
            expect(principal.status, 'Some of the returned principals have different "status"').to.equal(status);
          }
        });
      });

      it(`C66822: should get only USER principals by default (@p4_priority, @fixit)`, async function five() {
        this.test.testRailIds = ['66822'];
        // WHEN
        const response = await identityAPI.getPrincipals();

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // AND
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalsResponseSchema);
        // verify response includes only USER principals
        for (const principal of response.body) {
          expect(principal.subject_type, 'Some of the returned principals have different "subject_type"').to.equal('USER');
        }
      });
    });

    describe('Validate Error', () => {
      it(`C66724: when provided "tenant_id" does not match token's "tenant_id" (@p4_priority, )`, async function six() {
        this.test.testRailIds = ['66724'];

        // GIVEN
        if (!tenant2) skip(this, `There should be at least two tenants to execute this test`);

        // WHEN
        const response = await identityAPI.getPrincipals({
          tenantId: tenant2.tenant_id,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // AND
        // validate response
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it(`C63495: when not provide "tenant_id" (@regression, )`, async function seven() {
        this.test.testRailIds = ['63495'];

        // WHEN
        const response = await identityAPI.getPrincipals({
          additionalHeaders: { authorization: `Bearer ${token}` },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // AND
        // validate response
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
