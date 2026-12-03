// utils:
const { expect, faker, addContext, config } = require('../../../helpers/common_libs');
const { obfuscateSensitiveData, skip } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');

const faxServicesAPI = new FaxServicesAPI();

// validation schemas:
const getFullAuthtokenResponseSchema = require('../../../schemas/fullauthtoken');

describe('Retrieve full auth token details', () => {
  const endpoint = 'GET /session/fullauthtoken';

  after('delete created test data', async () => {

  });

  describe(`${endpoint}`, () => {

    describe('Validate Success', () => {
      it('C129660: Get session Unpack and return the requestor session token (full). (@regression )', async function three() {
        this.test.testRailIds = ['129660'];
        // GIVEN
        const xCorrelationId = faker.random.uuid();

        // WHEN
        const response = await faxServicesAPI.getFullAuthToken({
          headers: {
            'x-correlation-id': xCorrelationId
          }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // AND
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        // expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getFullAuthtokenResponseSchema);
      });
    });
  });
});
