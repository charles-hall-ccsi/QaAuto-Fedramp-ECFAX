// utils:
const { expect, faker, addContext, config } = require('../../../helpers/common_libs');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');

// validation schemas:
const healthSchema = require('../../../schemas/health');
const { skip } = require('../../../helpers/utils');

const ENV = config.get('env');

describe('GET /health @regression @reg4 ', async () => {
  const endpoint = 'GET /status/health';

  it('C47069 > should get health @smoke @prod ', async function () {
    this.test.testRailIds = ['47069'];

    // WHEN
    const response = await FaxServicesAPI.getHealth();

    // THEN
    addContext(this, { title: `${endpoint} response`, value: response });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers, 'Response headers do not contain X-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();

    if (ENV.includes('prod')) {
      expect(response.body.status).to.equal('UP')
    } else {
      expect(response.body, 'Response body is incorrect').to.be.jsonSchema(healthSchema);
    }
  });

  // TODO: clarify is it valid or not
  it('C47070 > should get health passing x-correlation-id header', async function () {
    this.test.testRailIds = ['47070'];
    if (config.get('env').includes('prod')) skip(this, 'Skipped because this endpoint does not work in production');

    // GIVEN
    const xCorrelationId = faker.random.uuid();

    // WHEN
    const response = await FaxServicesAPI.getHealth({ headers: { 'x-correlation-id': xCorrelationId } });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: response });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers, 'Response headers do not contain X-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.headers['x-correlation-id']).to.equal(xCorrelationId);
  });
});