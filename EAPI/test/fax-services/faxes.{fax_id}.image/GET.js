// utils:
const path = require('path');
const { expect, config, isBase64, addContext, faker, lodash: { sample }, moment } = require('../../../helpers/common_libs');
const { obfuscateSensitiveData, waitUntil, skip } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');
const TokenAPI = require('../../../helpers/services/tokenAPI');

const faxServicesAPI = new FaxServicesAPI();

// validation schemas:
const errorsSchema = require('../../../schemas/errors');
const successSchema = require('../../../schemas/postFaxes');

// config constants:
const FAX_USER = config.get('account_details');
const FAX_USER2 = config.get('account_details_other_tenant');
const ENV = config.get('env')
const FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

describe('GET /faxes/{fax_id}/image @regression @reg2 ', () => {
  const endpoint = 'GET /faxes/{fax_id}/image';
  let outboundServiceKey;
  let inboundServiceKey;

  before(async () => {
    outboundServiceKey = FAX_USER.outbound_servicekey;
    inboundServiceKey = FAX_USER.inbound_servicekey;
  })

  context('Needs valid fax id', () => {
    let receivedFaxId;
    let sentFaxId;

    before('get inbound and outbound faxId', async () => {
      // get all sent faxes:
      const requestParams = {
        transmission_status: 'complete'
      };
      const sentFaxesResponse = await faxServicesAPI.getSentFaxes({
        parameters: requestParams
     });

      // find a fax with valid image:
      const sentFax = sample(sentFaxesResponse.body.faxes);
      if (!sentFax) {
        throw new Error('No sent faxes found with transmission_status=complete');
      }
      sentFaxId = sentFax.fax_id;

      // get all received faxes:
      const receivedFaxesResponse = await faxServicesAPI.getReceivedFaxes({
        parameters: {
          min_completed_timestamp: moment().subtract(6, 'days').format('YYYY-MM-DDTHH:mm:ss')
        }
      });

      // find a fax with valid image:
      const receivedFax = sample(receivedFaxesResponse.body.faxes);
      if (!receivedFax) {
        throw new Error('No received faxes found in the last 6 days');
      }
      receivedFaxId = receivedFax.fax_id;
    });

    it('C44239 > should retrieve received fax image with inbound service key @smoke @prod', async function () {
      this.test.testRailIds = ['44239'];

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: {'service-key': inboundServiceKey }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty').to.be.a.uuid();
      expect(response.body.fax_id).to.equal(receivedFaxId);
      expect(response.body.file_name).to.equal(`${receivedFaxId}.PDF`);
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).not.to.equal(false);
    });

    it('C48198 > should retrieve sent fax image with outbound service key ', async function () {
      this.test.testRailIds = ['48198'];

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: sentFaxId,
        headers: { 'service-key': outboundServiceKey },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body.fax_id).to.equal(sentFaxId);
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).not.to.equal(false);
    });

    it('C60772 > should retrieve received fax image with inbound subscription-id @smoke @prod', async function () {
      this.test.testRailIds = ['60772'];

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: {'subscription-id': FAX_USER.inbound_subscription_id }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty').to.be.a.uuid();
      expect(response.body.fax_id).to.equal(receivedFaxId);
      expect(response.body.file_name).to.equal(`${receivedFaxId}.PDF`);
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).not.to.equal(false);
    });

    it('C60773 > should retrieve sent fax image with outbound subscription-id ', async function () {
      this.test.testRailIds = ['60773'];

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: sentFaxId,
        headers: { 'subscription-id': FAX_USER.outbound_subscription_id },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body.fax_id).to.equal(sentFaxId);
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).not.to.equal(false);
    });

    it('C44240 > should retrieve received fax image with in PDF format @smoke ', async function () {
      this.test.testRailIds = ['44240'];

      // GIVEN
      const desiredFormat = 'pdf';

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: {'service-key': inboundServiceKey },
        parameters: {
          desired_format: desiredFormat
        }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.include({
        fax_id: receivedFaxId,
        file_name: `${receivedFaxId}.${desiredFormat.toUpperCase()}`
      });
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);
    });

    // customers rarely retrieve an image in tiff format
    it('C48197 > should retrieve received fax image in TIFF format', async function () {
      this.test.testRailIds = ['48197'];
      // GIVEN
      const desiredFormat = 'tiff';

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        parameters: {
          desired_format: desiredFormat
        },
        headers: {'service-key': inboundServiceKey }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.include({
        fax_id: receivedFaxId,
        file_name: `${receivedFaxId}.${desiredFormat.toUpperCase()}`
      });
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);
    });

    it('C50469 > should retrieve fax image passing transaction-id header ', async function () {
      this.test.testRailIds = ['50469'];

      // GIVEN
      const transactionId = faker.random.uuid();

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: {'service-key': inboundServiceKey, 'transaction-id': transactionId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').to.contain.keys('transaction-id');
      expect(response.headers['transaction-id']).to.equal(transactionId);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty').to.be.a.uuid();
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body.fax_id).to.equal(receivedFaxId);
      expect(response.body.file_name).to.be.oneOf([`${receivedFaxId}.PDF`]);
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);
    });

    it('C51421 > should retrieve fax image passing x-correlation-id header ', async function () {
      this.test.testRailIds = ['51421'];

      // GIVEN
      const xCorrelationId = faker.random.uuid();

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: {'service-key': inboundServiceKey, 'x-correlation-id': xCorrelationId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty').to.be.a.uuid();
      expect(response.headers['x-correlation-id']).to.equal(xCorrelationId);
      expect(response.body.fax_id).to.equal(receivedFaxId);
      expect(response.body.file_name).to.be.oneOf([`${receivedFaxId}.PDF`]);
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);
    });

    context('C44241 > query parameters enums must be case insensitive ', () => {
      ['PDF', 'pdF'].forEach(desiredFormat => {
        it(`desired_format: ${desiredFormat}`, async function () {
          this.test.testRailIds = ['44241'];

          // WHEN
          const response = await faxServicesAPI.getFaxImage({
            faxId: receivedFaxId,
            headers: {'service-key': inboundServiceKey },
            parameters: { desired_format: desiredFormat }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
          expect(response.body).to.include({
            file_name: `${receivedFaxId}.${desiredFormat.toUpperCase()}`
          });
        });
      });
    });

    context('should return an error if ', async () => {
      [
        {
          testCase: 'C49598 > sent fax is retrieved with inbound service key',
          faxDirection: 'outbound',
          testRailIds: ['49598']
        },
        {
          testCase: 'C49597 > received fax is retrieved with outbound service key',
          faxDirection: 'inbound',
          testRailIds: ['49597']
        }
      ].forEach(({ testCase, faxDirection, testRailIds }) => {
        it(`${testCase}`, async function () {
          this.test.testRailIds = testRailIds;

          // GIVEN
          const faxId = (faxDirection === 'outbound') ? sentFaxId : receivedFaxId;
          const serviceKey = (faxDirection === 'outbound') ? inboundServiceKey : outboundServiceKey
          const expectedError = {
            developer_message: `The user is not authorized to perform the requested actions.`,
            error_code: 'UNAUTHORIZED',
            user_message: `The subscription-id/service-key is invalid or the user is not authorized to perform the requested actions.`
          };

          // WHEN
          const response = await faxServicesAPI.getFaxImage({
            faxId,
            headers: { 'service-key': serviceKey },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(401);
          expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
          expect(response.response.body.errors[0]).to.include(expectedError);
        });
      });
    });

    context('should return an error if ', async () => {
      [
        {
          testCase: ' C60775 > sent fax is retrieved with inbound subscription-id',
          faxDirection: 'outbound',
          testRailIds: ['60775']
        },
        {
          testCase: ' C44252 > received fax is retrieved with outbound subscription-id',
          faxDirection: 'inbound',
          testRailIds: ['44252']
        }
      ].forEach(({ testCase, faxDirection,testRailIds }) => {
        it(`${testCase}`, async function () {
          this.test.testRailIds = testRailIds;

          // GIVEN
          const faxId = (faxDirection === 'outbound') ? sentFaxId : receivedFaxId;
          const subscriptionID = (faxDirection === 'outbound') ? FAX_USER.inbound_subscription_id : FAX_USER.outbound_subscription_id
          const expectedError = {
            developer_message: `The user is not authorized to perform the requested actions.`,
            error_code: 'UNAUTHORIZED',
            user_message: `The subscription-id/service-key is invalid or the user is not authorized to perform the requested actions.`
          };

          // WHEN
          const response = await faxServicesAPI.getFaxImage({
            faxId,
            headers: { 'subscription-id': subscriptionID },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(401);
          expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
          expect(response.response.body.errors[0]).to.include(expectedError);
        });
      });
    });

    it('C44242 > should return error if invalid image format is supplied ', async function () {
      this.test.testRailIds = ['44242'];

      // GIVEN
      const desiredFormat = 'txt';

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: {'service-key': inboundServiceKey },
        parameters: {
          desired_format: desiredFormat
        },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response).to.be.an('error');
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body.errors[0]).to.include({
        error_code: 'INVALID_VALUE',
        element_name: 'desired_format',
        developer_message: 'Must be one of [TIFF, PDF]',
        user_message: 'Must be one of [TIFF, PDF]'
      });
    });

    it('C48612 > should return an error if fax image is retrieved by another user ', async function () {
      this.test.testRailIds = ['48612'];
      if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');
      if (!config.get('apis.jwt.access_token2')) skip(this, 'Skipped because tenant B token is not available');
      if (!FAX_USER2.inbound_servicekey) skip(this, 'Skipped because tenant B does not have an inbound service key');

      // GIVEN
      const expectedError = {
        error_code: "UNAUTHORIZED",
        developer_message: "The user is not authorized to perform the requested actions.",
        user_message: "The subscription-id/service-key is invalid or the user is not authorized to perform the requested actions."
      };

      // WHEN
      const anotherUserToken = config.get('apis.jwt.access_token2');

      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: { Authorization: `Bearer ${anotherUserToken}`,
          'service-key': FAX_USER2.inbound_servicekey },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(401);
      expect(response.response.headers).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body.errors[0]).to.include(expectedError);
    });

    it('C48612 > should return an error if image is retrieved using subscription id that belongs to another user ', async function () {
      this.test.testRailIds = ['48612'];

      // GIVEN
      const expectedError = {
        developer_message: `Subscription id ${FAX_USER2.inbound_subscription_id} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
        error_code: 'FORBIDDEN',
        user_message: `Subscription id ${FAX_USER2.inbound_subscription_id} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
      };

      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: { 'subscription-id': FAX_USER2.inbound_subscription_id },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(403);
      expect(response.response.headers).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body.errors[0]).to.include(expectedError);
    });

    it('C44244 > if desired_format parameter is supplied with empty value ', async function () {
      this.test.testRailIds = ['44244'];

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: {'service-key': inboundServiceKey },
        parameters: {
          desired_format: ''
        },
        allowErrors: false
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body.fax_id).to.equal(receivedFaxId);

      expect(response.body.file_name).to.equal(`${receivedFaxId}.PDF`);
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);
    });

    it('C44243 > if invalid parameter name is supplied ', async function () {
      this.test.testRailIds = ['44243'];

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: {'service-key': inboundServiceKey },
        parameters: {
          desiredFormats: 'pdf'
        },
        allowErrors: false
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body.fax_id).to.equal(receivedFaxId);

      expect(response.body.file_name).to.equal(`${receivedFaxId}.PDF`);
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);
    });

    it('C84424 > should not retrieve received fax image for fax with a delivery date more than 30 days ago', async function () {
      this.test.testRailIds = ['84424'];

      // GIVEN
      // get all received faxes:
      const receivedFaxesResponse = await faxServicesAPI.getReceivedFaxes({
        parameters: {
          max_completed_timestamp: moment().subtract(31, 'days').format('YYYY-MM-DDTHH:mm:ss')
        }
      });
      if (receivedFaxesResponse.body.faxes.length === 0) skip(this, 'Skipped because we don\'t have fax image for fax with a delivery date more than 7 days ago');

      // find a fax with valid image:
      const receivedFaxIdOld = sample(receivedFaxesResponse.body.faxes).fax_id;

      const expectedError = {
        error_code: 'OBJECT_NOT_FOUND',
        element_name: 'fax_id',
        developer_message: `Object with fax_id ${receivedFaxIdOld} was removed from the storage.`,
        user_message: `Object with fax_id ${receivedFaxIdOld} was removed from the storage.`
      };

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxIdOld,
        headers: {'service-key': inboundServiceKey },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(404);
      expect(response.response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.response.body.correlation_id).to.equal(response.response.headers['x-correlation-id']);
      expect(response.response.body.errors[0]).to.include(expectedError);
    });
  });

  context('Needs valid fax id with not downloaded image', () => {
    let receivedFaxId;

    before('get inbound faxId', async () => {
      // get all received faxes:
      const fax = sample(await faxServicesAPI.getReceivedFaxes({
        parameters: {
          min_completed_timestamp: moment().subtract(29, 'days').format('YYYY-MM-DDTHH:mm:ss')
        }
      }).then(res => res.body.faxes));
      receivedFaxId = fax.fax_id;

      // WHEN
      await faxServicesAPI.patchFaxMetadata({
        faxId: receivedFaxId,
        payload: { image_downloaded: false },
        headers:{ 'service-key': FAX_USER.inbound_servicekey }
      });
    });

    afterEach(async () => {
      // WHEN
      await faxServicesAPI.patchFaxMetadata({
        faxId: receivedFaxId,
        payload: { image_downloaded: false },
        headers:{ 'service-key': FAX_USER.inbound_servicekey }
      });
    })

    it('C60873 > should retrieve received fax image passing image_downloaded flag as false ', async function() {
      this.test.testRailIds = ['60873'];

      const imageDownloadedStatus = false

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: { 'service-key': inboundServiceKey },
        parameters: {
          image_downloaded: imageDownloadedStatus
        }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty').to.be.a.uuid();
      expect(response.body.fax_id).to.equal(receivedFaxId);
      expect(response.body.file_name).to.equal(`${receivedFaxId}.PDF`);
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).not.to.equal(false);


      // WHEN
      const getFaxMetadataResponse = await faxServicesAPI.getFaxMetadata({
        faxId: receivedFaxId,
        headers:{ 'service-key': FAX_USER.inbound_servicekey }
      });

      // THEN
      expect(getFaxMetadataResponse.body, 'GET /faxes/{fax_id}/metadata response body').to.include({ image_downloaded: imageDownloadedStatus });

      const faxReceived = await faxServicesAPI.getReceivedFaxes().then(res => res.body.faxes.filter(faxInbound => faxInbound.fax_id === receivedFaxId));
      expect(faxReceived[0]).to.include({ image_downloaded: imageDownloadedStatus });
    });

    it('C60862 > should retrieve received fax image passing image_downloaded flag as true ', async function() {
      this.test.testRailIds = ['60862'];

      const imageDownloadedStatus = true

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: { 'service-key': inboundServiceKey },
        parameters: {
          image_downloaded: imageDownloadedStatus
        }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty').to.be.a.uuid();
      expect(response.body.fax_id).to.equal(receivedFaxId);
      expect(response.body.file_name).to.equal(`${receivedFaxId}.PDF`);
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).not.to.equal(false);


      // WHEN
      const getFaxMetadataResponse = await faxServicesAPI.getFaxMetadata({
        faxId: receivedFaxId,
        headers:{ 'service-key': FAX_USER.inbound_servicekey }
      });

      // THEN
      expect(getFaxMetadataResponse.body, 'GET /faxes/{fax_id}/metadata response body').to.include({ image_downloaded: imageDownloadedStatus });

      const faxReceived = await faxServicesAPI.getReceivedFaxes().then(res => res.body.faxes.filter(faxInbound => faxInbound.fax_id === receivedFaxId));
      expect(faxReceived[0]).to.include({ image_downloaded: imageDownloadedStatus });
    });

    it('C60874 > should retrieve received fax image and image_downloaded flag should be set as true by default ', async function() {
      this.test.testRailIds = ['60874'];

      const imageDownloadedStatus = true

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: { 'service-key': inboundServiceKey }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty').to.be.a.uuid();
      expect(response.body.fax_id).to.equal(receivedFaxId);
      expect(response.body.file_name).to.equal(`${receivedFaxId}.PDF`);
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).not.to.equal(false);


      // WHEN
      const getFaxMetadataResponse = await faxServicesAPI.getFaxMetadata({
        faxId: receivedFaxId,
        headers:{ 'service-key': FAX_USER.inbound_servicekey }
      });

      // THEN
      expect(getFaxMetadataResponse.body, 'GET /faxes/{fax_id}/metadata response body').to.include({ image_downloaded: imageDownloadedStatus });

      const faxReceived = await faxServicesAPI.getReceivedFaxes().then(res => res.body.faxes.filter(faxInbound => faxInbound.fax_id === receivedFaxId));
      expect(faxReceived[0]).to.include({ image_downloaded: imageDownloadedStatus });
    });

    it('C60875 > should retrieve received fax image with inbound service key (is case insensitive) ', async function() {
      this.test.testRailIds = ['60875'];

      const imageDownloadedStatus = 'faLSe'

      // WHEN
      const response = await faxServicesAPI.getFaxImage({
        faxId: receivedFaxId,
        headers: { 'service-key': inboundServiceKey },
        parameters: {
          image_downloaded: imageDownloadedStatus
        }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty').to.be.a.uuid();
      expect(response.body.fax_id).to.equal(receivedFaxId);
      expect(response.body.file_name).to.equal(`${receivedFaxId}.PDF`);
      expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).not.to.equal(false);


      // WHEN
      const getFaxMetadataResponse = await faxServicesAPI.getFaxMetadata({
        faxId: receivedFaxId,
        headers:{ 'service-key': FAX_USER.inbound_servicekey }
      });

      // THEN
      expect(getFaxMetadataResponse.body.image_downloaded.toString(), 'GET /faxes/{fax_id}/metadata response body').to.equal(imageDownloadedStatus.toLowerCase());

      const faxReceived = await faxServicesAPI.getReceivedFaxes().then(res => res.body.faxes.filter(faxInbound => faxInbound.fax_id === receivedFaxId));
      expect(faxReceived[0].image_downloaded.toString()).to.equal(imageDownloadedStatus.toLowerCase());
    });
  })

  it('C60963 > should retrieve fax image with multiple files of same type in PDF and TIFF formats ', async function() {
    this.test.testRailIds = ['60963'];

    // GIVEN
    const testStartTime = moment().tz('GMT').format(FORMAT);
    const customTSID = `customTSID${faker.random.number({ min: 0, max: 100 })}`
    const files = [
      {
        name: 'file',
        path: path.resolve('helpers/test_files/different_file_types/sample.doc')
      },
      {
        name: 'file',
        path: path.resolve('helpers/test_files/different_file_types/sample1.doc')
      }
    ];

    // WHEN
    const response = await faxServicesAPI.sendFaxMultipart({
      files,
      payloadOptions: { customTSID }
    })

    // THEN
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers).to.contain.keys('x-correlation-id');
    expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

    await waitUntil(async () => {
      const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: response.body[0].fax_id })
      expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
    }, 240000, 60000);

    const responseReceivedFaxes = await faxServicesAPI.getReceivedFaxes({
        parameters: { min_completed_timestamp: testStartTime }
      });

    const receivedFax = responseReceivedFaxes.body.faxes.find(fax => fax.originating_fax_tsid === customTSID);
    const receivedFaxId = receivedFax.fax_id
    expect(receivedFax.pages).to.equal(4);

    const responseImage = await faxServicesAPI.getFaxImage({
      faxId: receivedFaxId,
      headers: { 'service-key': inboundServiceKey }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseImage) });
    this.test.response = responseImage;
    expect(responseImage.status, 'Response status code is incorrect').to.equal(200);
    expect(responseImage.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(responseImage.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(responseImage.body.fax_id).to.equal(receivedFaxId);

    expect(responseImage.body.file_name).to.equal(`${receivedFaxId}.PDF`);
    expect(isBase64(responseImage.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);

    const responseImageTIFF = await faxServicesAPI.getFaxImage({
      faxId: receivedFaxId,
      parameters: {
        desired_format: 'tiff'
      },
      headers: { 'service-key': inboundServiceKey }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseImageTIFF) });
    this.test.response = responseImageTIFF;
    expect(responseImageTIFF.status, 'Response status code is incorrect').to.equal(200);
    expect(responseImageTIFF.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(responseImageTIFF.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(responseImageTIFF.body.fax_id).to.equal(receivedFaxId);

    expect(responseImageTIFF.body.file_name).to.equal(`${receivedFaxId}.TIFF`);
    expect(isBase64(responseImage.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);
  });

  it('C60964 > should retrieve fax image with multiple files of different type in PDF and TIFF format ', async function() {
    this.test.testRailIds = ['60964'];

    // GIVEN
    const testStartTime = moment().tz('GMT').format(FORMAT);
    const customTSID = `customTSID${faker.random.number({ min: 0, max: 100 })}`
    const files = [
      {
        name: 'file',
        path: path.resolve('helpers/test_files/different_file_types/sample1.doc')
      },
      {
        name: 'file',
        path: path.resolve('helpers/test_files/sample.pdf')
      }
    ]

    // WHEN
    const response = await faxServicesAPI.sendFaxMultipart({
      files,
      payloadOptions: { customTSID }
    })

    // THEN
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers).to.contain.keys('x-correlation-id');
    expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

    await waitUntil(async () => {
      const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: response.body[0].fax_id })
      expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
    }, 240000, 60000);

    const responseReceivedFaxes = await faxServicesAPI.getReceivedFaxes({
      parameters: { min_completed_timestamp: testStartTime }
    });

    const receivedFax = responseReceivedFaxes.body.faxes.find(fax => fax.originating_fax_tsid === customTSID);
    const receivedFaxId = receivedFax.fax_id
    expect(receivedFax.pages).to.equal(4);

    const responseImage = await faxServicesAPI.getFaxImage({
      faxId: receivedFaxId,
      headers: { 'service-key': inboundServiceKey }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseImage) });
    this.test.response = responseImage;
    expect(responseImage.status, 'Response status code is incorrect').to.equal(200);
    expect(responseImage.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(responseImage.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(responseImage.body.fax_id).to.equal(receivedFaxId);

    expect(responseImage.body.file_name).to.equal(`${receivedFaxId}.PDF`);
    expect(isBase64(responseImage.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);

    const responseImageTIFF = await faxServicesAPI.getFaxImage({
      faxId: receivedFaxId,
      parameters: {
        desired_format: 'tiff'
      },
      headers: { 'service-key': inboundServiceKey }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseImageTIFF) });
    this.test.response = responseImageTIFF;
    expect(responseImageTIFF.status, 'Response status code is incorrect').to.equal(200);
    expect(responseImageTIFF.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(responseImageTIFF.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(responseImageTIFF.body.fax_id).to.equal(receivedFaxId);

    expect(responseImageTIFF.body.file_name).to.equal(`${receivedFaxId}.TIFF`);
    expect(isBase64(responseImage.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);
  });

  context('Do not need valid fax id ', () => {
      it('C44247 > should receive 403 "Forbidden" error response using invalid API token', async function () {
        this.test.testRailIds = ['44247'];

        // GIVEN
        const expectedError = [{
          error_code: 'Forbidden'
        }];

        // WHEN
        const { status, message, response } = await faxServicesAPI.getFaxImage({
          faxId: '11111111-2222-3333-4444-555555555555',
          headers: { Authorization: 'Bearer invalidToken', 'service-key': outboundServiceKey },
          authorized: false,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: response });
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(403);
        expect(message, 'Response message is incorrect').to.equal('Forbidden');
        expect(response.headers).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      it('C44248 >should receive 403 "Forbidden" error response using empty API token', async function () {
        this.test.testRailIds = ['44248'];

        // GIVEN
        const expectedError = [{
          error_code: 'Forbidden'
        }];

        // WHEN
        const { status, message, response } = await faxServicesAPI.getFaxImage({
          faxId: '11111111-2222-3333-4444-555555555555',
          headers: { Authorization: '', 'service-key': outboundServiceKey },
          authorized: false,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: response });
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(403);
        expect(message, 'Response message is incorrect').to.equal('Forbidden');
        expect(response.headers).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      context('should receive error response ', async () => {
        it('C44249 > using empty service key', async function () {
          this.test.testRailIds = ['44249'];
          // GIVEN
          const expectedError = [{
            error_code: 'BAD_REQUEST',
            developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
            user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
          }];

          // WHEN
          const { status, response } = await faxServicesAPI.getFaxImage({
            faxId: '11111111-2222-3333-4444-555555555555',
            headers: { 'service-key': '' },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(status, 'Response status code is incorrect').to.equal(400);
          expect(response.headers).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id']).to.be.a.uuid();
          expect(response.body).to.be.jsonSchema(errorsSchema);
          expect(response.body.errors).to.deep.equal(expectedError);
        });

        it('C44250 > using invalid service key', async function () {
          this.test.testRailIds = ['44250'];

          // GIVEN
          const serviceKey = 'invalid';
          const expectedError = [{
            error_code: 'FORBIDDEN',
            developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
            user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
          }];

          // WHEN
          const { status, message, response } = await faxServicesAPI.getFaxImage({
            faxId: '11111111-2222-3333-4444-555555555555',
            headers: { 'service-key': serviceKey },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(status, 'Response status code is incorrect').to.equal(403);
          expect(message, 'Response message is incorrect').to.equal('Forbidden');
          expect(response.headers).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id']).to.be.a.uuid();
          expect(response.body).to.be.jsonSchema(errorsSchema);
          expect(response.body.errors).to.deep.equal(expectedError);
        });

        it('C60774 > using empty subscription-id', async function () {
          this.test.testRailIds = ['60774'];

          // GIVEN
          const expectedError = [{
            error_code: 'BAD_REQUEST',
            developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
            user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
          }];

          // WHEN
          const { status, response } = await faxServicesAPI.getFaxImage({
            faxId: '11111111-2222-3333-4444-555555555555',
            headers: { 'subscription-id': '' },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(status, 'Response status code is incorrect').to.equal(400);
          expect(response.headers).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id']).to.be.a.uuid();
          expect(response.body).to.be.jsonSchema(errorsSchema);
          expect(response.body.errors).to.deep.equal(expectedError);
        });

        it('C53330 > using invalid subscription-id', async function () {
          this.test.testRailIds = ['53330'];

          // GIVEN
          const invalidSubscriptionID = 'invalid';
          const expectedError = [{
            error_code: 'FORBIDDEN',
            developer_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
            user_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
          }];

          // WHEN
          const { status, response } = await faxServicesAPI.getFaxImage({
            faxId: '11111111-2222-3333-4444-555555555555',
            headers: { 'subscription-id': invalidSubscriptionID },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(status, 'Response status code is incorrect').to.equal(403);
          expect(response.headers).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id']).to.be.a.uuid();
          expect(response.body).to.be.jsonSchema(errorsSchema);
          expect(response.body.errors).to.deep.equal(expectedError);
        });
      });

      context('should return 404 "Not Found" error ', async () => {
        it('C44246 > if not existent fax_id is supplied', async function () {
          this.test.testRailIds = ['44246'];

          // GIVEN
          const faxId = '11111111-2222-3333-4444-417109ea126a';
          const expectedError = {
            developer_message: `Resource not found for fax_id=${faxId}.`,
            element_name: 'fax_id',
            error_code: 'not_found',
            user_message: `Resource not found for fax_id=${faxId}.`
          };

          // WHEN
          const response = await faxServicesAPI.getFaxImage({
            faxId,
            headers: { 'service-key': inboundServiceKey },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response).to.be.an('error');
          expect(response.status, 'Response status code is incorrect').to.equal(404);
          expect(response.response.headers).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
          expect(response.response.body.errors[0]).to.include(expectedError);
        });

        it('C44245 > if not valid fax_id is supplied', async function () {
          this.test.testRailIds = ['44245'];

          // GIVEN
          const faxId = '123456789';

          const expectedError = {
            developer_message: `fax_id value [${faxId}] is invalid`,
            element_name: 'fax_id',
            error_code: 'INVALID_VALUE',
            user_message: `fax_id value [${faxId}] is invalid`
          };

          // WHEN
          const response = await faxServicesAPI.getFaxImage({
            faxId,
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response).to.be.an('error');
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
          expect(response.response.body.errors[0]).to.include(expectedError);
        });
      })
    });

  context('Different file types  ', () => {
      [
        {
          testCase: 'C53255 > doc file type',
          testRailIds: ['53255'],
          testFilePath: 'helpers/test_files/different_file_types/sample1.doc'
        },
        {
          testCase: 'C53256 > docx file type',
          testRailIds: ['53256'],
          testFilePath: 'helpers/test_files/different_file_types/sample.docx'
        },
        {
          testCase: 'C53257 > xls file type',
          testRailIds: ['53257'],
          testFilePath: 'helpers/test_files/different_file_types/sample.xls'
        },
        {
          testCase: 'C53258 > xlsx file type',
          testRailIds: ['53258'],
          testFilePath: 'helpers/test_files/different_file_types/sample.xlsx'
        },
        {
          testCase: 'C53259 > tiff file type',
          testRailIds: ['53259'],
          testFilePath: 'helpers/test_files/different_file_types/sample.tiff'
        },
        {
          testCase: 'C53260 > ppt file type',
          testRailIds: ['53260'],
          testFilePath: 'helpers/test_files/different_file_types/sample.ppt'
        },
        {
          testCase: 'C53261 > pptx file type',
          testRailIds: ['53261'],
          testFilePath: 'helpers/test_files/different_file_types/sample.pptx'
        },
        {
          testCase: 'C53262 > xls file type with multi sheets',
          testRailIds: ['53262'],
          testFilePath: 'helpers/test_files/different_file_types/sampleMulti.xls'
        },
        {
          testCase: 'C53263 > xlsx file type with multi sheets',
          testRailIds: ['53263'],
          testFilePath: 'helpers/test_files/different_file_types/sampleMulti.xlsx'
        },
        {
          testCase: 'C68939 > png file type',
          testRailIds: ['68939'],
          testFilePath: 'helpers/test_files/different_file_types/sample.png'
        },
        {
          testCase: 'C68940 > jpg file type',
          testRailIds: ['68940'],
          testFilePath: 'helpers/test_files/different_file_types/sample.jpg'
        },
        {
          testCase: 'C68941 > gif file type',
          testRailIds: ['68941'],
          testFilePath: 'helpers/test_files/different_file_types/sample.gif'
        },
        {
          testCase: 'C68942 > rtf file type',
          testRailIds: ['68942'],
          testFilePath: 'helpers/test_files/different_file_types/sample.rtf'
        },
        {
          testCase: 'C68857 > vsd file type',
          testRailIds: ['68857'],
          testFilePath: 'helpers/test_files/different_file_types/sample.vsd'
        },
        {
          testCase: 'C69347 > vsdx file type',
          testRailIds: ['69347'],
          testFilePath: 'helpers/test_files/different_file_types/sample.vsdx'
        },
        {
          testCase: 'C81108 > txt file type',
          testRailIds: ['81108'],
          testFilePath: 'helpers/test_files/different_file_types/sample.txt'
        }
      ].forEach(({ testCase, testFilePath, testRailIds }) => {
        it(`${testCase}`, async function() {
          this.test.testRailIds = testRailIds;

          // GIVEN
          const testStartTime = moment().tz('GMT').format(FORMAT);
          const customTSID = `customTSID${faker.random.number({ min: 0, max: 100 })}`
          const files = [{
            name: 'file',
            path: path.resolve(testFilePath)
          }]


          // WHEN
          const response = await faxServicesAPI.sendFaxMultipart({
            files,
            payloadOptions: { customTSID }
          })

          // THEN
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers).to.contain.keys('x-correlation-id');
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

          await waitUntil(async () => {
            const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: response.body[0].fax_id })
            expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
          }, 420000, 15000);

          const responseReceivedFaxes = await faxServicesAPI.getReceivedFaxes({
            parameters: { min_completed_timestamp: testStartTime }
          });

          const receivedFaxId = responseReceivedFaxes.body.faxes.find(fax => fax.originating_fax_tsid === customTSID).fax_id;

          const responseImage = await faxServicesAPI.getFaxImage({
            faxId: receivedFaxId,
            headers: { 'service-key': inboundServiceKey }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseImage) });
          this.test.response = responseImage;
          expect(responseImage.status, 'Response status code is incorrect').to.equal(200);
          expect(responseImage.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
          expect(responseImage.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(responseImage.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
          expect(responseImage.body.fax_id).to.equal(receivedFaxId);

          expect(responseImage.body.file_name).to.equal(`${receivedFaxId}.PDF`);
          expect(isBase64(responseImage.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);
        });
      });
    });
});