// utils:
const { expect, config, lodash: { sample }, addContext,
  faker, moment
} = require('../../../helpers/common_libs');
const { waitUntil, obfuscateSensitiveData, skip } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');

const faxServicesApi = new FaxServicesAPI();

const fstorApi = require('../../../helpers/services/fstorApi');

// validation schemas:
const errorsSchema = require('../../../schemas/errors');
const TokenAPI = require('../../../helpers/services/tokenAPI');

// config constants:
const ENV = config.get('env');
const FAX_USER = config.get('account_details');
const FAX_USER2 = config.get('account_details_other_tenant');
const FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

describe('DELETE /faxes/{fax_id} @regression @reg2 ', async () => {
  const endpoint = 'DELETE /faxes/{fax_id}';
  let outboundServiceKey
  let inboundServiceKey

  before( async() => {
    outboundServiceKey = FAX_USER.outbound_servicekey;
    inboundServiceKey = FAX_USER.inbound_servicekey
  })

  it('C51164 > should delete Outbound fax @smoke @prod', async function () {
    this.test.testRailIds = ['51164'];

    // GIVEN
    let faxId;
    if (config.get('env').includes('prod')) {
      const { body } = await faxServicesApi.sendFax();
      faxId = body[0].fax_id;
    } else {
      const { body } = await fstorApi.createOutboundFax();
      faxId = body.repository_id;
    }

    // WHEN
    const response = await waitUntil(() =>
      faxServicesApi.deleteFax({ faxId }),
      120000, 6000);

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status).to.equal(204);
    expect(response.headers).to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id']).to.be.a.uuid();

    // WHEN
    const metadataResponse = await faxServicesApi.getFaxMetadata({
      faxId,
      allowErrors: true
    });

    // THEN
    expect(metadataResponse.status).equal(404);
  });

  it('C51165 > should delete Inbound fax @smoke @prod', async function () {
    this.test.testRailIds = ['51165'];

    // GIVEN
    let faxId;
    if (config.get('env').includes('prod')) {
      const testStartTime = moment().tz('GMT').format(FORMAT);
      await faxServicesApi.sendFax();
      faxId = await waitUntil(async () => {
        const { body } = await faxServicesApi.getReceivedFaxes({
          parameters: { min_completed_timestamp: testStartTime }
        });
        expect(body.faxes[0].fax_id,
          `Sent fax didn't appear in received`
        ).to.be.a.uuid();
        return body.faxes[0].fax_id;
      }, 180000, 6000);
    } else {
      const { body } = await fstorApi.createInboundFax();
      faxId = body.repository_id;
    }

    // WHEN
    const response = await faxServicesApi.deleteFax({
      faxId, headers: { 'service-key': inboundServiceKey }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status).to.equal(204);
    expect(response.headers).to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id']).to.be.a.uuid();

    // WHEN
    const { status } = await faxServicesApi.getFaxMetadata({
      faxId,
      allowErrors: true
    });

    // THEN
    expect(status).equal(404);
  });

  it('C46223 > should delete Outbound fax with outbound subscription id @smoke @prod', async function () {
    this.test.testRailIds = ['46223'];

    // GIVEN
    let faxId;
    if (config.get('env').includes('prod')) {
      const { body } = await faxServicesApi.sendFax();
      faxId = body[0].fax_id;
    } else {
      const { body } = await fstorApi.createOutboundFax();
      faxId = body.repository_id;
    }

    // WHEN
    const response = await waitUntil(() =>
        faxServicesApi.deleteFax({
          faxId,
          headers: { 'subscription-id': FAX_USER.outbound_subscription_id }
        }),
      120000, 6000);

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status).to.equal(204);
    expect(response.headers).to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id']).to.be.a.uuid();

    // WHEN
    const metadataResponse = await faxServicesApi.getFaxMetadata({
      faxId,
      allowErrors: true
    });

    // THEN
    expect(metadataResponse.status).equal(404);
  });

  it('C46227 > should delete Inbound fax with inbound subscription id @smoke @prod', async function () {
    this.test.testRailIds = ['46227'];

    // GIVEN
    let faxId;
    if (config.get('env').includes('prod')) {
      const testStartTime = moment().tz('GMT').format(FORMAT);
      await faxServicesApi.sendFax();
      faxId = await waitUntil(async () => {
        const { body } = await faxServicesApi.getReceivedFaxes({
          parameters: { min_completed_timestamp: testStartTime }
        });
        expect(body.faxes[0].fax_id,
          `Sent fax didn't appear in received`
        ).to.be.a.uuid();
        return body.faxes[0].fax_id;
      }, 120000, 6000);
    } else {
      const { body } = await fstorApi.createInboundFax();
      faxId = body.repository_id;
    }

    // WHEN
    const response = await faxServicesApi.deleteFax({
      faxId,
      headers: { 'subscription-id': FAX_USER.inbound_subscription_id }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status).to.equal(204);
    expect(response.headers).to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id']).to.be.a.uuid();

    // WHEN
    const { status } = await faxServicesApi.getFaxMetadata({ faxId, allowErrors: true });

    // THEN
    expect(status).equal(404);
  });

  it('C51166 > should delete a fax with transaction-id ', async function () {
    this.test.testRailIds = ['51166'];

    // GIVEN
    const transactionId = faker.random.uuid();
    let faxId;
    if (config.get('env').includes('prod')) {
      const { body } = await faxServicesApi.sendFax();
      faxId = body[0].fax_id;
    } else {
      const { body } = await fstorApi.createOutboundFax();
      faxId = body.repository_id;
    }

    // WHEN
    const response = await waitUntil(() => faxServicesApi.deleteFax({
        faxId,
        headers: { 'service-key': outboundServiceKey, 'transaction-id': transactionId }
      }), 120000, 6000);

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status).to.equal(204);
    expect(response.headers).to.contain.keys('transaction-id');
    expect(response.headers['transaction-id']).to.equal(transactionId);
    expect(response.headers).to.contain.keys('x-correlation-id');
  });

  it('C51170 > should delete a fax with x-correlation-id passed as a header ', async function () {
    this.test.testRailIds = ['51170'];

    // GIVEN
    const xCorrelationId = faker.random.uuid();
    let faxId;
    if (config.get('env').includes('prod')) {
      const { body } = await faxServicesApi.sendFax();
      faxId = body[0].fax_id;
    } else {
      const { body } = await fstorApi.createOutboundFax();
      faxId = body.repository_id;
    }

    // WHEN
    const { status: deleteStatus, headers } = await waitUntil(() =>
      faxServicesApi.deleteFax({
        faxId,
        headers: { 'service-key': outboundServiceKey, 'x-correlation-id': xCorrelationId }
      }), 120000, 6000);

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(headers) });
    this.test.response = headers;
    expect(deleteStatus).to.equal(204);
    expect(headers).to.contain.keys('x-correlation-id');
    expect(headers['x-correlation-id']).to.equal(xCorrelationId);
  });

    it('C51171 > deleting fax with "NOT_STORED" fax status ', async function () {
      this.test.testRailIds = ['51171'];

      // GIVEN
      const responseSentFax = await faxServicesApi.sendFaxMultipart({
        payloadOptions: { onlyRequiredParameters: true }
      });
      const notStoredFaxId = responseSentFax.body[0].fax_id;

      // WHEN
      const response = await waitUntil(() =>
          faxServicesApi.deleteFax({ faxId: notStoredFaxId }),
        120000, 6000);

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(204);
      expect(response.headers).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();

      // WHEN
      const metadataResponse = await faxServicesApi.getFaxMetadata({
        faxId: notStoredFaxId,
        allowErrors: true
      });

      // THEN
      expect(metadataResponse.status).equal(404);
    });

  it('C51172 > should receive 403 "Forbidden" error response using invalid API token ', async function () {
        this.test.testRailIds = ['51172'];

      // GIVEN
      const expectedError = [{
        error_code: 'Forbidden'
      }];
      const faxId = '6ccc9de0-f1bc-1785-e053-5501b00ae7ed';

      // WHEN
      const { status, response } = await faxServicesApi.deleteFax({
        faxId,
        headers: { Authorization: 'Bearer invalidToken', 'service-key': outboundServiceKey },
        authorized: false,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body.errors).to.deep.equal(expectedError);
      });

  it('C51167 > should receive 403 "Forbidden" error response using empty API token ', async function () {
    this.test.testRailIds = ['51167'];

    // GIVEN
    const expectedError = [{
      error_code: 'Forbidden'
    }];
    const faxId = '6ccc9de0-f1bc-1785-e053-5501b00ae7ed';

    // WHEN
    const { status, response } = await faxServicesApi.deleteFax({
      faxId,
      headers: { Authorization: '', 'service-key': outboundServiceKey },
      authorized: false,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(status, 'Response status code is incorrect').to.equal(403);
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.body.errors).to.deep.equal(expectedError);
  });

  context('should receive 403 "Forbidden" error response ', async () => {
    it('C51168 > using empty service-key', async function () {
      this.test.testRailIds = ['51168'];

      // GIVEN
      const expectedError = [{
        error_code: 'BAD_REQUEST',
        developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
        user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
      }];
      const faxId = '6ccc9de0-f1bc-1785-e053-5501b00ae7ed';

      // WHEN
      const { status, response } = await faxServicesApi.deleteFax({
        faxId,
        headers: { 'service-key': '' },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(400);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C51173 > using invalid service-key', async function () {
      this.test.testRailIds = ['51173'];

      // GIVEN
      const faxId = '11111111-2222-3333-4444-555555555555';
      const serviceKey = 'invalid';
      const expectedError = [{
        error_code: 'FORBIDDEN',
        developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
        user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
      }];

      // WHEN
      const { status, message, response } = await faxServicesApi.deleteFax({
            faxId,
            headers: { 'service-key': serviceKey },
            allowErrors: true
          });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(message).to.equal('Forbidden');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C50559 > using empty subscription-id', async function () {
      this.test.testRailIds = ['50559'];

      // GIVEN
      const expectedError = [{
        error_code: 'BAD_REQUEST',
        developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
        user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
      }];
      const faxId = '6ccc9de0-f1bc-1785-e053-5501b00ae7ed';

      // WHEN
      const { status, response } = await faxServicesApi.deleteFax({
        faxId,
        headers: { 'subscription-id': '' },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(400);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C50557 > using invalid subscription-id', async function () {
      this.test.testRailIds = ['50557'];

      // GIVEN
      const invalidSubscriptionID = 'invalid';
      const expectedError = [{
        error_code: 'FORBIDDEN',
        developer_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
        user_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
      }];
      const faxId = '6ccc9de0-f1bc-1785-e053-5501b00ae7ed';

      // WHEN
      const { status, response } = await faxServicesApi.deleteFax({
        faxId,
        headers: { 'subscription-id': invalidSubscriptionID },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });
  });

  context('should receive 404 "Not Found" error response ', async () => {
    it('C51175 > sending not existing fax id', async function () {
      this.test.testRailIds = ['51175'];

      // GIVEN
      const faxId = '6ccc9de0-f1bc-1785-e053-5501b00ae7ed';
      const expectedError = [{
        developer_message: `Resource not found for fax_id=${faxId}.`,
        element_name: 'fax_id',
        error_code: 'not_found',
        user_message: `Resource not found for fax_id=${faxId}.`
      }];

      // WHEN
      const { status, message, response } = await faxServicesApi.deleteFax({ faxId, allowErrors: true });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(404);
      expect(message).to.equal('Not Found');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });
  });

  it('C52492 > should return an error if fax is deleted by another user', async function () {
    this.test.testRailIds = ['52492'];
    if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');
    if (!config.get('apis.jwt.access_token2')) skip(this, 'Skipped because tenant B token is not available');

    // GIVEN
    // find inbound fax:
    const { body: { faxes } } = await faxServicesApi.getReceivedFaxes({});
    const faxId = sample(faxes).fax_id;
    const expectedError = [{
      developer_message: `Service key ${FAX_USER2.inbound_servicekey } is not valid or the user is not authorized to perform the requested actions on the service key.`,
      error_code: 'FORBIDDEN',
      user_message: `Service key ${FAX_USER2.inbound_servicekey} is not valid or the user is not authorized to perform the requested actions on the service key.`
    }];

    // WHEN
    const anotherUserToken = config.get('apis.jwt.access_token2');

    const response = await faxServicesApi.deleteFax({
      faxId,
      headers: {
        Authorization: `Bearer ${anotherUserToken}`,
        'service-key': FAX_USER2.inbound_servicekey
      },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.response.body).to.be.jsonSchema(errorsSchema);
    expect(response.response.body.errors).to.deep.equal(expectedError);

    // WHEN
    const { status } = await faxServicesApi.getFaxMetadata({
      faxId,
      headers: { 'service-key': inboundServiceKey }
    });

    // THEN
    expect(status).equal(200);
  });

  context('should return an error if ', async () => {
    it('C52490 > try to delete Outbound fax with inbound service-key', async function () {
      this.test.testRailIds = ['52490'];

      // GIVEN
      const expectedError = {
        developer_message: `Service key ${inboundServiceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
        error_code: 'FORBIDDEN',
        user_message: `Service key ${inboundServiceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
      };

      // find a fax:
      const sentFaxesResponse = await faxServicesApi.getSentFaxes(
        {
          parameters: {
            transmission_status: 'complete'
          }
        });
      const faxId = sample(sentFaxesResponse.body.faxes).fax_id;

      // WHEN
      const { response } = await faxServicesApi.deleteFax({
        faxId,
        headers: { 'service-key': inboundServiceKey },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(403);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body.errors[0]).to.include(expectedError);

      // WHEN
      const responseMetadata = await faxServicesApi.getFaxMetadata({
        faxId
      });

      // THEN
      expect(responseMetadata.status).equal(200);
    });

    it('C52491 > try delete inbound fax with outbound service-key', async function () {
      this.test.testRailIds = ['52491'];

      // GIVEN
      const expectedError = {
        developer_message: `Service key ${outboundServiceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
        error_code: 'FORBIDDEN',
        user_message: `Service key ${outboundServiceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
      };
      // find received fax:
      const receivedFaxesResponse = await faxServicesApi.getReceivedFaxes();
      const faxId = sample(receivedFaxesResponse.body.faxes).fax_id;

      // WHEN
      const { response } = await faxServicesApi.deleteFax({
        faxId,
        headers: { 'service-key': outboundServiceKey },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(403);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body.errors[0]).to.include(expectedError);

      // WHEN
      const responseMetadata = await faxServicesApi.getFaxMetadata({
        faxId,
        headers: {'service-key': inboundServiceKey }
      });

      // THEN
      expect(responseMetadata.status).equal(200);

      // WHEN
      const responseImage = await faxServicesApi.getFaxImage({
        faxId,
        headers: {'service-key': inboundServiceKey }
      });

      // THEN
      expect(responseImage.status).equal(200);
    });

    it('C46233 > try to delete outbound fax with inbound subscription id', async function () {
      this.test.testRailIds = ['46233'];

      // GIVEN
      const expectedError = {
        developer_message: `Subscription id ${FAX_USER.inbound_subscription_id} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
        error_code: 'FORBIDDEN',
        user_message: `Subscription id ${FAX_USER.inbound_subscription_id} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
      };

      // find a fax:
      const sentFaxesResponse = await faxServicesApi.getSentFaxes(
        {
          parameters: {
            transmission_status: 'complete'
          }
        });
     const faxId = sample(sentFaxesResponse.body.faxes).fax_id;

      // WHEN
      const response = await faxServicesApi.deleteFax({
            faxId,
            headers: { 'subscription-id': FAX_USER.inbound_subscription_id },
            allowErrors: true
          });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(403);
      expect(response.response.headers).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body.errors[0]).to.include(expectedError);

      // WHEN
      const responseMetadata = await faxServicesApi.getFaxMetadata({
        faxId
      });

      // THEN
      expect(responseMetadata.status).equal(200);
    });

    it('C50784 > try to delete inbound fax with outbound subscription id', async function () {
      this.test.testRailIds = ['50784'];

      // GIVEN
      const expectedError = {
        developer_message: `Subscription id ${FAX_USER.outbound_subscription_id} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
        error_code: 'FORBIDDEN',
        user_message: `Subscription id ${FAX_USER.outbound_subscription_id} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
      };

      // find received fax:
      const receivedFaxesResponse = await faxServicesApi.getReceivedFaxes();
      const faxId = sample(receivedFaxesResponse.body.faxes).fax_id;

      // WHEN
      const response = await faxServicesApi.deleteFax({
        faxId,
        headers: { 'subscription-id': FAX_USER.outbound_subscription_id },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(403);
      expect(response.response.headers).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body.errors[0]).to.include(expectedError);

      // WHEN
      const responseMetadata = await faxServicesApi.getFaxMetadata({
        faxId,
       headers: {'service-key': inboundServiceKey }
      });

      // THEN
      expect(responseMetadata.status).equal(200);

      // WHEN
      const responseImage = await faxServicesApi.getFaxImage({
        faxId,
        headers: {'service-key': inboundServiceKey }
      });

      // THEN
      expect(responseImage.status).equal(200);
    });
  });
});