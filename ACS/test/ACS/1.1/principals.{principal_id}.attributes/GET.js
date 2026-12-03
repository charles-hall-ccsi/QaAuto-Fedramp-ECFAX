const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const gethPrincipalAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/principals.{principal_id}.attributes/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe(`Get a generic attribute of a principal`, () => {
  const endpoint = 'GET /principals/{principal_id}/attributes';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);
  });

  describe(`${endpoint}`, () => {
    let principalId;

    before('create a principal', async () => {
     
    });

    describe('Validate SUCCESS message', () => {    
      it('C101621: when patch string type attribute with Remove operation (@regression, )', async function () {
        this.test.testRailIds = ['101621'];

        // GIVEN
        const responsePrincipal = await acsAPI.putPrincipalShallowcopy();
        principalId = responsePrincipal.body.principal_id;
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getPrincipalAttribute({
        principalId,
        additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(gethPrincipalAttributesResponseSchema);
        expect(response.body, 'Response.body does NOT include "fax_inbound_file_type" generic attribute').to.containSubset([
          { name: 'fax_inbound_file_type', value: 'PDF', type: 'STRING', is_mutable: true }
        ]);
        expect(response.body, 'Response.body does NOT include "notifications_enabled" generic attribute').to.containSubset([
          { name: 'notifications_enabled', value: true, type: 'BOOLEAN', is_mutable: true }
        ]);        
      });
    });

    describe('Validate Error', () => {
      it('C101622: Should return 400 ERROR if provided principal_id does not exist (@regression)', async function () {
        this.test.testRailIds = ['101622'];

        // WHEN
        const response = await acsAPI.patchPrincipalAttribute({
          principalId: '11111111-1111-1111-1111-111111111111',
          payload: {
            attribute_name: 'notifications_enabled',
            new_value: false
          },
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
    });
  });
});
