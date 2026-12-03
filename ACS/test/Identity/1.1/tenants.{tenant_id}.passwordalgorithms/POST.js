const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, expect, faker, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const postPasswordAlogSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/tenantPasswordalgorithms/POST');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let tenantId

describe('Create new password Algorithm at tenant level', () => {
  const endpoint = 'POST /tenants/{tenant_id}/password_algorithms';

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  })

  after('delete created test data', async () => {
    await identityDbCrudAPI.deletePasswordAlgos(identityAPI.created_passwordAlgo_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {

    const algorithm = `PBKDF2`;
    const active = true;
    describe('Validate Success', () => {

      it('C102660: create new tenant level password algorithm (@regression,@smoke )', async function three() {
        this.test.testRailIds = ['102660'];
        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN        
        const response = await identityAPI.postTenantPasswordAlgorithms({
          tenantId,
          algorithm,
          active,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);

        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPasswordAlogSchema);
        expect(response.body, 'Response.body issue').to.include({
          owner: 'TENANT',
          algorithm: 'PBKDF2',
          active: true
        });
      });
      it('C102661: when pass valid request with attributes (@regression, )', async function three() {
        this.test.testRailIds = ['102661'];
        // GIVEN
        const correlationId = faker.string.uuid();
        const payload = {
          algorithm,
          active,
          attributes: {
            'secret': 'my secret',
            'salt_length': "8",
            'iterations': '500000',
            'hash_width': '256',
          }
        }

        // WHEN
        // make a "getKeys" request
        const response = await identityAPI.postTenantPasswordAlgorithms({
          tenantId,
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);

        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPasswordAlogSchema);
        expect(response.body, 'Response.body issue').to.include({
          owner: 'TENANT',
          algorithm: 'PBKDF2',
          active: true
        });
      });
    });
  });
});
