const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const { expect, addContext } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const statusInfoObjectSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/statusInfoObjectSchema');

describe('Retrieve Status Info', () => {
  const endpoint = 'GET /status/info';

  describe(`${endpoint}`, () => {
    it('C68512: Identity API (@smoke, @regression)', async function one() {
      this.test.testRailIds = ['68512'];

      // WHEN
      const response = await IdentityAPI.getStatusInfo();

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(statusInfoObjectSchema);
    });
  });
});
