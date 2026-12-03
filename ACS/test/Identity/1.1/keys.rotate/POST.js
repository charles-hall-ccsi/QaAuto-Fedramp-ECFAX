const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker, moment } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getKeysResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/keys/GET');
const postKeysRotateResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/keys.rotate/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');
const { generateKeyWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let tenantId

describe('Rotate an existing key', () => {
  const endpoint = 'POST /keys/rotate';

  before('set latest data from config file', async () => {
      tenantId = config.get('account_details.tenant_id');   
    })
  after('delete created test data', async () => {
    await identityDbCrudAPI.deleteKeyStores(identityAPI.created_key_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => {
      it(`C61568: should generate a new key and set expiration in 1 day for all existing keys with the same issuer/principal combination (@smoke, @regression)`, async function one() {
        this.test.testRailIds = ['61568'];

        // GIVEN
        const principalId = config.get('account_details.principal_id');
        const issuer = `issuer_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;

        // create key1 without end_date for the current principal
        const key1 = await generateKeyWithRetry(identityAPI, {
          issuer,
          principalId
        });
        // create key2 with end_date in 2 days
        const key2 = await generateKeyWithRetry(identityAPI, {
          issuer,
          principalId,
          endDate: moment().utc().add(2, 'day').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
        });
        this.test.capturedDataObjects = [{
          name: `Created two keys (precondition)`,
          value: [key1, key2]
        }];
        // new key name
        const keyName = `key_name_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.postKeysRotate({
          keyName,
          issuer,
          principalId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response`,
          value: response
        });
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeysRotateResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          key_name: keyName,
          issuer,
          algorithm: 'RS512',
          key_type: 'SERVICE',
          principal_id: principalId,
          end_date: null
        });
        // rotated_keys must list key1 and key2 with "end_date" set to expire in 1 day
        expect(response.body.rotated_keys, 'Response.body.rotated_keys issue').to.containSubset([
          { key_id: key1.key_id },
          { key_id: key2.key_id }
        ]);
        response.body.rotated_keys.forEach(rotatedKey => {
          expect(new Date(rotatedKey.end_date).getTime(), 'Response.body.rotated_keys.end_date issue').to.be.closeTo(moment().utc().add(1, 'day').toDate().getTime(), 60 * 1000);
        });

        // WHEN
        const getKeysResponse = await identityAPI.getKeys({
          principalId,
          issuer
        });

        // THEN
        this.test.capturedDataObjects.push({
          name: `"GET /keys" response`,
          value: getKeysResponse
        });
        // filter keys by the issuer used in this test
        const relevantKeys = getKeysResponse.body;
        expect(relevantKeys, 'getKeysResponse.body should include 3 keys with the same issuer').to.have.lengthOf(3);
        expect(relevantKeys, 'getKeysResponse.body issue').to.containSubset([
          { key_id: key1.key_id },
          { key_id: key2.key_id },
          { key_id: response.body.key_id }
        ]);
        const updatedKey1 = relevantKeys.find(key => key.key_id === key1.key_id);
        const updatedKey2 = relevantKeys.find(key => key.key_id === key2.key_id);
        const newKey = relevantKeys.find(key => key.key_id === response.body.key_id);
        // key1's and key2's "end_date" attribute must be set to expire in 1 day
        expect(new Date(updatedKey1.end_date).getTime(), 'getKeysResponse.body.key1.end_date issue').to.be.closeTo(moment().utc().add(1, 'day').toDate().getTime(), 60 * 1000);
        expect(new Date(updatedKey2.end_date).getTime(), 'getKeysResponse.body.key2.end_date issue').to.be.closeTo(moment().utc().add(1, 'day').toDate().getTime(), 60 * 1000);
        // newKey's "end_date" attribute must be set to NULL
        expect(newKey.end_date, 'getKeysResponse.body.newKey.end_date issue').to.equal(null);
      });

      it(`C67385: should generate a new key and NOT touch any existing keys if they have different issuer/principal combination (@regression,  )`, async function two() {
        this.test.testRailIds = ['67385'];

        // GIVEN
        const issuer = `issuer_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        // use the current authenticated principal (API enforces principal_id must match auth)
        const principalId = config.get('account_details.principal_id');
        // create key1 with the test issuer
        const key1 = await generateKeyWithRetry(identityAPI, {
          issuer,
          principalId
        });
        // create key2 with a DIFFERENT issuer
        const differentIssuer = `issuer_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        const key2 = await generateKeyWithRetry(identityAPI, {
          issuer: differentIssuer,
          principalId
        });
        this.test.capturedDataObjects = [{
          name: `Created two keys with different issuers (precondition)`,
          value: [key1, key2]
        }];
        // new key name
        const newKeyName = `key_name_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        const newKeyEndDate = moment().utc().add(2, 'day').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');

        // WHEN
        const response = await identityAPI.postKeysRotate({
          keyName: newKeyName,
          issuer,
          endDate: newKeyEndDate,
          principalId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response`,
          value: response
        });
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeysRotateResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          key_name: newKeyName,
          issuer,
          algorithm: 'RS512',
          key_type: 'SERVICE',
          principal_id: principalId,
          end_date: newKeyEndDate
        });

        // WHEN
        const getKeysResponse = await identityAPI.getKeys({
          principalId,
          issuer
        });

        // THEN
        this.test.capturedDataObjects.push({
          name: `"GET /keys" response`,
          value: getKeysResponse
        });
        // response body should include all 3 keys
        expect(getKeysResponse.body, 'getKeysResponse.body not passed validation').to.be.jsonSchema(getKeysResponseSchema);
        // response should include key1 (same issuer, rotated) and the new key
        expect(getKeysResponse.body, 'getKeysResponse.body issue').to.have.lengthOf(2);
        expect(getKeysResponse.body, 'getKeysResponse.body issue').to.containSubset([
          { key_id: key1.key_id },
          { key_id: response.body.key_id }
        ]);
        const updatedKey1 = getKeysResponse.body.find(key => key.key_id === key1.key_id);
        const newKey = getKeysResponse.body.find(key => key.key_id === response.body.key_id);
        // key1's "end_date" attribute must be set to expire in 1 day (rotated)
        expect(new Date(updatedKey1.end_date).getTime(), 'getKeysResponse.body.key1.end_date issue').to.be.closeTo(moment().utc().add(1, 'day').toDate().getTime(), 60 * 1000);
        // newKey's "end_date" attribute must match what was requested
        expect(newKey.end_date, 'getKeysResponse.body.newKey.end_date issue').to.equal(newKeyEndDate);

        // Verify key2 (different issuer) was NOT touched
        const getKey2Response = await identityAPI.getKeys({
          principalId,
          issuer: differentIssuer
        });
        const key2Current = getKey2Response.body.find(key => key.key_id === key2.key_id);
        expect(key2Current.end_date, 'key2 with different issuer should NOT be touched').to.equal(null);
      });

      // bug: PSRV-1701
      it(`C67413: should only rotate the key belonging to issuer/principal and not issuer/principal/tenant combinations (@p4_priority, @fixit)`, async function three() {
        this.test.testRailIds = ['67413'];

        // GIVEN
        const issuer = `issuer_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        // use the current authenticated principal (API enforces principal_id must match auth)
        const principalId = config.get('account_details.principal_id');
        // create key1 without tenantId
        const key1 = await generateKeyWithRetry(identityAPI, {
          issuer,
          principalId
        });
        // create key2 with tenantId
        const key2 = await generateKeyWithRetry(identityAPI, {
          issuer,
          tenantId,
          principalId
        });
        this.test.capturedDataObjects = [{
          name: `Created two keys (precondition)`,
          value: [key1, key2]
        }];
        // new key name
        const keyName = `key_name_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        const startDate = moment().utc().add(2, 'day').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');

        // WHEN
        const response = await identityAPI.postKeysRotate({
          keyName,
          issuer,
          startDate,
          principalId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response`,
          value: response
        });
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeysRotateResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          key_name: keyName,
          issuer,
          algorithm: 'RS512',
          key_type: 'SERVICE',
          principal_id: principalId,
          start_date: startDate,
          end_date: null
        });

        // WHEN
        const getKeysResponse = await identityAPI.getKeys({
          principalId,
          issuer
        });

        // THEN
        this.test.capturedDataObjects.push({
          name: `"GET /keys" response`,
          value: getKeysResponse
        });
        // response body should include all 3 keys
        expect(getKeysResponse.body, 'getKeysResponse.body not passed validation').to.be.jsonSchema(getKeysResponseSchema);
        expect(getKeysResponse.body, 'getKeysResponse.body issue').to.have.lengthOf(3);
        expect(getKeysResponse.body, 'getKeysResponse.body issue').to.containSubset([
          { key_id: key1.key_id },
          { key_id: key2.key_id },
          { key_id: response.body.key_id }
        ]);
        const updatedKey1 = getKeysResponse.body.find(key => key.key_id === key1.key_id);
        const updatedKey2 = getKeysResponse.body.find(key => key.key_id === key2.key_id);
        const newKey = getKeysResponse.body.find(key => key.key_id === response.body.key_id);
        // key1's "end_date" attribute must be set to expire in 1 day
        expect(new Date(updatedKey1.end_date).getTime(), '"end_date" issue: all existing keys with the same issuer/principal must be set to expire in 1 day').to.be.closeTo(moment().utc().add(1, 'day').toDate().getTime(), 60 * 1000);
        // key2's "end_date" attribute should remain being NULL
        expect(updatedKey2.end_date, '"end_date" issue: should not touch keys that have "tenant_id" if it is not provided in the request').to.equal(null);
        // newKey's "end_date" attribute must be set to NULL
        expect(newKey.end_date, '"end_date" issue: new key "end_date" must be set to NULL if the value is not provided in the request').to.equal(null);
        // newKey's "start_date" attribute must be set to provide startDate
        expect(newKey.start_date, '"start_date" issue: new key "start_date" must be the same as provided in the request').to.equal(startDate);
      });

      it(`C67382: should generate a new key and set expiration in 1 day for all existing keys with the same issuer/principal/tenant combination (@fixit, @smoke, @regression)`, async function four() {
        this.test.testRailIds = ['67382'];

        // GIVEN
        const principalId = config.get('account_details.principal_id');
        const issuer = `issuer_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        
        // create tenanted key1 without end_date for the current principal
        const key1 = await generateKeyWithRetry(identityAPI, {
          issuer,
          tenantId,
          principalId
        });
        // create tenanted key2 with end_date in 2 days
        const key2 = await generateKeyWithRetry(identityAPI, {
          issuer,
          tenantId,
          principalId,
          endDate: moment().utc().add(2, 'day').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
        });
        this.test.capturedDataObjects = [{
          name: `Created two keys (precondition)`,
          value: [key1, key2]
        }];
        // new key name
        const keyName = `key_name_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;

        // WHEN
        const response = await identityAPI.postKeysRotate({
          keyName,
          issuer,
          tenantId,
          principalId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response`,
          value: response
        });
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeysRotateResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          key_name: keyName,
          issuer,
          algorithm: 'RS512',
          key_type: 'SERVICE',
          principal_id: principalId,
          tenant_id: tenantId,
          end_date: null
        });

        // WHEN
        const getKeysResponse = await identityAPI.getKeys({
          principalId,
          issuer
        });

        // THEN
        this.test.capturedDataObjects.push({
          name: `"GET /keys" response`,
          value: getKeysResponse
        });
        // filter keys by the issuer used in this test
        const relevantKeys = getKeysResponse.body;
        expect(relevantKeys, 'should include 3 keys with the same issuer/tenant').to.have.lengthOf(3);
        expect(relevantKeys, 'getKeysResponse.body issue').to.containSubset([
          { key_id: key1.key_id },
          { key_id: key2.key_id },
          { key_id: response.body.key_id }
        ]);
        const updatedKey1 = relevantKeys.find(key => key.key_id === key1.key_id);
        const updatedKey2 = relevantKeys.find(key => key.key_id === key2.key_id);
        const newKey = relevantKeys.find(key => key.key_id === response.body.key_id);
        // key1's and key2's "end_date" attribute must be set to expire in 1 day
        expect(
          new Date(updatedKey1.end_date).getTime(),
          '"end_date" issue: all existing keys with the same issuer/principal/tenant must be set to expire in 1 day'
        ).to.be.closeTo(moment().utc().add(1, 'day').toDate().getTime(), 60 * 1000);
        expect(new Date(updatedKey2.end_date).getTime(), '"end_date" issue: all existing keys with the same issuer/principal/tenant must be set to expire in 1 day').to.be.closeTo(moment().utc().add(1, 'day').toDate().getTime(), 60 * 1000);
        // newKey's "end_date" attribute must be set to NULL
        expect(newKey.end_date, '"end_date" issue: new key "end_date" must be set to NULL if the value is not provided in the request').to.equal(null);
      });

      it(`C67384: should not update "end_date" if the key is already expired (@regression, )`, async function five() {
        this.test.testRailIds = ['67384'];

        // GIVEN
        const issuer = `issuer_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        // use the current authenticated principal (API enforces principal_id must match auth)
        const principalId = config.get('account_details.principal_id');
        // create a key
        const { key_id: keyId } = await generateKeyWithRetry(identityAPI, {
          issuer,
          principalId
        });
        // deactivate the key
        const { body: deactivateKey } = await identityAPI.postKeyDeactivate({
          keyId
        });
        this.test.capturedDataObjects = [{
          name: `Created and deactivated key (precondition)`,
          value: deactivateKey
        }];
        // new key name
        const keyName = `key_name_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        const endDate = moment().utc().add(2, 'day').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');

        // WHEN
        const response = await identityAPI.postKeysRotate({
          keyName,
          issuer,
          principalId,
          endDate
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response`,
          value: response
        });
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeysRotateResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          key_name: keyName,
          issuer,
          algorithm: 'RS512',
          key_type: 'SERVICE',
          principal_id: principalId,
          end_date: endDate
        });

        // WHEN
        const getKeysResponse = await identityAPI.getKeys({
          principalId,
          issuer
        });

        // THEN
        this.test.capturedDataObjects.push({
          name: `"GET /keys" response`,
          value: getKeysResponse
        });
        // response body should include all 3 keys
        expect(getKeysResponse.body, 'getKeysResponse.body not passed validation').to.be.jsonSchema(getKeysResponseSchema);
        expect(getKeysResponse.body, 'getKeysResponse.body issue').to.have.lengthOf(2);
        expect(getKeysResponse.body, 'getKeysResponse.body issue').to.containSubset([
          { key_id: keyId },
          { key_id: response.body.key_id }
        ]);
        const oldDeactivatedKey = getKeysResponse.body.find(key => key.key_id === keyId);
        const newKey = getKeysResponse.body.find(key => key.key_id === response.body.key_id);
        // previously deactivated key's "end_date" attribute should not change (use startsWith to handle precision differences)
        expect(oldDeactivatedKey.end_date.substring(0, 23), 'should not update "end_date" for existing keys that are already expired').to.equal(deactivateKey.end_date.substring(0, 23));
        // newKey's "end_date" attribute must be set to provided {endDate}
        expect(newKey.end_date, '"end_date" issue: new key "end_date" must be the same as provided in the request').to.equal(endDate);
      });

      it(`C67373: should generate a new key even if no existing keys found for the same principal (@regression,  )`, async function six() {
        this.test.testRailIds = ['67373'];

        // GIVEN
        // use the current authenticated principal (API enforces principal_id must match auth)
        const principalId = config.get('account_details.principal_id');
        // new key issuer and name
        const issuer = `issuer_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        const keyName = `key_name_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        const startDate = moment().utc().add(1, 'day').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');
        const endDate = moment().utc().add(2, 'day').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');

        // WHEN
        const response = await identityAPI.postKeysRotate({
          keyName,
          issuer,
          principalId,
          startDate,
          endDate
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeysRotateResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          key_name: keyName,
          issuer,
          algorithm: 'RS512',
          key_type: 'SERVICE',
          principal_id: principalId,
          start_date: startDate,
          end_date: endDate
        });
      });
    });

    describe('Validate Error', () => {
      it('C67381: on attempt to rotate un-tenanted key using existing/same "key_name" (@smoke, @regression)', async function seven() {
        this.test.testRailIds = ['67381'];

        // GIVEN
        const principalId = config.get('account_details.principal_id');
        // create a key
        const issuer = `issuer_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        const keyName = `key_name_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        const existingKey = await generateKeyWithRetry(identityAPI, {
          issuer,
          keyName,
          principalId
        });
        this.test.capturedDataObjects = [{
          name: 'Existing key (precondition)',
          value: existingKey
        }];

        // WHEN
        const response = await identityAPI.postKeysRotate({
          issuer,
          keyName,
          principalId,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response`,
          value: response
        });
        // validate response
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C67383: on attempt to rotate tenanted key using existing/same "key_name" (@regression, )', async function eight() {
        this.test.testRailIds = ['67383'];

        // GIVEN
        // use the current authenticated principal (API enforces principal_id must match auth)
        const principalId = config.get('account_details.principal_id');
        // create a key
        const issuer = `issuer_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        const keyName = `key_name_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        const existingKey = await generateKeyWithRetry(identityAPI, {
          issuer,
          keyName,
          principalId,
          tenantId
        });
        this.test.capturedDataObjects = [{
          name: 'Existing key (precondition)',
          value: existingKey
        }];

        // WHEN
        const response = await identityAPI.postKeysRotate({
          issuer,
          keyName,
          principalId,
          tenantId,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response`,
          value: response
        });
        // validate response
        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      [
        // bug: PSRV-1703
        {
          title: '"end_date" less than "start_date"',
          startDate: moment().utc().add(2, 'day').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]'),
          endDate: moment().utc().add(1, 'day').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
        },
        {
          title: '"end_date" less than <current_date>',
          startDate: undefined,
          endDate: moment().utc().subtract(1, 'minute').format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
        }
      ].forEach(({ title, startDate, endDate }) => {
        it(`C67386: when ${title} (@p4_priority, @fixit)`, async function nine() {
          this.test.testRailIds = ['67386'];

          // GIVEN
          // use the current authenticated principal (API enforces principal_id must match auth)
          const principalId = config.get('account_details.principal_id');
          // create a key
          const issuer = `issuer_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
          const keyName = `key_name_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;

          // WHEN
          const response = await identityAPI.postKeysRotate({
            issuer,
            keyName,
            principalId,
            startDate,
            endDate,
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.capturedDataObjects.push({
            name: `"${endpoint}" response`,
            value: response
          });
          // validate response
          expect(response, 'Response is not an Error').to.be.an('error');
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });
      });

      it('C67395: when provided principal_id does not exist (@regression, )', async function ten() {
        this.test.testRailIds = ['67395'];

        // GIVEN
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';
        const issuer = `issuer_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;
        const keyName = `key_name_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`;

        // WHEN
        const response = await identityAPI.postKeysRotate({
          issuer,
          keyName,
          principalId: principalIdInvalid,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];
        // validate response
        expect(response, 'Response is not an Error').to.be.an('error');
        // Expect 403 (not 404): the API enforces principal-match authorization before it
        // checks existence, so a rotate request for a principal the caller is not authorized
        // for (including a non-existent one) is rejected as Forbidden rather than Not Found.
        expect(response.status, 'Response status code is incorrect').to.equal(403);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
