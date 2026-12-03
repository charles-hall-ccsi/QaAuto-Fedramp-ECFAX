const IdentityAPI = require('../../../helpers/apis/Identity/1.1');
const { addContext, expect, config } = require('../../../helpers/common_libs');
const { obfuscateSensitiveData, skip } = require('../../../helpers/utils');
const getPrincipalsResponseSchema = require('../../../helpers/apis/Identity/1.1/validation_schema/principals/GET');
const getPrincipalResponseSchema = require('../../../helpers/apis/Identity/1.1/validation_schema/principals.{principal_id}/GET');
const getRolesResponseSchema = require('../../../helpers/apis/Identity/1.1/validation_schema/roles/GET');

const identityAPI = new IdentityAPI();
let tenantId
let principalId

describe('Identity API Prod', () => {

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
    principalId = config.get('account_details.principal_id');
  })

  context(`Retrieve a Principal Entity by its ID`, () => {
    const endpoint = 'GET /principals/{principal_id}';
    [
      {
        principalType: 'USER',
        testRailId: '58216'
      },
      {
        principalType: 'SERVICE',
        testRailId: '58220'
      }
    ].forEach(({ principalType, testRailId }) => {
      it(`C${testRailId}: should retrieve a principal of type "${principalType}" @prod `, async function one() {
        this.test.testRailIds = [testRailId];

        let principalID

        if (principalType === 'USER') {
          principalID = principalId
        }

        if (principalType === 'SERVICE') {
          principalID = config.get('account_details.service_principal_id')
        }
        // GIVEN
        if (!principalID) skip(this, `"principal_id" of "${principalType}" is not provided`);

        // WHEN
        const response = await identityAPI.getPrincipal({
          principalId: principalID,
          allowErrors: true
        });
        
        // Skip if principal doesn't exist
        if (response.status === 404) {
          skip(this, `Principal "${principalID}" of type "${principalType}" does not exist in the ${config.get('env')} environment`);
        }
        
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getPrincipalResponseSchema);
        expect(response.body, `"${endpoint}" response body data issue`).to.containSubset({
          principal_id: principalID,
          subject_type: principalType
        });
      });
    });
  });

  context(`Retrieve a list of Principals`, () => {
    const endpoint = 'GET /principals';

    it(`C63493: should get ONLY principals associated with the provided "tenant_id" @prod`, async function two() {
      this.test.testRailIds = ['63493'];

      // WHEN
      const response = await identityAPI.getPrincipals({
        tenantId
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
          .that.equal(tenantId);
      });
    });

    it(`C63485: should get ONLY principals associated with the provided "tenant_id" and whose names include the text specified in the "name" query parameter @prod`, async function three() {
      this.test.testRailIds = ['63485'];

      // GIVEN
      const { body: { display_name: userPrincipalName } } = await identityAPI.getPrincipal({
        principalId: config.get('account_details.principal_id')
      })

      // WHEN
      const response = await identityAPI.getPrincipals({
        tenantId,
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
  });

  context(`List all roles on the platform`, () => {
    const endpoint = 'GET /roles';

    it(`C61896: should get all available roles on the platform @prod`, async function four() {
      this.test.testRailIds = ['61896'];

      // WHEN
      const response = await identityAPI.getRoles();
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getRolesResponseSchema);
    });
  });
});
