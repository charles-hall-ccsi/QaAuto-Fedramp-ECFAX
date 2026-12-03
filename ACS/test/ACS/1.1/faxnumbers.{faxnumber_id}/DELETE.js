const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const deleteFaxnumberResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/faxnumbers.{faxnumber_id}/DELETE');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let inboundServiceId = config.get('account_details.inbound_service_id');

describe('Decommission a fax number', () => {
  const endpoint = 'DELETE /faxnumbers/{faxnumber_id}';

  before('set latest data from config file', async () => {
    inboundServiceId = config.get('account_details.inbound_service_id');
  });

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);

    // Reset all fax numbers used by subscriptions during this run back to AVAILABLE
    await acsAPI.resetUsedFaxnumbers();
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it(`C61470: if the "status" is AVAILABLE (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['61470'];

        // GIVEN
        const { body: { faxnumber_id: faxnumberId } } = await acsAPI.postFaxnumber();
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.deleteFaxnumberById({
          faxnumberId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(deleteFaxnumberResponseSchema);
        expect(response.body.status, `Response.body.status issue`).to.equal('DECOMMED');
      });

      it(`C61471: if the "status" is RECYCLING (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['61471'];

        // GIVEN
        const { body: { faxnumber_id: faxnumberId, did_number: faxNumber } } = await acsAPI.postFaxnumber();
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId,
          faxNumber
        });
        await acsAPI.deleteSubscription({ subscriptionId });

        // WHEN
        const response = await acsAPI.deleteFaxnumberById({
          faxnumberId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(deleteFaxnumberResponseSchema);
        expect(response.body.status, `Response.body.status issue`).to.equal('DECOMMED');
      });
    });

    describe('Validate ERROR message', () => {
      it('C61472: Should return 400 error if fax number "status" is ASSIGNED (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['61472'];

        // GIVEN
        const { body: { faxnumber_id: faxnumberId, did_number: faxNumber } } = await acsAPI.postFaxnumber();
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId,
          faxNumber
        });

        // WHEN
        const response = await acsAPI.deleteFaxnumberById({
          faxnumberId,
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

      it('C61473: Should return 404 if provided "faxnumber_id" does not exist (random uuid) (@regression, )', async function () {
        this.test.testRailIds = ['61473'];

        // WHEN
        const response = await acsAPI.deleteFaxnumberById({
          faxnumberId: '11111111-1111-1111-1111-111111111111',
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
