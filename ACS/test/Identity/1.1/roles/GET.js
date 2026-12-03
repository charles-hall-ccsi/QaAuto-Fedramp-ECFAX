const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const { expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getRolesResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/roles/GET');

const identityAPI = new IdentityAPI();

describe('List all roles on the platform', () => {
  const endpoint = 'GET /roles';

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => {
      it(`C61896: Should get all available roles on the platform (@smoke, @regression)`, async function one() {
        this.test.testRailIds = ['61896'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.getRoles({
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // AND
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getRolesResponseSchema);
      });
    });
  });
});
