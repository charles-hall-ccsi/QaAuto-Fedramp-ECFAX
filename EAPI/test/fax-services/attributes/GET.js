// utils:
const { expect, addContext, moment, lodash: { sample, sampleSize }, config, faker } = require('../../../helpers/common_libs');
const { randomInt, randomCase, obfuscateSensitiveData, skip } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');

const faxServicesAPI = new FaxServicesAPI();

// validation schemas:
const errorsSchema = require('../../../schemas/errors');
const attributSchema = require('../../../schemas/attributes');


describe('GET /attributes @regression @reg3', async () => {
  const endpoint = 'GET /attributes';
  context('Positive Scenarios', async () => {
    it('C125945 > should return list of attributes for sign in jwt @smoke', async function () {
      this.test.testRailIds = ['125945'];

      // GIVEN
      const xCorrelationId = faker.random.uuid();

      // WHEN
      const attributes = await faxServicesAPI.getAttributesadata( { headers: {
        'x-correlation-id': xCorrelationId
      }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: attributes });
      this.test.response = attributes;
      expect(attributes.status, 'Response status code is incorrect').to.equal(200);
      expect(attributes.headers, 'Response headers do not contain X-correlation-id').to.contain.keys('x-correlation-id');
      expect(attributes.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
      expect(attributes.headers['x-correlation-id']).to.equal(xCorrelationId);
      expect(attributes.body, 'Response body is incorrect').to.be.jsonSchema(attributSchema);
    });    
  });

  context('Negative Scenarios', async () => {   
    it('C128828 > should receive 401 UNAUTHORIZED error response using invalid API token ', async function () {
      this.test.testRailIds = ['128828'];

      // GIVEN
      const expectedError = [{
          error_code: 'UNAUTHORIZED',
          developer_message: 'null',
          user_message: 'Authentication token is missing or invalid.'
        }];

        // WHEN
        const { status, message, response } = await faxServicesAPI.getAttributesadata({
          authorized: false,
          headers: {
            Authorization: 'Bearer invalidToken'
          },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(401);
        expect(message).to.equal('Unauthorized');
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });    
  });
});