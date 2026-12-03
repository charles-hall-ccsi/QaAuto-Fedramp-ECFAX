const { config, expect, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');

const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');

const identityAPI = new IdentityAPI();
let registrationId

describe.skip('Delete federation record (@regression)', () => {
  const endpoint = 'DELETE /federations/{federation_id}';

  describe(`${endpoint}`, () => {
    let federationId

    before('create federation', async () => {
      registrationId = config.get('apis.acs_identity.registration_id');
      const response = await identityAPI.postFederation({
        principalId: config.get('account_details.principal_id'),
        registrationId
      });
      federationId = response.body.federation_id
    })

    it(`C108618: Should delete federation record when passing valid federation Id`, async function one() {
      this.test.testRailIds = ['108618'];

      // WHEN
      const response = await identityAPI.deleteFederation({
        federationId
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      addContext(this, `${endpoint} response time in ms: ${response.time}`);
      this.test.response = response;

      // AND
      // validate response
      expect(response.status, 'Response status code is incorrect').to.equal(204);
      expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();

      // WHEN
      const responseGetFederation = await identityAPI.getFederation({
        federationId,
        allowErrors: true
      });

      // AND
      // validate GET response
      expect(responseGetFederation.status, 'Response status code is incorrect').to.equal(404);
      expect(responseGetFederation.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(responseGetFederation.response.headers['x-correlation-id']).to.be.a.uuid();
    })
  })
})
