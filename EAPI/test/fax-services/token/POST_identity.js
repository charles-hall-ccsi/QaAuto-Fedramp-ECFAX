const { config, faker, expect, addContext } = require('../../../helpers/common_libs');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');
const TokenAPI = require('../../../helpers/services/tokenAPI');

const faxServicesAPI = new FaxServicesAPI();

const statusSchema = require('../../../schemas/statusInfo');

// config constants:
const FAX_USER = config.get('account_details');

describe('POST /tokens @token', async () => {
  it('should generate the JWT', async () => {
    // GIVEN
    const principalID = FAX_USER.principal_id;

    // WHEN
    const userToken = await TokenAPI.getToken(principalID);

    // THEN
    console.log('TOKEN: ', userToken.text)
  })
})

describe(`@regression @reg4 e2e negative cases - "www-Authenticate" response header}`, async () => {
  it('should get status', async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await FaxServicesAPI.getStatus({
      headers: { Authorization: `Bearer `}
    });

    // THEN
    addContext(this, { title: 'GET/status response', value: response });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);
    expect(response.body, 'Response body is incorrect').to.be.jsonSchema(statusSchema);
  });

  it('should send a fax (multipart)', async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await faxServicesAPI.sendFaxMultipart({
      headers: { 'service-key': config.account_details.outbound_servicekey },
      authorized: false,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: 'GET/status response', value: response });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it('should send a fax (json)', async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await faxServicesAPI.sendFax({
      headers: { 'service-key': config.account_details.outbound_servicekey },
      authorized: false,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: 'GET/status response', value: response });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'GET /faxes/sent' endpoint should return the sent fax`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await faxServicesAPI.getSentFaxes({
      headers: { 'service-key': config.account_details.outbound_servicekey },
      authorized: false,
      allowErrors: true
    });

    // THEN
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'GET /faxes/{sent_fax_id}/metadata' endpoint should return sent fax metadata`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await faxServicesAPI.getFaxMetadata({
      faxId: faker.random.uuid(),
      headers: { Authorization: `Bearer `},
      allowErrors: true
    });

    // THEN
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'POST /faxes/metadata' endpoint should return sent fax metadata`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await faxServicesAPI.getFaxesMetadata({
      faxIds: [faker.random.uuid()],
      headers: { Authorization: `Bearer invalid`},
      allowErrors: true
    });

    // THEN
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'GET /faxes/{sent_fax_id}/image' endpoint should return sent fax image`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await faxServicesAPI.getFaxImage({
      faxId: faker.random.uuid(),
      headers: { 'service-key': config.account_details.inbound_servicekey },
      authorized: false,
      allowErrors: true
    });

    // THEN
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'GET /notifications' endpoint should return OUTBOUND notification`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const responseNotifications = await faxServicesAPI.getNotifications({
      headers: { Authorization: `Bearer `},
      allowErrors: true
    });

    // THEN
    this.test.response = responseNotifications;
    expect(responseNotifications.status, 'Response status code is incorrect').to.equal(403);
    expect(responseNotifications.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(responseNotifications.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(responseNotifications.response.headers).to.contain.keys('www-authenticate');
    expect(responseNotifications.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'DELETE /faxes/{sent_fax_id}/image' endpoint should not delete sent fax image`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const responseDeleteFaxImage = await faxServicesAPI.deleteFaxImage({
      faxId: faker.random.uuid(),
      headers: { Authorization: `Bearer invalidToken`, 'subscription-id': config.account_details.outbound_subscription_id },
      authorized: false,
      allowErrors: true
    });

    // THEN
    this.test.response = responseDeleteFaxImage;
    expect(responseDeleteFaxImage.status, 'Response status code is incorrect').to.equal(403);
    expect(responseDeleteFaxImage.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(responseDeleteFaxImage.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(responseDeleteFaxImage.response.headers).to.contain.keys('www-authenticate');
    expect(responseDeleteFaxImage.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'DELETE /faxes/{sent_fax_id}' endpoint should delete sent fax`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const responseDeleteFax = await faxServicesAPI.deleteFax({
      faxId: faker.random.uuid(),
      headers: { 'subscription-id': config.account_details.outbound_subscription_id },
      authorized: false,
      allowErrors: true
    });

    // THEN
    this.test.response = responseDeleteFax;
    expect(responseDeleteFax.status, 'Response status code is incorrect').to.equal(403);
    expect(responseDeleteFax.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(responseDeleteFax.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(responseDeleteFax.response.headers).to.contain.keys('www-authenticate');
    expect(responseDeleteFax.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'GET /faxes/received' endpoint should return test fax`, async function () {
    this.test.testRailIds = ['119149'];

    const response = await faxServicesAPI.getReceivedFaxes({
      headers: { 'service-key': config.account_details.outbound_servicekey },
      authorized: false,
      allowErrors: true
    });

    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'GET /faxes/{received_fax_id}/metadata' endpoint should return received fax metadata`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await faxServicesAPI.getFaxMetadata({
      faxId: faker.random.uuid() ,
      headers: { 'service-key': FAX_USER.inbound_servicekey },
      authorized: false,
      allowErrors: true
    });

    // THEN
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'POST /faxes/metadata' endpoint should return received fax metadata`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await faxServicesAPI.getFaxesMetadata({
      faxIds: [ faker.random.uuid() ],
      headers: { Authorization: `Bearer token`},
      allowErrors: true
    });

    // THEN
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'GET /faxes/{received_fax_id}/image' endpoint should return received fax image`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await faxServicesAPI.getFaxImage({
      faxId: faker.random.uuid(),
      headers: { Authorization: `Bearer `},
      allowErrors: true
    });

    // THEN
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'GET /notifications' endpoint should return INBOUND notification`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await faxServicesAPI.getNotifications({
      headers: { 'service-key': FAX_USER.inbound_servicekey },
      authorized: false,
      allowErrors: true
    });

    // THEN
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'DELETE /faxes/{received_fax_id}/image' endpoint should delete received fax image`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await faxServicesAPI.deleteFaxImage({
      faxId: faker.random.uuid(),
      headers: { Authorization: `Bearer tokenInvalid`, 'subscription-id': config.account_details.inbound_subscription_id },
      allowErrors: true
    });

    // THEN
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });

  it(`'DELETE /faxes/{received_fax_id}' endpoint should delete received fax`, async function () {
    this.test.testRailIds = ['119149'];

    // WHEN
    const response = await faxServicesAPI.deleteFax({
      faxId: faker.random.uuid(),
      headers: { 'service-key': FAX_USER.inbound_servicekey },
      authorized: false,
      allowErrors: true
    });

    // THEN
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.response.headers).to.contain.keys('www-authenticate');
    expect(response.response.headers['www-authenticate']).to.equal(`Basic realm="Consensus"`);
  });
});