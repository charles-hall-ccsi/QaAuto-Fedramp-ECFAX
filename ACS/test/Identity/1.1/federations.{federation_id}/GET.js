const { expect, lodash: { sample }, addContext, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getFederationResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/federation');

const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');

const identityAPI = new IdentityAPI();

describe('Get Federation Details (@regression)', () => {
  const endpoint = 'GET /federations/{federation_id}';

  describe(`${endpoint}`, () => {
    it(`C108770: Should Retrieve a single federation record when pass valid federation Id`, async function one() {
      this.test.testRailIds = ['108770'];

      // GIVEN
      const responseFederations = await identityAPI.getFederations({});

      const sampleFederation = sample(responseFederations.body)

      // WHEN
      const response = await identityAPI.getFederation({
        federationId: sampleFederation.federation_id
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
      expect(response.body.federation_id).to.equal(sampleFederation.federation_id);
      expect(response.body.principal_id).to.equal(sampleFederation.principal_id);
      expect(response.body.tenant_id).to.equal(sampleFederation.tenant_id);
      if (response.body.external_system !== undefined)
      expect(response.body.external_system).to.equal(sampleFederation.external_system);
      if (response.body.registration_id !== undefined)
      expect(response.body.registration_id).to.equal(sampleFederation.registration_id);
      expect(response.body.external_id).to.equal(sampleFederation.external_id);
      if (response.body.external_username !== undefined)
      expect(response.body.external_username).to.equal(sampleFederation.external_username);
      expect(response.body.created_ts).to.equal(sampleFederation.created_ts);
      expect(response.body.updated_ts).to.equal(sampleFederation.updated_ts);
    });

    it(`C108771: Should return an error when pass not existing federation Id`, async function one() {
      this.test.testRailIds = ['108771'];

      // WHEN
      const response = await identityAPI.getFederation({
        federationId: faker.string.uuid(),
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
    });
  });
});
