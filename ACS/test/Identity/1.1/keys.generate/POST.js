const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker, moment } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData, randomCase } = require('../../../../helpers/utils');
const dataGenerator = require('../../../../helpers/apis/Identity/1.1/datasource/payloadGenerator');
const postKeysGenerateResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/keys.generate/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');
const { createPrincipalWithRetry, generateKeyWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Generate a new key ', () => {
  const endpoint = 'POST /keys/generate';

  after('delete created test data', async () => {
    await identityDbCrudAPI.deleteKeyStores(identityAPI.created_key_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => {
      [
        { subjectType: 'USER', tenanted: true, testRailId: '61474' },
        { subjectType: 'SERVICE', tenanted: true, testRailId: '67127' },
        // { subjectType: 'SERVICE', tenanted: false, testRailId: '67128' }
      ].forEach(({ subjectType, tenanted, testRailId }) => {
        it(`C${testRailId}: should generate a key for a principal of type "${subjectType}" that belongs to ${tenanted?'a':'no'} tenant (@smoke, @regression)`, async function one() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          // Retry-resilient principal setup (precondition; the system under test is key generation).
          const principal = await createPrincipalWithRetry(identityAPI, {
            subjectType,
            tenanted
          });
          this.test.capturedDataObjects = [{
            name: 'Created principal',
            value: principal
          }];
          const keyName = `key_name_${Date.now()}`;
          const issuer = `issuer_${Date.now()}`;
          const correlationId = faker.string.uuid();

          // WHEN
          const response = await identityAPI.postKeysGenerate({
            keyName,
            issuer,
            principalId: principal.principal_id,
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
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeysGenerateResponseSchema);
          expect(response.body, 'Response.body issue').to.include({
            key_name : keyName,
            issuer,
            algorithm : 'RS512',
            key_type: 'SERVICE',
            principal_id: principal.principal_id,
          });
        });
      });

      it(`C61475: should generate a key tied to the provided "tenant_id" (@regression, )`, async function two() {
        this.test.testRailIds = ['61475'];

        // GIVEN
        // Retry-resilient principal setup (precondition; the system under test is key generation).
        const principal = await createPrincipalWithRetry(identityAPI);
        this.test.capturedDataObjects = [{
          name: 'Created principal',
          value: principal
        }];

        // WHEN
        const response = await identityAPI.postKeysGenerate({
          principalId: principal.principal_id,
          tenantId: principal.tenant.tenant_id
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeysGenerateResponseSchema);
        expect(response.body, 'Response.body issue').to.include({
          principal_id: principal.principal_id,
          tenant_id: principal.tenant.tenant_id,
        });
      });

      it(`C61484: should generate a key with provided "start_date" and "end_date" (@regression, )`, async function three() {
        this.test.testRailIds = ['61484'];

        // GIVEN
        // Retry-resilient principal setup (precondition; the system under test is key generation).
        const principal = await createPrincipalWithRetry(identityAPI);
        this.test.capturedDataObjects = [{
          name: 'Created principal',
          value: principal
        }];
        const expectedStartDate = moment().utc().add(1, 'day');
        const expectedEndDate = moment().utc().add(2, 'day');

        // WHEN
        const response = await identityAPI.postKeysGenerate({
          principalId: principal.principal_id,
          startDate: expectedStartDate.format('YYYY-MM-DDTHH:mm:ss.SSS[Z]'),
          endDate: expectedEndDate.format('YYYY-MM-DDTHH:mm:ss.SSS[Z]')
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeysGenerateResponseSchema);
        expect(new Date(response.body.start_date).getTime(), 'Response.body.start_date issue').to.be.closeTo(expectedStartDate.toDate().getTime(), 60 * 1000);
        expect(new Date(response.body.end_date).getTime(), 'Response.body.start_date issue').to.be.closeTo(expectedEndDate.toDate().getTime(), 60 * 1000);
      });

      it(`C61478: should generate a key with "start_date" set to the current date by default (@regression, )`, async function four() {
        this.test.testRailIds = ['61478'];

        // GIVEN
        // Retry-resilient principal setup (precondition; the system under test is key generation).
        const principal = await createPrincipalWithRetry(identityAPI);
        this.test.capturedDataObjects = [{
          name: 'Created principal',
          value: principal
        }];

        // WHEN
        const response = await identityAPI.postKeysGenerate({
          principalId: principal.principal_id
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeysGenerateResponseSchema);
        expect(new Date(response.body.start_date).getTime(), 'Response.body.start_date issue').to.be.closeTo(moment().utc().toDate().getTime(), 60 * 1000);
      });

      it(`C67144: should allow to generate a key with the same name if a tenant relation is different (@p4_prioirty, @fixit)`, async function five() {
        this.test.testRailIds = ['67144'];

        // GIVEN
        // Retry-resilient principal setup (precondition; the system under test is key generation).
        const principal = await createPrincipalWithRetry(identityAPI);
        const { body: { key_name: existingKeyName } } = await identityAPI.postKeysGenerate({
          principalId: principal.principal_id,
          tenantId: principal.tenant.tenant_id
        });

        // WHEN
        const response = await identityAPI.postKeysGenerate({
          keyName: existingKeyName,
          principalId: principal.principal_id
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
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postKeysGenerateResponseSchema);
      });
    });

    describe('Validate Error', () => {

      context('when request body missing required property (@regression, )', () => {
        const testRailId = '61417';
        let principalId;

        before('create a principal', async () => {
          // Retry-resilient principal setup (precondition; the system under test is key generation).
          const principal = await createPrincipalWithRetry(identityAPI);
          principalId = principal.principal_id;
        });

        [
          'issuer',
          'key_name',
          'principal_id'
        ].forEach(missingParameterName => {
          it(`C${testRailId}: when missing property name => "${missingParameterName}"`, async function six() {
            this.test.testRailIds = [testRailId];

            // GIVEN
            const postKeyPayload = dataGenerator.postKeyPayload({
              principalId
            });
            delete postKeyPayload[missingParameterName];

            // WHEN
            const response = await identityAPI.postKeysGenerate({
              payload: postKeyPayload,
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
            expect(response.status, 'Response status code is incorrect').to.equal(400);
            expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
          });
        });
      });

      context('when provide invalid value for "key_name" (@regression, )', () => {
        const testRailId = '61479';
        let principalId;

        before('create a principal', async () => {
          // Retry-resilient principal setup (precondition; the system under test is key generation).
          const principal = await createPrincipalWithRetry(identityAPI);
          principalId = principal.principal_id;
        });

        [
          {
            description: 'a single whitespace',
            value: ' '
          },
          {
            description: 'more than 100 chars',
            value: faker.string.alphanumeric(101),
          },
          {
            description: 'null',
            value: null
          }
        ].forEach(({ description, value }) => {
          it(`C${testRailId}: "key_name" value is ${description}`, async function seven() {
            this.test.testRailIds = [testRailId];

            // GIVEN
            const postKeyPayload = dataGenerator.postKeyPayload({ principalId });
            postKeyPayload.key_name = value;

            // WHEN
            const response = await identityAPI.postKeysGenerate({
              payload: postKeyPayload,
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
            expect(response.status, 'Response status code is incorrect').to.equal(400);
            expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
          });
        });
      });

      context('when generate a key with existing "key_name" for the same "tenant_id" (@regression, )', async () => {
        const testRailId = '61480';
        let principalId;
        let tenantId;
        let existingKeyName;

        before('create a principal and a key for it', async () => {
          // Retry-resilient setup (preconditions; the system under test is the key
          // generation inside the test body below).
          const principal = await createPrincipalWithRetry(identityAPI);
          principalId = principal.principal_id;
          tenantId = principal.tenant.tenant_id;
          const key = await generateKeyWithRetry(identityAPI, { principalId, tenantId });
          existingKeyName = key.key_name;
        });

        it(`C${testRailId}: exactly the same key name`, async function eight() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const keyName = existingKeyName;

          // WHEN
          const response = await identityAPI.postKeysGenerate({
            principalId,
            tenantId,
            keyName,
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
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });

        it(`C${testRailId}: existing key name but in different case`, async function nine() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const keyName = randomCase(existingKeyName);

          // WHEN
          const response = await identityAPI.postKeysGenerate({
            principalId,
            tenantId,
            keyName,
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
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });

        it(`C${testRailId}: existing key name but surrounded with white spaces`, async function ten() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const keyName = ` ${existingKeyName} `;

          // WHEN
          const response = await identityAPI.postKeysGenerate({
            principalId,
            tenantId,
            keyName,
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
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });
      });

      context('when generate an untenanted key with existing "key_name" (@regression, )', async () => {
        const testRailId = '61482';
        let principalId;
        let existingKeyName;

        before('create a principal and a key for it', async () => {
          // Retry-resilient setup (preconditions; the system under test is the key
          // generation inside the test body below).
          const principal = await createPrincipalWithRetry(identityAPI);
          principalId = principal.principal_id;
          const key = await generateKeyWithRetry(identityAPI, { principalId });
          existingKeyName = key.key_name;
        });

        it(`C${testRailId}: exactly the same key name`, async function eleven() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const keyName = existingKeyName;

          // WHEN
          const response = await identityAPI.postKeysGenerate({
            principalId,
            keyName,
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
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });

        it(`C${testRailId}: existing key name but in different case`, async function twelve() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const keyName = randomCase(existingKeyName);

          // WHEN
          const response = await identityAPI.postKeysGenerate({
            principalId,
            keyName,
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
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });

        it(`C${testRailId}: existing key name but surrounded with white spaces`, async function thriteen() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const keyName = ` ${existingKeyName} `;

          // WHEN
          const response = await identityAPI.postKeysGenerate({
            principalId,
            keyName,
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
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });
      });

      it('C61878: when generate a key with end_date set to past date (@regression, )', async function fourteen() {
        this.test.testRailIds = ['61878'];

        // GIVEN
        // Retry-resilient principal setup (precondition; the system under test is key generation).
        const principal = await createPrincipalWithRetry(identityAPI);
        const endDate = moment().utc().subtract(1, 'day');

        // WHEN
        const response = await identityAPI.postKeysGenerate({
          principalId: principal.principal_id,
          endDate: endDate.format('YYYY-MM-DDTHH:mm:ss.SSS[Z]'),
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
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
