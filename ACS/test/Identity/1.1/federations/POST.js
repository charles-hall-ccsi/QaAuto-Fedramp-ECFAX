const { config, expect, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getFederationResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/federation');

const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const { postFederationPayload } = require('../../../../helpers/apis/Identity/1.1/datasource/payloadGenerator');

const identityAPI = new IdentityAPI();
const LOGIN_PRINCIPAL_ID = config.get('account_details.principal_id');
let tenantId
let registrationId
let  extSystem
describe('Create federation record ', () => {
  const endpoint = 'POST /federations';

  describe(`${endpoint}`, () => {
    let federationId
    let payload

    before('create payload for federation', async () => {
      registrationId = config.get('apis.acs_identity.registration_id');
      extSystem = config.get('apis.acs_identity.external_system');
      tenantId = config.get('account_details.tenant_id');
      payload = postFederationPayload({
        principalId: LOGIN_PRINCIPAL_ID,
        registrationId
      })
    })

    afterEach('delete federation', async () => {
      await identityAPI.deleteFederation({
        federationId
      });
    })

    xit(`C108778: Should create a new federation record when passing valid request body payload`, async function one() {
      this.test.testRailIds = ['108778'];

      // WHEN
      const response = await identityAPI.postFederation({
        payload
      });
      federationId = response.body.federation_id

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
      expect(response.body.tenant_id).to.equal(tenantId)
      expect(response.body.external_id).to.equal(payload.external_id)
      expect(response.body.registration_id).to.equal(registrationId)

      // WHEN
      const responseGetFederation = await identityAPI.getFederation({
        federationId
      });

      // AND
      // validate GET response
      expect(responseGetFederation.status, 'Response status code is incorrect').to.equal(200);
      expect(responseGetFederation.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(responseGetFederation.headers['x-correlation-id']).to.be.a.uuid();
      expect(responseGetFederation.body, 'Response.body not passed validation').to.be.jsonSchema(getFederationResponseSchema);
      expect(responseGetFederation.body.principal_id).to.equal(LOGIN_PRINCIPAL_ID)
      expect(responseGetFederation.body.tenant_id).to.equal(tenantId)
      expect(responseGetFederation.body.external_system).to.equal(extSystem)
      expect(responseGetFederation.body.external_id).to.equal(payload.external_id)
      expect(responseGetFederation.body.registration_id).to.equal(registrationId)
    });

    xit(`C108779: Should NOT create a new federation record when passing existing combination of principal and registration and external id`, async function one() {
      this.test.testRailIds = ['108779'];

      // GIVEN
      const expectedError = [{
        "error_message": `A user with the combination of fields: [registration_id(${registrationId}),external_id(${payload.external_id})] already exists`
      }]

      // WHEN
      const responseFed = await identityAPI.postFederation({
        payload,
        allowErrors: true
      });

      federationId = responseFed.body.federation_id

      // WHEN create federation record with combination fields again.
      const response = await identityAPI.postFederation({
        payload,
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
      expect(response.response.body).to.deep.equal(expectedError)
    });
  })
})
