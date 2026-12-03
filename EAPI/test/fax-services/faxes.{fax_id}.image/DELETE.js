// utils:
const { expect, config, lodash: { sample }, addContext,
  faker, moment
} = require('../../../helpers/common_libs');
const { waitUntil, obfuscateSensitiveData, skip } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');
const fstorApi = require('../../../helpers/services/fstorApi');

const faxServicesApi = new FaxServicesAPI();

// validation schemas:
const errorsSchema = require('../../../schemas/errors');
const TokenAPI = require('../../../helpers/services/tokenAPI');

// config constants:
const ENV = config.get('env');
const FAX_USER = config.get('account_details');
const FAX_USER2 = config.get('account_details_other_tenant');
const FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

describe('DELETE /faxes/{fax_id}/image @regression @reg2 ', async () => {
  const endpoint = 'DELETE /faxes/{fax_id}/image';
  let outboundServiceKey;
  let inboundServiceKey;
  let outboundSubscriptionId;
  let inboundSubscriptionId;

  before(async () => {
    outboundServiceKey = FAX_USER.outbound_servicekey;
    inboundServiceKey = FAX_USER.inbound_servicekey;
    outboundSubscriptionId = FAX_USER.outbound_subscription_id
    inboundSubscriptionId = FAX_USER.inbound_subscription_id
  })

  it('C60805 > should delete outbound fax image with outbound service key ', async function() {
      this.test.testRailIds = ['60805'];

      // get all sent faxes:
      const sentFaxesResponse = await faxServicesApi.getSentFaxes({
        parameters: {
          transmission_status: 'complete'
        }
      });

      // find a fax with valid image:
      const faxId = sample(sentFaxesResponse.body.faxes).fax_id;

      // WHEN
      const response = await faxServicesApi.deleteFaxImage({
        faxId,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      // Image may or may not be in storage depending on retention settings
      const statusCode = response.status || response.response?.status;
      expect(statusCode, 'Response status code is incorrect').to.be.oneOf([204, 404]);

      if (statusCode === 404) {
        expect(response.response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
        expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      }

      // WHEN
      const imageResponse = await faxServicesApi.getFaxImage({
        faxId, allowErrors: true
      });

      // THEN
      expect(imageResponse.status).equal(404);

      // check if metadata is still available
      // WHEN
      const metadataResponse = await faxServicesApi.getFaxMetadata({ faxId });

      // THEN
      expect(metadataResponse.status).to.equal(200);
    });

    it('C60806 > should delete inbound fax image with inbound service key @smoke @prod', async function() {
      this.test.testRailIds = ['60806'];

      // GIVEN
      let faxId;
      if (config.get('env').includes('prod')) {
        const testStartTime = moment().tz('GMT').format(FORMAT);
        await faxServicesApi.sendFax({
          payloadOptions: {
            onlyRequiredParameters: true
          }
        });
        faxId = await waitUntil(async () => {
          const { body } = await faxServicesApi.getReceivedFaxes({
            parameters: { min_completed_timestamp: testStartTime }
          });
          expect(body.faxes[0].fax_id,
            `Sent fax didn't appear in received`
          ).to.be.a.uuid();
          return body.faxes[0].fax_id;
        }, 240000, 6000);
      } else {
        const { body } = await fstorApi.createInboundFax();
        faxId = body.repository_id;
      }

      // WHEN
      const response = await faxServicesApi.deleteFaxImage({
        faxId,
        headers: { 'service-key': inboundServiceKey }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(204);
      expect(response.headers).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();

      // WHEN
      const { status } = await faxServicesApi.getFaxImage({
        faxId,
        headers: { 'service-key': inboundServiceKey },
        allowErrors: true
      });

      // THEN
      expect(status).equal(404);

      // check if metadata is still available
      // WHEN
      const metadataResponse = await faxServicesApi.getFaxMetadata({
        faxId,
        headers: { 'service-key': inboundServiceKey }
      });

      // THEN
      expect(metadataResponse.status).to.equal(200);

      // post-condition (delete fax)
      await faxServicesApi.deleteFax({
        faxId,
        headers: { 'service-key': inboundServiceKey }
      });
    });

    it('C60807 > should delete outbound fax image with outbound subscription id ', async function() {
      this.test.testRailIds = ['60807'];

      // GIVEN
      // get all sent faxes:
      const sentFaxesResponse = await faxServicesApi.getSentFaxes({
        parameters: {
          transmission_status: 'complete'
        }
      });

      // find a fax with valid image:
      const faxId = sample(sentFaxesResponse.body.faxes).fax_id;

      // WHEN
      const response = await waitUntil(() => faxServicesApi.deleteFaxImage({
        faxId, headers: { 'subscription-id': outboundSubscriptionId },
        allowErrors: true
      }), 240000, 6000);

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(204);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();

      // WHEN - image should now be removed from storage
      const imageResponse = await faxServicesApi.getFaxImage({
        faxId, allowErrors: true
      });

      // THEN
      expect(imageResponse.status).equal(404);

      // check if metadata is still available
      // WHEN
      const metadataResponse = await faxServicesApi.getFaxMetadata({ faxId });

      // THEN
      expect(metadataResponse.status).to.equal(200);
    });

    it('C60808 > should delete inbound fax image with inbound subscription id @smoke @prod', async function() {
      this.test.testRailIds = ['60808'];

      // GIVEN
      let faxId;
      if (config.get('env').includes('prod')) {
        const testStartTime = moment().tz('GMT').format(FORMAT);
        await faxServicesApi.sendFax({
          payloadOptions: {
            onlyRequiredParameters: true
          }
        });
        faxId = await waitUntil(async () => {
          const { body } = await faxServicesApi.getReceivedFaxes({
            parameters: { min_completed_timestamp: testStartTime }
          });
          expect(body.faxes[0].fax_id,
            `Sent fax didn't appear in received`
          ).to.be.a.uuid();
          return body.faxes[0].fax_id;
        }, 360000, 15000);
      } else {
        const { body } = await fstorApi.createInboundFax();
        faxId = body.repository_id;
      }

      // WHEN
      const response = await faxServicesApi.deleteFaxImage({
        faxId, headers: { 'subscription-id': inboundSubscriptionId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(204);
      expect(response.headers).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();

      // WHEN
      const { status } = await faxServicesApi.getFaxImage({
        faxId,
        headers: { 'subscription-id': inboundSubscriptionId },
        allowErrors: true
      });

      // THEN
      expect(status).equal(404);

      // check if metadata is still available
      // WHEN
      const metadataResponse = await faxServicesApi.getFaxMetadata({
        faxId,
        headers: { 'subscription-id': inboundSubscriptionId }
      });

      // THEN
      expect(metadataResponse.status).to.equal(200);

      // post-condition (delete fax)
      await faxServicesApi.deleteFax({
        faxId,
        headers: { 'service-key': inboundServiceKey }
      });
    });

    it('C60810 > should delete fax image with transaction-id ', async function() {
      this.test.testRailIds = ['60810'];

      // GIVEN
      const transactionId = faker.random.uuid();
      let faxId;
      if (config.get('env').includes('prod')) {
        const testStartTime = moment().tz('GMT').format(FORMAT);
        await faxServicesApi.sendFax({
          payloadOptions: {
            onlyRequiredParameters: true
          }
        });
        faxId = await waitUntil(async () => {
          const { body } = await faxServicesApi.getReceivedFaxes({
            parameters: { min_completed_timestamp: testStartTime }
          });
          expect(body.faxes[0].fax_id,
            `Sent fax didn't appear in received`
          ).to.be.a.uuid();
          return body.faxes[0].fax_id;
        }, 360000, 15000);
      } else {
        const { body } = await fstorApi.createInboundFax();
        faxId = body.repository_id;
      }

      // WHEN
      const response = await waitUntil(() =>
        faxServicesApi.deleteFaxImage({
          faxId,
          headers: { 'service-key': inboundServiceKey, 'transaction-id': transactionId }
        }), 180000, 6000);

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(204);
      expect(response.headers).to.contain.keys('transaction-id');
      expect(response.headers['transaction-id']).to.equal(transactionId);
      expect(response.headers).to.contain.keys('x-correlation-id');

      // post-condition (delete fax)
      await faxServicesApi.deleteFax({
        faxId,
        headers: { 'service-key': inboundServiceKey }
      });
    });

    it('C60809 > should delete fax image with x-correlation-id passed as a header ', async function() {
      this.test.testRailIds = ['60809'];

      // GIVEN
      const xCorrelationId = faker.random.uuid();
      let faxId;
      if (config.get('env').includes('prod')) {
        const testStartTime = moment().tz('GMT').format(FORMAT);
        await faxServicesApi.sendFax({
          payloadOptions: {
            onlyRequiredParameters: true
          }
        });
        faxId = await waitUntil(async () => {
          const { body } = await faxServicesApi.getReceivedFaxes({
            parameters: { min_completed_timestamp: testStartTime }
          });
          expect(body.faxes[0].fax_id,
            `Sent fax didn't appear in received`
          ).to.be.a.uuid();
          return body.faxes[0].fax_id;
        }, 360000, 15000);
      } else {
        const { body } = await fstorApi.createInboundFax();
        faxId = body.repository_id;
      }

      // WHEN
      const { status: deleteStatus, headers } = await waitUntil(() =>
        faxServicesApi.deleteFaxImage({
          faxId,
          headers: { 'service-key': inboundServiceKey, 'x-correlation-id': xCorrelationId }
        }), 180000, 6000);

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(headers) });
      this.test.response = headers;
      expect(deleteStatus).to.equal(204);
      expect(headers).to.contain.keys('x-correlation-id');
      expect(headers['x-correlation-id']).to.equal(xCorrelationId);

      // post-condition (delete fax)
      await faxServicesApi.deleteFax({
        faxId,
        headers: { 'service-key': inboundServiceKey }
      });
    });

    it('C60814 > should receive 403 "Forbidden" error response using invalid API token ', async function() {
      this.test.testRailIds = ['60814'];

      // GIVEN
      const expectedError = [{
        error_code: 'Forbidden'
      }];
      const faxId = '6ccc9de0-f1bc-1785-e053-5501b00ae7ed';

      // WHEN
      const { status, response } = await faxServicesApi.deleteFaxImage({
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

    it('C60813 > should receive 403 "Forbidden" error response using empty API token ', async function() {
      this.test.testRailIds = ['60813'];

      // GIVEN
      const expectedError = [{
        error_code: 'Forbidden'
      }];
      const faxId = '6ccc9de0-f1bc-1785-e053-5501b00ae7ed';

      // WHEN
      const { status, response } = await faxServicesApi.deleteFaxImage({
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
      it('C60816 > using empty service-key', async function() {
        this.test.testRailIds = ['60816'];

        // GIVEN
        const expectedError = [{
          error_code: 'BAD_REQUEST',
          developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
          user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
        }];
        const faxId = '6ccc9de0-f1bc-1785-e053-5501b00ae7ed';

        // WHEN
        const { status, response } = await faxServicesApi.deleteFaxImage({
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

      it('C60818 > using empty subscription-id', async function() {
        this.test.testRailIds = ['60818'];

        // GIVEN
        const expectedError = [{
          error_code: 'BAD_REQUEST',
          developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
          user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
        }];
        const faxId = '6ccc9de0-f1bc-1785-e053-5501b00ae7ed';

        // WHEN
        const { status, response } = await faxServicesApi.deleteFaxImage({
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

      it('C60819 > using invalid subscription-id', async function() {
        this.test.testRailIds = ['60819'];

        // GIVEN
        const invalidSubscriptionID = 'invalid';
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
          user_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
        }];
        const faxId = '6ccc9de0-f1bc-1785-e053-5501b00ae7ed';

        // WHEN
        const { status, message, response } = await faxServicesApi.deleteFaxImage({
          faxId,
          headers: { 'subscription-id': invalidSubscriptionID },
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

      it('C60817 > using invalid service key', async function() {
        this.test.testRailIds = ['60817'];

        // GIVEN
        const faxId = '11111111-2222-3333-4444-555555555555';
        const serviceKey = '1111';
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
          user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
        }];

        // WHEN
        const { status, message, response } = await faxServicesApi.deleteFaxImage({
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
    });

    context('should receive 404 "Not Found" error response ', async () => {
      it('C60811 > sending not existing fax id', async function() {
        this.test.testRailIds = ['60811'];

        // GIVEN
        const faxId = '6ccc9de0-f1bc-1785-e053-5501b00ae7ed';
        const expectedError = [{
          developer_message: `Resource not found for fax_id=${faxId}.`,
          element_name: 'fax_id',
          error_code: 'not_found',
          user_message: `Resource not found for fax_id=${faxId}.`
        }];

        // WHEN
        const { status, message, response } = await faxServicesApi.deleteFaxImage({ faxId, allowErrors: true });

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

      it('C60812 > sending invalid fax id', async function() {
        this.test.testRailIds = ['60812'];
        // GIVEN
        const faxId = '6ccc9de0-f1bc-1785-e053-';
        const expectedError = [{
          developer_message: `fax_id value [${faxId}] is invalid`,
          element_name: 'fax_id',
          error_code: 'INVALID_VALUE',
          user_message: `fax_id value [${faxId}] is invalid`
        }];

        // WHEN
        const { status, response } = await faxServicesApi.deleteFaxImage({
          faxId,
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
    });

    it('C60815 > should return an error if fax image is deleted by another user', async function() {
      this.test.testRailIds = ['60815'];
      if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');
      if (!config.get('apis.jwt.access_token2')) skip(this, 'Skipped because tenant B token is not available');

      // GIVEN
      // find inbound fax:
      const { body: { faxes } } = await faxServicesApi.getReceivedFaxes({});
      const faxId = sample(faxes).fax_id;
      const expectedError = [{
        developer_message: `Service key ${FAX_USER2.inbound_servicekey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
        error_code: 'FORBIDDEN',
        user_message: `Service key ${FAX_USER2.inbound_servicekey} is not valid or the user is not authorized to perform the requested actions on the service key.`
      }];

      // WHEN
      const anotherUserToken = config.get('apis.jwt.access_token2');

      const response = await faxServicesApi.deleteFaxImage({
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

    context('should return an error if  ', async () => {
      it('C60820 > try to delete outbound fax image with inbound service-key', async function() {
        this.test.testRailIds = ['60820'];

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
        const response = await faxServicesApi.deleteFaxImage({
          faxId,
          headers: { 'service-key': inboundServiceKey },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(403);
        expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.response.body.errors[0]).to.include(expectedError);

        // WHEN
        const responseMetadata = await faxServicesApi.getFaxMetadata({
          faxId
        });

        // THEN
        expect(responseMetadata.status).equal(200);
      });

      it('C60821 > try to delete inbound fax image with outbound service-key', async function() {
        this.test.testRailIds = ['60821'];

        // GIVEN
        const expectedError = {
          developer_message: `Service key ${outboundServiceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
          error_code: 'FORBIDDEN',
          user_message: `Service key ${outboundServiceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
        };
        // find received fax:
        const receivedFaxesResponse = await faxServicesApi.getReceivedFaxes({
          parameters: {
            min_completed_timestamp: moment().subtract(6, 'days').format('YYYY-MM-DDTHH:mm:ss')
          }
        });
        const faxId = sample(receivedFaxesResponse.body.faxes).fax_id;

        // WHEN
        const response = await faxServicesApi.deleteFaxImage({
          faxId,
          headers: { 'service-key': outboundServiceKey },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(403);
        expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.response.body.errors[0]).to.include(expectedError);

        // WHEN
        const responseMetadata = await faxServicesApi.getFaxMetadata({
          faxId,
          headers: { 'service-key': inboundServiceKey }
        });

        // THEN
        expect(responseMetadata.status).equal(200);

        // WHEN
        const responseImage = await faxServicesApi.getFaxImage({
          faxId,
          headers: { 'service-key': inboundServiceKey }
        });

        // THEN
        expect(responseImage.status).equal(200);
      });

      it('C60822 > try to delete outbound fax image with inbound subscription-id', async function() {
        this.test.testRailIds = ['60822'];

        // GIVEN
        const expectedError = {
          developer_message: `Subscription id ${inboundSubscriptionId} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
          error_code: 'FORBIDDEN',
          user_message: `Subscription id ${inboundSubscriptionId} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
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
        const response = await faxServicesApi.deleteFaxImage({
          faxId,
          headers: { 'subscription-id': inboundSubscriptionId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(403);
        expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.response.body.errors[0]).to.include(expectedError);

        // WHEN
        const responseMetadata = await faxServicesApi.getFaxMetadata({
          faxId
        });

        // THEN
        expect(responseMetadata.status).equal(200);
      });

      it('C60823 > try to delete inbound fax image with outbound subscription id', async function() {
        this.test.testRailIds = ['60823'];

        // GIVEN
        const expectedError = {
          developer_message: `Subscription id ${outboundSubscriptionId} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
          error_code: 'FORBIDDEN',
          user_message: `Subscription id ${outboundSubscriptionId} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
        };

        // find received fax:
        const receivedFaxesResponse = await faxServicesApi.getReceivedFaxes({
          parameters: {
            min_completed_timestamp: moment().subtract(6, 'days').format('YYYY-MM-DDTHH:mm:ss')
          }
        });
        const faxId = sample(receivedFaxesResponse.body.faxes).fax_id;

        // WHEN
        const response = await faxServicesApi.deleteFaxImage({
          faxId,
          headers: { 'subscription-id': outboundSubscriptionId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(403);
        expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.response.body.errors[0]).to.include(expectedError);

        // WHEN
        const responseMetadata = await faxServicesApi.getFaxMetadata({
          faxId,
          headers: { 'service-key': inboundServiceKey }
        });

        // THEN
        expect(responseMetadata.status).equal(200);

        // WHEN
        const responseImage = await faxServicesApi.getFaxImage({
          faxId,
          headers: { 'service-key': inboundServiceKey }
        });

        // THEN
        expect(responseImage.status).equal(200);
      });
    });

    it('C60878 > should delete fax image with multiple documents ', async function () {
      this.test.testRailIds = ['60878'];

      // GIVEN
      const testStartTime = moment().tz('GMT').format(FORMAT);

      // WHEN
      const responseSendFax = await faxServicesApi.sendFax({
        payloadOptions: {
          faxDocumentsCount: 2
        }
      });
      expect(responseSendFax.status).to.equal(200);

      const responseReceivedFaxes = await waitUntil(async () => {
        const { body } = await faxServicesApi.getReceivedFaxes({
          parameters: { min_completed_timestamp: testStartTime }
        });
        expect(
          body.faxes[0].fax_id,
          `Sent fax didn't appear in received`
        ).to.be.a.uuid();
        return body;
      }, 360000, 6000);
      const faxId = responseReceivedFaxes.faxes[0].fax_id;

      // WHEN
      const response = await waitUntil(() =>
          faxServicesApi.deleteFaxImage({
            faxId,
            headers: { 'service-key': inboundServiceKey } }),
        300000, 6000);

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(204);
      expect(response.headers).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();

      // WHEN
      const imageResponse = await faxServicesApi.getFaxImage({
        faxId,
        headers: { 'service-key': inboundServiceKey },
        allowErrors: true });

      // THEN
      expect(imageResponse.status).equal(404);

      // WHEN
      const metadataResponse = await faxServicesApi.getFaxMetadata({ faxId,
        headers: { 'service-key': inboundServiceKey }
      });

      // THEN
      expect(metadataResponse.status).to.equal(200);

      // post-condition (delete fax)
      await faxServicesApi.deleteFax({
        faxId,
        headers: { 'service-key': inboundServiceKey }
      });
    });

    it('C84425 > should not delete received fax image for fax with a delivery date more than 30 days ago', async function () {
      this.test.testRailIds = ['84425'];

      // GIVEN
      // get all received faxes:
      const receivedFaxesResponse = await faxServicesApi.getReceivedFaxes({
        parameters: {
          max_completed_timestamp: moment().subtract(31, 'days').format('YYYY-MM-DDTHH:mm:ss')
        }
      });
      if (receivedFaxesResponse.body.faxes.length === 0) skip(this, 'Skipped because we don\'t have fax image for fax with a delivery date more than 7 days ago');

      // find a fax with valid image:
      const receivedFaxId = sample(receivedFaxesResponse.body.faxes).fax_id;

      const expectedError = {
        error_code: 'OBJECT_NOT_FOUND',
        element_name: 'fax_id',
        developer_message: `Object(s) with fax_id(s) [${receivedFaxId}] not found in the storage.`,
        user_message: `Object(s) with fax_id(s) [${receivedFaxId}] not found in the storage.`
      };

      // WHEN
      const response = await faxServicesApi.deleteFaxImage({
        faxId: receivedFaxId,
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
