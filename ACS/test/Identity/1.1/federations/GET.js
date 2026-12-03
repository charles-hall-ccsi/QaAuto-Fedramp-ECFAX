const { config, expect, lodash: { sample }, addContext, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getFederationsResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/federations/GET');
const getFederationResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/principals.{principal_id}.federation/GET');

const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');

const identityAPI = new IdentityAPI();
let LOGIN_PRINCIPAL_ID
let DEFAULT_TENANT_ID

describe('List all federation records (@regression)', () => {
  const endpoint = 'GET /federations';

  describe(`${endpoint}`, () => {
    let sampleExternalSystem;
    let sampleExternalId
    let samplePrincipalId;
    let sampleRegistrationId;
    let sampleTenantId;

    // endpoint works very slowly that's why it is better to get sample values once
    before('get sample federation', async () => {
      DEFAULT_TENANT_ID = config.get('account_details.tenant_id');
      LOGIN_PRINCIPAL_ID = config.get('account_details.principal_id');

      const response = await identityAPI.getFederations({});

      sampleExternalSystem = sample(response.body.filter(federation => federation.external_system !== undefined)).external_system
      sampleExternalId = sample(response.body).external_id

      const sampleFederation = sample(response.body.filter(federation => federation.registration_id !== undefined))
      samplePrincipalId = sampleFederation.principal_id
      sampleRegistrationId = sampleFederation.registration_id
      sampleTenantId = sampleFederation.tenant_id
    })

    it(`C108614: Should Retrieve a list of federation records when not pass any search criteria `, async function one() {
      this.test.testRailIds = ['108614'];

      // WHEN
      const response = await identityAPI.getFederations({});

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      addContext(this, `${endpoint} response time in ms: ${response.time}`);
      this.test.response = response;

      // AND
      // validate response
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFederationsResponseSchema);
    });

    it(`C108615: Should Retrieve only federations with certain external_system`, async function one() {
      this.test.testRailIds = ['108615'];

      // WHEN
      const response = await identityAPI.getFederations({
        parameters: { external_system: sampleExternalSystem }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      addContext(this, `${endpoint} response time in ms: ${response.time}`);
      this.test.response = response;

      // AND
      // validate response
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFederationsResponseSchema);
      expect(response.body).to.have.length.at.least(1);
      response.body.forEach(federation => {
        expect(federation.external_system).to.equal(sampleExternalSystem)
      })
    });

    it(`C108616: Should Retrieve only federations with certain external_id`, async function one() {
      this.test.testRailIds = ['108616'];

      // WHEN
      const response = await identityAPI.getFederations({
        parameters: { external_id: sampleExternalId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      addContext(this, `${endpoint} response time in ms: ${response.time}`);
      this.test.response = response;

      // AND
      // validate response
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFederationsResponseSchema);
      expect(response.body).to.have.length.at.least(1);
      response.body.forEach(federation => {
        expect(federation.external_id).to.equal(sampleExternalId)
      })
    });

    it(`C108617: Should Retrieve only federations with certain principal_id and registration_id`, async function one() {
      this.test.testRailIds = ['108617'];

      // WHEN
      const response = await identityAPI.getFederations({
        parameters: {
          principal_id: samplePrincipalId,
          registration_id: sampleRegistrationId
        }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      addContext(this, `${endpoint} response time in ms: ${response.time}`);
      this.test.response = response;

      // AND
      // validate response
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFederationsResponseSchema);
      expect(response.body).to.have.length.at.least(1);
      response.body.forEach(federation => {
        expect(federation.principal_id).to.equal(samplePrincipalId)
        expect(federation.registration_id).to.equal(sampleRegistrationId)
      })
    });

    it(`C108769: Should Retrieve only federations with certain tenant_id and registration_id`, async function one() {
      this.test.testRailIds = ['108769'];

      // WHEN
      const response = await identityAPI.getFederations({
        parameters: {
          tenant_id: sampleTenantId,
          registration_id: sampleRegistrationId
        }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      addContext(this, `${endpoint} response time in ms: ${response.time}`);
      this.test.response = response;

      // AND
      // validate response
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFederationsResponseSchema);
      expect(response.body).to.have.length.at.least(1);
      response.body.forEach(federation => {
        expect(federation.registration_id).to.equal(sampleRegistrationId)
        expect(federation.tenant_id).to.equal(sampleTenantId)
      })
    });

    [
      {
        parameter: { external_system: 'non-existing' }
      },
      {
        parameter: { external_id: 'non-existing' }
      },
      {
        parameter: { registration_id: faker.string.uuid() }
      },
      {
        parameter: { principal_id: faker.string.uuid() }
      }
    ].forEach(({ parameter }) => {
      it(`C108772: Should return an empty array passing non-existing request parameter: ${parameter}`, async function () {
        this.test.testRailIds = ['108772'];

        // WHEN
        const response = await identityAPI.getFederations({
          parameters: parameter
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // AND
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.body).to.have.length(0);
      })

      it(`C108772: Should return an error message principal belongs to other tenant`, async function () {
        this.test.testRailIds = ['108772'];

        // GIVEN
        const nonExistingTenantId = faker.string.uuid()

        // WHEN
        const response = await identityAPI.getFederations({
          parameters: { tenant_id: nonExistingTenantId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // AND
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.response.body[0].error_message).to.equal(`Tenant associated with request (${DEFAULT_TENANT_ID}) does not match submitted tenant (${nonExistingTenantId})`);
      })
    })
  });
});

describe(`List all principal's federation records (@regression)`, () => {
  const endpoint = 'GET /principals/{principal_id}/federation';

  describe(`${endpoint}`, () => {
    it(`C108775: Should Retrieve the federations record for principal_id`, async function one() {
      this.test.testRailIds = ['108775'];

      // WHEN
      const response = await identityAPI.getFederationByPrincipal({
        principalId: LOGIN_PRINCIPAL_ID
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      addContext(this, `${endpoint} response time in ms: ${response.time}`);
      this.test.response = response;

      // AND
      // validate response
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFederationResponseSchema);
      expect(response.body.principal_id).to.equal(LOGIN_PRINCIPAL_ID)
    });

    it(`C108776: Should return an error when principal belongs to other tenant`, async function one() {
      this.test.testRailIds = ['108776'];

      // GIVEN
      const anotherPrincipal = faker.string.uuid()

      // WHEN
      const response = await identityAPI.getFederationByPrincipal({
        principalId: anotherPrincipal,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      addContext(this, `${endpoint} response time in ms: ${response.time}`);
      this.test.response = response;

      // AND
      // validate response
      expect(response.status, 'Response status code is incorrect').to.equal(404);
      expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(Object.keys(response.response.body).length).to.equal(0);
    });
  })
})
