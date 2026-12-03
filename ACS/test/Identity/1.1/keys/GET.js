const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { config, expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData, randomCase } = require('../../../../helpers/utils');
const getKeysResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/keys/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');
const { createPrincipalWithRetry, generateKeyWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
let tenantId

describe('Retrieve a list of keys', () => {
  const endpoint = 'GET /keys';

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');   
  })

  after('delete created test data', async () => {
    await identityDbCrudAPI.deleteKeyStores(identityAPI.created_key_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    const issuer = `issuer_${Date.now()}`;
    let keyName = `key_name_${Date.now()}`;
    let principalId;
    let tenantedKey;
    let unTenantedKey;

    before('create a principal and the keys', async () => {
      // preconditions (SUT is GET keys list); retry-resilient against transient 4xx.
      const principal = await createPrincipalWithRetry(identityAPI);
      principalId = principal.principal_id;
      // create a tenanted key
      tenantedKey = await generateKeyWithRetry(identityAPI, {
        issuer,
        keyName,
        tenantId,
        principalId
      });
      keyName = `key_name_${Date.now()}`;
      // create an untenanted key
      unTenantedKey = await generateKeyWithRetry(identityAPI, {
        issuer,
        keyName,
        principalId
      });
    });

    describe('Validate Success', () => {
      context('when retrieve/filter keys by using single query parameter', () => {
        const testRailId = '61545';
        [
          'principal_id',
          'tenant_id',
          'issuer',
          'key_name'
        ].forEach(parameterName => {
          it(`C${testRailId}: query parameter name => "${parameterName}" (@smoke, @regression)`, async function one() {
            this.test.testRailIds = [testRailId];

            // GIVEN
            this.test.capturedDataObjects = [{
              name: `Created keys (as part of the precondition steps)`,
              value: [tenantedKey, unTenantedKey]
            }];
            const parameters = {};
            if (parameterName === 'principal_id') parameters.principal_id = principalId;
            if (parameterName === 'tenant_id') parameters.tenant_id = tenantId;
            if (parameterName === 'issuer') parameters.issuer = issuer;
            if (parameterName === 'key_name') parameters.key_name = keyName;
            const correlationId = faker.string.uuid();

            // WHEN
            // make a "getKeys" request
            const response = await identityAPI.getKeys({
              parameters,
              additionalHeaders: { 'X-Correlation-Id': correlationId }
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.capturedDataObjects.push({
              name: `"${endpoint}" response`,
              value: response
            });

            // AND
            // validate response
            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getKeysResponseSchema);
            response.body.forEach(key => {
              expect(key).to.include({
                ...(parameterName === 'principal_id' ? { principal_id: principalId } : {}),
                ...(parameterName === 'tenant_id' ? { tenant_id: tenantId } : {}),
                ...(parameterName === 'issuer' ? { issuer } : {}),
                ...(parameterName === 'key_name' ? { key_name: keyName } : {})
              })
            });
            if (parameterName !== 'tenant_id') {
              expect(response.body, 'Response.body issue').to.have.lengthOf.at.least(1)
            }
          });
        });
      });

      context('when retrieve/filter keys by using multiple query parameters', () => {
        const testRailId = '61559';

        [
          ['issuer', 'key_name', 'tenant_id', 'principal_id'],
          ['issuer', 'key_name'],
          ['key_name', 'tenant_id'],
          ['tenant_id', 'principal_id']
        ].forEach(parameterNames => {
          it(`C${testRailId}: query parameter names => "${parameterNames}" (@regression, )`, async function two() {
            this.test.testRailIds = [testRailId];

            // GIVEN
            this.test.capturedDataObjects = [{
              name: `Created keys (as part of the precondition steps)`,
              value: [tenantedKey, unTenantedKey]
            }];
            const parameters = {};
            if (parameterNames.includes('issuer')) parameters.issuer = issuer;
            if (parameterNames.includes('key_name')) parameters.key_name = keyName;
            if (parameterNames.includes('tenant_id')) parameters.tenant_id = tenantId;
            if (parameterNames.includes('principal_id')) parameters.principal_id = principalId;

            // WHEN
            // make a "getKeys" request
            const response = await identityAPI.getKeys({
              parameters
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.capturedDataObjects.push({
              name: `"${endpoint}" response`,
              value: response
            });

            // AND
            // validate response
            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getKeysResponseSchema);
            response.body.forEach(key => {
              expect(key).to.include({
                ...(parameterNames.includes('issuer') ? { issuer } : {}),
                ...(parameterNames.includes('key_name') ? { key_name: keyName } : {}),
                ...(parameterNames.includes('tenant_id') ? { tenant_id: tenantId } : {}),
                ...(parameterNames.includes('issuer') ? { principal_id: principalId } : {}),
              })
            });
            if (parameterNames.includes('tenant_id')) {
              expect(response.body, 'Response.body issue').to.have.lengthOf.at.least(1);
            } else {
              expect(response.body, 'Response.body issue').to.have.lengthOf.at.least(1);
            }
          });
        });
      });

      it('C61547: should retrieve the keys irrespective to case sensitivity for "key_name" (@regression, )', async function three() {
        this.test.testRailIds = ['61547'];
        // GIVEN
        this.test.capturedDataObjects = [{
          name: `Created keys (as part of the precondition steps)`,
          value: [tenantedKey, unTenantedKey]
        }];

        // WHEN
        // make a "getKeys" request
        const response = await identityAPI.getKeys({
          keyName: randomCase(keyName)
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response`,
          value: response
        });

        // AND
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getKeysResponseSchema);
        response.body.forEach(key => {
          expect(key).to.include({ key_name: keyName });
        });
        expect(response.body, 'Response.body issue').to.have.lengthOf(1);
      });

      it('C61556: should return empty array if there are no keys matching provided query parameters (@regression, )', async function four() {
        this.test.testRailIds = ['61556'];

        // GIVEN
        const notExistingKeyName = faker.string.alphanumeric(10);

        // WHEN
        // make a "getKeys" request
        const response = await identityAPI.getKeys({
          keyName: notExistingKeyName
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // AND
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body issue').to.deep.equal([]);
      });
    });

    describe('Validate Error', () => {
      context('when pass invalid data in query string parameters', () => {
        const testRailId = '61557';

        [
          { parameterName: 'principal_id', value: '11111111-1111' },
          { parameterName: 'tenant_id', value: '11111111-1111-dsfsafsa' }
        ].forEach(({ parameterName, value }) => {
          it(`C${testRailId}: ${parameterName}=${value} (@regression, )`, async function five() {
            this.test.testRailIds = [testRailId];

            // GIVEN
            const parameters = {};
            parameters[parameterName] = value;

            // WHEN
            const response = await identityAPI.getKeys({
              parameters,
              allowErrors: true
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.capturedDataObjects = [{
              name: `"${endpoint}" response`,
              value: response
            }];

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
  });
});
