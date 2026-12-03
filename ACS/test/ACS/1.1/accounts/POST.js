const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const dataGenerator = require('../../../../helpers/apis/ACS/1.1/datasource/payloadGenerator');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData, randomCase } = require('../../../../helpers/utils');
const postAccountResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');
// const { config } = require('../../../../helpers/common_libs');


const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Create a new account', () => {

  const endpoint = 'POST /accounts';
  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C55703: when create an account providing generic attribute values (@smoke, @regression,  )', async function () {
        this.test.testRailIds = ['55703'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          withAttributes: true
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.postAccount({
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        // bug: FRACS-1160
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset(payload);
      });

      it('C55203: when create a sub-account providing generic attribute values (@smoke, @regression,  )', async function () {
        this.test.testRailIds = ['55203'];

        // GIVEN
        const { body: { account_id: rootAccountId } } = await acsAPI.postAccount();
        const payload = dataGenerator.postAccountPayload({
          parentId: rootAccountId,
          withAttributes: true
        });

        // WHEN
        const response = await acsAPI.postAccount({ payload });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset(payload);
      });

      it('C55702: when create an account with default generic attribute values (@regression, )', async function () {
        this.test.testRailIds = ['55702'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          withAttributes: false
        });

        // WHEN
        const response = await acsAPI.postAccount({ payload });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          ...payload,
          // default values check
          attributes: {
            org_level: '',
            billing_code: '',
            create_outbound_subs: true
          }
        });
      });

      ['ACTIVE','INACTIVE','SUSPENDED'].forEach(status => {
        it(`C55704: when create account with status of ${status} (@regression, )`, async function () {
          this.test.testRailIds = ['55704'];

          // GIVEN
          const payload = dataGenerator.postAccountPayload({
            status
          });

          // WHEN
          const response = await acsAPI.postAccount({ payload });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(201);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountResponseSchema);
          expect(response.body.status, 'Response body status is not as expected').to.include(status);
        });
      });

      it('C55707 and C55715: when create account with 100 chars length name (max length) (@regression, )', async function () {
        this.test.testRailIds = ['55707', '55715'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          name: `ACS Test Account ${faker.string.alphanumeric(83)}`
        });

        // WHEN
        const response = await acsAPI.postAccount({ payload });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset(payload);
      });

      it('C55710: when create account with 1 char length name (min length) (@regression, )', async function () {
        this.test.testRailIds = ['55710'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          name: faker.string.alphanumeric(1)
        });

        // WHEN
        const response = await acsAPI.postAccount({ payload });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset(payload);
      });

      it('C55714: when create account with numeric name (@regression, )', async function () {
        this.test.testRailIds = ['55714'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          name: faker.number.int({ min: 100000000, max: 9999999999 }).toString()
        });

        // WHEN
        const response = await acsAPI.postAccount({ payload });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset(payload);
      });

      it('C55743: when create account with special characters in name (@regression, )', async function () {
        this.test.testRailIds = ['55743'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          name: `ACS Test Account ${Date.now()} "!@#$%^&*()_+~}{][\\|"`
        });

        // WHEN
        const response = await acsAPI.postAccount({ payload });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postAccountResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset(payload);
      });
    });

    describe('Validate ERROR message', () => {
      it('C55716: when create account for not existing tenant (@regression, )', async function () {
        this.test.testRailIds = ['55716'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          tenantId: '11111111-1111-1111-1111-111111111111'
        });

        // WHEN
        const response = await acsAPI.postAccount({
          payload,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(403);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C58177: when create second root level account for a tenant (@regression, )', async function () {
        this.test.testRailIds = ['58177'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload();
        delete payload.parent_id;

        // WHEN
        const response = await acsAPI.postAccount({
          payload,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C55723: when create account for not existing parent (@regression, )', async function () {
        this.test.testRailIds = ['55723'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          parentId: '11111111-1111-1111-1111-111111111111'
        });

        // WHEN
        const response = await acsAPI.postAccount({
          payload,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(404);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        // eslint-disable-next-line no-unused-expressions
        expect(response.response.body, 'Response.body issue').to.be.empty;
      });

      it('C55717: when create account with "whitespace" name (@regression, )', async function () {
        this.test.testRailIds = ['55717'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          name: ' '
        });

        // WHEN
        const response = await acsAPI.postAccount({
          payload,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C55718: when create account with already exiting name at the same hierarchy level (@regression, )', async function () {
        this.test.testRailIds = ['55718'];

        // GIVEN
        // create root account
        const { body: { account_id: parentAccountId } } = await acsAPI.postAccount();
        // create sub-account for a root account and not it's name
        const { body: { name: existingName } } = await acsAPI.postAccount({
          parentId: parentAccountId
        });
        // generate a payload with the same name
        const payload = dataGenerator.postAccountPayload({
          parentId: parentAccountId,
          name: existingName
        });

        // WHEN
        const response = await acsAPI.postAccount({
          payload,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C55719: when create account with already exiting name at the same hierarchy level (case sensitivity test) (@regression, )', async function () {
        this.test.testRailIds = ['55719'];

        // GIVEN
        // create root account
        const { body: { account_id: parentAccountId } } = await acsAPI.postAccount();
        // create sub-account for a root account and not it's name
        const { body: { name: existingName } } = await acsAPI.postAccount({
          parentId: parentAccountId
        });
        // generate a payload with the same name
        const payload = dataGenerator.postAccountPayload({
          parentId: parentAccountId,
          name: randomCase(existingName)
        });

        // WHEN
        const response = await acsAPI.postAccount({
          payload,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C55720: when create account with invalid "status" (@regression, )', async function () {
        this.test.testRailIds = ['55720'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          status: 'ACTIVE1'
        });

        // WHEN
        const response = await acsAPI.postAccount({
          payload,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C58660: when create account with CLOSED status  (@regression, )', async function () {
        this.test.testRailIds = ['58660'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          status: 'CLOSED'
        });

        // WHEN
        const response = await acsAPI.postAccount({
          payload,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C55721: when create account with empty name (@regression, )', async function () {
        this.test.testRailIds = ['55721'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          name: ''
        });

        // WHEN
        const response = await acsAPI.postAccount({
          payload,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C55722: when create account with 101 chars length name (@regression, )', async function () {
        this.test.testRailIds = ['55722'];

        // GIVEN
        const payload = dataGenerator.postAccountPayload({
          name: faker.string.alphanumeric(101)
        });

        // WHEN
        const response = await acsAPI.postAccount({
          payload,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
