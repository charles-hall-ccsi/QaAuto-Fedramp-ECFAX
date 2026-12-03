const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { config, expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getPasswordAlogSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/tenantPasswordalgorithms.{id}/GET');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
let tenantId

describe('Get passowrd algorithm details at tenant level', () => {
  const endpoint = 'GET /tenants/{tenant_id}/password_algorithms/{id}';

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  })

  after('delete created test data', async () => {
    await identityDbCrudAPI.deletePasswordAlgos(identityAPI.created_passwordAlgo_ids);
  });

  describe(`${endpoint}`, () => {

    const algorithm = `PBKDF2`;
    const active = true;
    describe('Validate Success', () => {

      it('C102657: When pass valid algorithm id (@regression,@smoke )', async function three() {
        this.test.testRailIds = ['102657'];

        // GIVEN       
        const correlationId = faker.string.uuid();
        const { body: { password_algorithm_id: passwordAlgoId } } = await identityAPI.postTenantPasswordAlgorithms({
          tenantId,
          algorithm,
          active
        });

        // WHEN
        const response = await identityAPI.getTenantPasswordAlgorithmsdata({
          tenantId,
          passwordAlgoId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);

        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPasswordAlogSchema);
      });
    });
  });
});
