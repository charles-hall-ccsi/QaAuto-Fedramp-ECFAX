const { expect, faker, addContext} = require('../../../helpers/common_libs');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');

// validation schemas:
const statusSchema = require('../../../schemas/statusInfo');

describe('GET /status/info @regression @reg4 ', async () => {
  const endpoint = 'GET /status/info';

  it('C47454 > should get status @smoke @prod', async function () {
    this.test.testRailIds = ['47454'];

    // WHEN
    const response = await FaxServicesAPI.getStatus();

    // THEN
    addContext(this, { title: `${endpoint} response`, value: response });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.body, 'Response body is incorrect').to.be.jsonSchema(statusSchema);
  });

  // TODO: clarify is it valid or not
  it('C47455 > should get status passing x-correlation-id header', async function () {
    this.test.testRailIds = ['47455'];

    // GIVEN
    const xCorrelationId = faker.random.uuid();

    // WHEN
    const response = await FaxServicesAPI.getStatus({ headers: { 'x-correlation-id': xCorrelationId } });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: response });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers, 'Response headers do not contain X-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id']).to.equal(xCorrelationId);
    expect(response.body, 'Response body is incorrect').to.be.jsonSchema(statusSchema);
  });
});