const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker, lodash: { sample } } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData, skip } = require('../../../../helpers/utils');
const getFaxnumberByAreacodeResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/faxnumbers.by_areacode.{area_code}/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');
const dataGenerator = require('../../../../helpers/apis/ACS/1.1/datasource/payloadGenerator');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let DEFAULT_TENANT_ID = config.get('account_details.tenant_id');

describe('List all fax numbers by area code', () => {
  const endpoint = 'GET /faxnumbers/by_areacode/{area_code}';
  before('set latest data from config file', async () => {
    DEFAULT_TENANT_ID = config.get('account_details.tenant_id');
  })
  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      let allFaxnumbers;

      before('get all fax numbers', async () => {
        allFaxnumbers = await acsDbCrudAPI.getAllFaxnumbers();
      });

      it('C58144: Should retrieve a list of fax numbers matching default query param values (@smoke, @regression,  )', async function () {
        this.test.testRailIds = ['58144'];

        // GIVEN
        const availableFaxNumbersWithTenantId = allFaxnumbers.filter(i => i.status === 'AVAILABLE' && i.tenant_id === DEFAULT_TENANT_ID);
        if (!availableFaxNumbersWithTenantId.length) {
          skip(this, `There are no AVAILABLE and TENANTED fax numbers`);
        }
        const areacode = sample(availableFaxNumbersWithTenantId).area_code;
        // WHEN
        const response = await acsAPI.getFaxnumbersByAreacode({
          areacode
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
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getFaxnumberByAreacodeResponseSchema);
        expect(response.body.fax_numbers, `"${endpoint}" response body issue: should include only 1 fax number by default`).to.have.lengthOf(1);
        expect(response.body.fax_numbers[0].area_code, `"${endpoint}" response body issue: should return only fax numbers with the same area code as provided`).to.equal(areacode);
        expect(response.body.fax_numbers[0].status, `"${endpoint}" response body issues: should return only AVAILABLE fax numbers by default`).to.equal('AVAILABLE');
        expect(response.body.fax_numbers[0], `"${endpoint}" response body issue: should not include subscription info by default`).to.not.have.property('subscription');
        expect(response.body.fax_numbers[0], `"${endpoint}" response body issue: should return only tenanted fax numbers by default`).to.have.property('tenant_id');
      });

      // , 'DECOMMED' can add later one inventory will stalbe
      ['RECYCLING', 'ASSIGNED', 'DECOMMED'].forEach(status => {
        it(`C61347: Should retrieve a list of fax numbers whose status=${status} (@regression, )`, async function () {
          this.test.testRailIds = ['61347'];

          // GIVEN
          const faxNumbers = allFaxnumbers.filter(i => i.status === status && i.tenant_id === DEFAULT_TENANT_ID);
          if (!faxNumbers.length) skip(this, `there are no fax numbers with "${status}" status and without a tenant_id`);
          const areacode = sample(faxNumbers).area_code;

          // WHEN
          const response = await acsAPI.getFaxnumbersByAreacode({
            areacode,
            status
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;
          // validate response
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFaxnumberByAreacodeResponseSchema);
          expect(response.body.fax_numbers, 'Response.body issue').to.have.lengthOf(1);
          expect(response.body.fax_numbers[0].area_code, 'Response.body[0].area_code issue').to.equal(areacode);
          expect(response.body.fax_numbers[0].status, 'Response.body[0].status issue').to.equal(status);
        });
      });

      //  -- Error :JWT will not display Untenanted fax number -- Resolution : Remove From the smoke list
      it('C61551: Should also retrieve "untenanted" fax numbers if retrieve_untenanted=true is provided ', async function () {
        this.test.testRailIds = ['61551'];

        // GIVEN
        // create untenanted fax number
        const payload = dataGenerator.postFaxnumberPayload();
        delete payload.tenant_id;
        const { body: { faxnumber_id: faxnumberId, area_code: areacode } } = await acsAPI.postFaxnumber({ payload });

        // WHEN
        const response = await acsAPI.getFaxnumbersByAreacode({
          areacode,
          numberToReturn: 1000,
          retrieveUntenanted: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFaxnumberByAreacodeResponseSchema);
        expect(response.body.fax_numbers.length, 'Response.body.fax_numbers length issue').to.be.at.least(1);
        expect(response.body.fax_numbers, 'Response.body.fax_numbers issue').to.containSubset([{
          fax_number_id: faxnumberId
        }]);
      });

      it('C61348: Should retrieve a list of fax numbers of a certain size (@p4_priority, )', async function () {
        this.test.testRailIds = ['61348'];
        // GIVEN
        const availableFaxNumbers = allFaxnumbers.filter(i => i.status === 'AVAILABLE');
        console.log(`-----${availableFaxNumbers.length}`);
        if (!availableFaxNumbers.length) skip(`there are no fax numbers without "AVAILABLE" status`);
        const areacode = sample(availableFaxNumbers).area_code;
        console.log(`-----${areacode}`);
        const expectedAmount = parseInt(faker.number.int({ min: 1, max: availableFaxNumbers.filter(i => i.area_code === areacode).length }));
        console.log(`-----${expectedAmount}`);

        // WHEN
        const response = await acsAPI.getFaxnumbersByAreacode({
          areacode,
          numberToReturn: expectedAmount,
          retrieveUntenanted: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFaxnumberByAreacodeResponseSchema);
        expect(response.body.fax_numbers, 'Response.body.fax_numbers issue').to.have.lengthOf(expectedAmount);
      });

      it('C61349: Should retrieve a list of fax numbers along with related subscription info (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['61349'];

        // GIVEN
        const assignedFaxNumbers = allFaxnumbers.filter(i => i.status === 'ASSIGNED');
        const areacode = sample(assignedFaxNumbers).area_code;

        // WHEN
        const response = await acsAPI.getFaxnumbersByAreacode({
          areacode,
          status: 'ASSIGNED',
          includeSubscriptionInfo: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFaxnumberByAreacodeResponseSchema);
        response.body.fax_numbers.forEach(responseBodyFaxNumberObject => {
          expect(responseBodyFaxNumberObject, 'responseBodyFaxNumberObject issue').to.have.property('subscription');
        });
      });

      it('C61350: Should return an empty list if there are no fax numbers for provided areacode (@regression, )', async function () {
        this.test.testRailIds = ['61350'];

        // GIVEN
        // 666 is intentionally an area code with no provisioned fax numbers in the test
        // environment, so the endpoint is expected to return an empty list.
        const areacode = 666

        // WHEN
        const response = await acsAPI.getFaxnumbersByAreacode({
          areacode
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFaxnumberByAreacodeResponseSchema);
        expect(response.body.fax_numbers, 'Response.body.fax_numbers issue').deep.equal([]);
      });
    });

    describe('Validate ERROR message', () => {
      it('C61469: Should return 400 error if provided "status" is invalid (@regression, )', async function () {
        this.test.testRailIds = ['61469'];

        // GIVEN
        const areacode = 111
        const status = 'UNKNOWN';

        // WHEN
        const response = await acsAPI.getFaxnumbersByAreacode({
          areacode,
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
