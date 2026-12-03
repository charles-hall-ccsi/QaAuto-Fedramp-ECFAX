const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getSubscriptionByFaxNumberResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.fax_inbound.{fax_number}/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let inboundServiceId

describe('Retrieve Fax_Inbound subscription info by fax number', () => {
  const endpoint = 'GET /subscriptions/fax_inbound/{fax_number}';

  before('set latest data from config file', async () => {      
      inboundServiceId = config.get('account_details.inbound_service_id');
    });

  after('delete created test data', async () => {
    // Delete subscriptions via API first (cascades faxnumber cleanup and principal_subscription removal)
    for (const subscriptionId of acsAPI.created_subscription_ids) {
      // eslint-disable-next-line no-await-in-loop
      try { await acsAPI.deleteSubscription({ subscriptionId, allowErrors: true }); } catch (e) { /* already deleted */ }
    }
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);
    // Reset all fax numbers used by subscriptions during this run back to AVAILABLE
    await acsAPI.resetUsedFaxnumbers();
  });

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => {
      it('C54589: Should retrieve Fax_Inbound subscription info by fax_number (@smoke, @regression)', async function () {
        this.test.testRailIds = ['54589'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        let faxNumber;
        try {
          const getFaxnumbersByTenantIdResponse = await acsAPI.getFaxnumbersByTenantId({ status: 'AVAILABLE' });
          faxNumber = getFaxnumbersByTenantIdResponse.body.fax_numbers[0].did_number;
        } catch (e) {
          faxNumber = await acsAPI.getFaxNumber({ status: 'AVAILABLE' });
        }
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId,
          faxNumber
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getSubscriptionByFaxNumber({
          faxNumber,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getSubscriptionByFaxNumberResponseSchema);
        expect(response.body, 'Response.body issue').to.include({ subscription_id: subscriptionId });
      });

      // covers bug PSRV-1810
      it('C68137: Should retrieve a subscription info by DID which was previously recycled (@regression, )', async function () {
        this.test.testRailIds = ['68137'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const getFaxnumbersByTenantIdResponse = await acsAPI.getFaxnumbersByTenantId({ status: 'AVAILABLE' });
        const [faxNumber] = getFaxnumbersByTenantIdResponse.body.fax_numbers;
        const { body: { subscription_id: subscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId,
          faxNumber: faxNumber.did_number
        });
        await acsAPI.deleteSubscription({ subscriptionId });
        await acsAPI.postFaxnumberReset({
          faxnumberId: faxNumber.fax_number_id
        });
        const { body: { subscription_id: newSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId,
          faxNumber: faxNumber.did_number
        });

        // WHEN
        const response = await acsAPI.getSubscriptionByFaxNumber({
          faxNumber: faxNumber.did_number
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getSubscriptionByFaxNumberResponseSchema);
        expect(response.body, `"${endpoint}" response body issue`).to.include({ subscription_id: newSubscriptionId });
      });
    });

    describe('Validate Error', () => {
      it('C54874: Should return 404 ERROR if provided fax_number does not exist (@regression, )', async function () {
        this.test.testRailIds = ['54874'];

        // GIVEN
        const faxNumber = '11111111111';

        // WHEN
        const response = await acsAPI.getSubscriptionByFaxNumber({
          faxNumber,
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

      it('C54875: Should return 404 ERROR if provided fax_number does not belong to any subscription (@p4_priority)', async function () {
        this.test.testRailIds = ['54875'];

        // GIVEN
        let faxNumber;
        try {
          const getFaxnumbersByTenantIdResponse = await acsAPI.getFaxnumbersByTenantId({ status: 'AVAILABLE' });
          faxNumber = getFaxnumbersByTenantIdResponse.body.fax_numbers[0].did_number;
        } catch (e) {
          faxNumber = await acsAPI.getFaxNumber({ status: 'AVAILABLE' });
        }

        // WHEN
        const response = await acsAPI.getSubscriptionByFaxNumber({
          faxNumber,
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
