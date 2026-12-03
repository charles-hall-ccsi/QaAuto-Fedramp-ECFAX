const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData, skip } = require('../../../../helpers/utils');
const getFaxnumberByTenantIdResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/faxnumbers/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();

// const userToken = config.get('apis.jwt.access_token');

let tenantId

describe('List all fax numbers in inventory for a tenant by status', () => {
  const endpoint = 'GET /faxnumbers';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);
  });
  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  });


  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      let allFaxnumbers;
      let userToken;

      before('get all fax numbers', async () => {
        allFaxnumbers = await acsDbCrudAPI.getAllFaxnumbers();
        userToken = config.get('apis.jwt.access_token');
      });

      it('C61465: Should retrieve a list of fax numbers matching default query param values (@smoke, @regression,)', async function () {
        this.test.testRailIds = ['61465'];

        // GIVEN
        const availableFaxNumbers = allFaxnumbers.filter(i => i.status === 'AVAILABLE' && i.tenant_id === tenantId);
        if (!availableFaxNumbers.length) {
          const { body: faxNumber } = await acsAPI.postFaxnumber({ tenantId });
          availableFaxNumbers.push(faxNumber);
        }

        // const { body: { principal_id: principalId, subject: { email: emailAddress } } } = await identityAPI.postPrincipal({ tenantId });
        // const { text: userToken } = await identityAPI.postMintUserToken({
        //  principalId,
        //  emailAddress
        // });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getFaxnumbersByTenantId({
          additionalHeaders: {
            'X-Correlation-Id': correlationId,
            authorization: `Bearer ${userToken}`
          }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFaxnumberByTenantIdResponseSchema);

        expect(response.body.fax_numbers.length, 'Response.body.fax_numbers length issue').to.be.at.most(availableFaxNumbers.length);
        const mappedResponseBody = response.body.fax_numbers.map(i => ({ faxnumber_id: i.fax_number_id }));
        expect(availableFaxNumbers, 'Response.body issue').to.containSubset(mappedResponseBody);
      });

      ['RECYCLING', 'ASSIGNED', 'DECOMMED'].forEach(status => {
        it(`C61466: Should retrieve a list of fax numbers whose status=${status} (@regression, )`, async function () {
          this.test.testRailIds = ['61466'];

          // GIVEN
          const faxNumbers = allFaxnumbers.filter(i => i.status === status && i.tenant_id === tenantId);
          if (!faxNumbers.length) skip(this, `there are no fax numbers with ${status} status for tenant_id: ${tenantId}`);

          // WHEN
          const response = await acsAPI.getFaxnumbersByTenantId({
            status,
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;
          // validate response
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFaxnumberByTenantIdResponseSchema);

          expect(response.body.fax_numbers.length, 'Response.body length issue').to.be.at.most(faxNumbers.length);
          const mappedResponseBody = response.body.fax_numbers.map(i => ({ faxnumber_id: i.fax_number_id }));
          expect(faxNumbers, 'Response.body issue').to.containSubset(mappedResponseBody);
        });
      });

      it('C61467: Should retrieve a list of fax numbers along with related subscription info (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['61467'];

        // GIVEN
        const assignedFaxNumbers = allFaxnumbers.filter(i => i.status === 'ASSIGNED' && i.tenant_id === tenantId);
        if (!assignedFaxNumbers.length) skip(this, `there are no fax numbers with "ASSIGNED" status for tenant_id: ${tenantId}`);
        // const { body: { principal_id: principalId, subject: { email: emailAddress } } } = await identityAPI.postPrincipal({ tenantId });
        // const { text: userToken } = await identityAPI.postMintUserToken({
        //  principalId,
        //  emailAddress
        // });

        // WHEN
        const response = await acsAPI.getFaxnumbersByTenantId({
          status: 'ASSIGNED',
          includeSubscriptionInfo: true,
          additionalHeaders: {
            authorization: `Bearer ${userToken}`
          }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFaxnumberByTenantIdResponseSchema);

        expect(response.body.fax_numbers.length, 'Response.body length issue').to.be.at.most(assignedFaxNumbers.length);
        response.body.fax_numbers.forEach(responseBodyFaxNumberObject => {
          expect(responseBodyFaxNumberObject, 'responseBodyFaxNumberObject issue').to.have.property('subscription');
        });
      });

      // C67246 ("Should support pagination") was removed: the GET /faxnumbers endpoint
      // no longer supports page-based pagination (pageNum/size). The API moved to a
      // count-limited retrieval model (e.g. number_to_return on /faxnumbers/by_areacode),
      // so paging forward is no longer a supported capability to validate.
    });

    describe('Validate ERROR message', () => {
      it('C61468: Should return 400 error if provided "status" is invalid (@regression, )', async function () {
        this.test.testRailIds = ['61468'];

        // GIVEN
        const status = 'UNKNOWN';

        // WHEN
        const response = await acsAPI.getFaxnumbersByTenantId({
          status,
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
