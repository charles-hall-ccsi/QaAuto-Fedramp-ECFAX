const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { config, expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const patchPasswordAlogSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/tenantPasswordalgorithms.{id}/PATCH');


const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
let tenantId 

describe('PATCH Tenant level password algorithm', () => {
  const endpoint = 'PATCH /tenants/{tenantid}/passwordalgorithms/{id}';

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  })

  after('delete created test data', async () => {
    await identityDbCrudAPI.deletePasswordAlgos(identityAPI.created_passwordAlgo_ids);
  });

  describe(`${endpoint}`, () => {

    const algorithm = `PBKDF2`;
    const active = false;

    const payload = [
      {
        op: 'replace',
        path: '/active',
        value: true
      }
    ]
    describe('Validate Success', () => {

      it('C102663: When pass valid request body (@regression, )', async function three() {
        this.test.testRailIds = ['102663'];
        // GIVEN

        const correlationId = faker.string.uuid();
        const { body: { password_algorithm_id: passwordAlgoId } } = await identityAPI.postTenantPasswordAlgorithms({
          algorithm,
          tenantId,
          active
        });

        // WHEN
        const response = await identityAPI.patchTenantPasswordAlgorithms({
          tenantId,
          passwordAlgoId,
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);

        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchPasswordAlogSchema);
        expect(response.body, 'Response.body issue').to.include({
          owner: 'TENANT',
          algorithm: 'PBKDF2',
          active: true
        });
      });
    });
  });
});
