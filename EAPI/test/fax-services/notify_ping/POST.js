// utils:
const { expect, addContext, config} = require('../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');

const faxServicesAPI = new FaxServicesAPI();

// validation schemas:
// config constants:
const FAX_USER = config.get('account_details');

describe('POST /notify/ping @regression @reg4  ', () => {
  const endpoint = 'POST /notify/ping';

      it('C48057 > should return success with service key', async function () {
        this.test.testRailIds = ['48057'];

        // WHEN
        const response = await faxServicesAPI.postNotifyPing({
          headers: { 'service-key': FAX_USER.outbound_servicekey }
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response)
        });
        this.test.response = response;
        expect(response.status).to.equal(204);
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.headers, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
      });

      it('C48057 > should return success with subscription-id @smoke', async function () {
        this.test.testRailIds = ['48057'];

        // WHEN
        const response = await faxServicesAPI.postNotifyPing({
          headers: { 'subscription-id': FAX_USER.inbound_subscription_id }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status).to.equal(204);
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.headers, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
      });

  context('should return success ', async () => {
    it('C48060 > using empty service key', async function () {
      this.test.testRailIds = ['48060'];

      // WHEN
      const response = await faxServicesAPI.postNotifyPing({
        headers: { 'service-key': '' },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(204);
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.headers, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
    });

    it('C48060 > using empty subscription id', async function () {
      this.test.testRailIds = ['48060'];

      // WHEN
      const response  = await faxServicesAPI.postNotifyPing({
        headers: { 'subscription-id': '' },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(204);
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.headers, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
    });

    it('C48061 > using invalid service key', async function () {
      this.test.testRailIds = ['48061'];

      // WHEN
      const response = await faxServicesAPI.postNotifyPing({
        headers: { 'service-key': 'invalid' },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(204);
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.headers, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
    });

    it('C48061 > using invalid subscription id', async function () {
      this.test.testRailIds = ['48061'];

      // WHEN
      const response = await faxServicesAPI.postNotifyPing({
        headers: { 'subscription-id': 'invalid' },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(204);
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.headers, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
    });
  })

  it('C48058 > should receive 403 "Forbidden" error response using invalid API token', async function () {
        this.test.testRailIds = ['48058'];

        // GIVEN
        const expectedError = [{
          error_code: 'Forbidden'
        }];

        // WHEN
        const { status, message, response } = await faxServicesAPI.postNotifyPing({
          authorized: false,
          headers: { Authorization: 'Bearer invalidToken' },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(403);
        expect(message).to.equal('Forbidden');
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.body.errors).to.deep.equal(expectedError);
      });

  it('C48059 > should receive 403 "Forbidden" error response using empty API token', async function () {
    this.test.testRailIds = ['48059'];

    // GIVEN
    const expectedError = [{
      error_code: 'Forbidden'
    }];

    // WHEN
    const { status, message, response } = await faxServicesAPI.postNotifyPing({
      authorized: false,
      headers: { Authorization: '' },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(status, 'Response status code is incorrect').to.equal(403);
    expect(message).to.equal('Forbidden');
    expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id']).to.be.a.uuid();
    expect(response.body.errors).to.deep.equal(expectedError);
  });
});