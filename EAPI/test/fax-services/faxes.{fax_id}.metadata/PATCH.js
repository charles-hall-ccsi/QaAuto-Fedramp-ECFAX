// utils:
const { expect, config, addContext, lodash: { sample }, faker, moment } = require('../../../helpers/common_libs');
const { skip, obfuscateSensitiveData } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');
const TokenAPI = require('../../../helpers/services/tokenAPI');

const faxServicesAPI = new FaxServicesAPI();

// validation schemas:
const errorsSchema = require('../../../schemas/errors');
const { inboundFaxMetadata, outboundFaxMetadata } = require('../../../schemas/faxMetadata');

// config constants:
const FAX_USER = config.get('account_details');
const FAX_USER2 = config.get('account_details_other_tenant');
const ENV = config.get('env');

describe('PATCH /faxes/{fax_id}/metadata @regression @reg2', () => {
  const endpoint = 'PATCH /faxes/{fax_id}/metadata';

  context('Positive Cases for received faxes', () => {
    [true, false].forEach(expectedImageDownloadedValue => {
      it(`C60860 > should update image downloaded flag to be ${expectedImageDownloadedValue} @smoke @prod`, async function () {
        this.test.testRailIds = ['60860'];

        // GIVEN
        const fax = sample(await faxServicesAPI.getReceivedFaxes({
          parameters: {
            image_downloaded: !expectedImageDownloadedValue,
            min_completed_timestamp: moment().subtract(6, 'days').format('YYYY-MM-DDTHH:mm:ss')
          }
        }).then(res => res.body.faxes));
        if (!fax) skip(this,`Couldn't find inbound fax with image_downloaded=${!expectedImageDownloadedValue}`);
        const faxId = fax.fax_id;

        // WHEN
        const patchFaxMetadataResponse = await faxServicesAPI.patchFaxMetadata({
          faxId,
          payload: { image_downloaded: expectedImageDownloadedValue },
          headers:{ 'service-key': FAX_USER.inbound_servicekey }
        });

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(patchFaxMetadataResponse)});
        this.test.response = patchFaxMetadataResponse;
        expect(patchFaxMetadataResponse.status, 'Response status code is incorrect').to.equal(200);
        expect(patchFaxMetadataResponse.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(patchFaxMetadataResponse.body).to.be.jsonSchema(inboundFaxMetadata);
        expect(patchFaxMetadataResponse.body, 'PATCH /faxes/{fax_id}/metadata response body').to.include({ image_downloaded: expectedImageDownloadedValue });

        // WHEN
        const getFaxMetadataResponse = await faxServicesAPI.getFaxMetadata({
          faxId,
          headers:{ 'service-key': FAX_USER.inbound_servicekey }
        });

        // THEN
        expect(getFaxMetadataResponse.body, 'GET /faxes/{fax_id}/metadata response body').to.include({ image_downloaded: expectedImageDownloadedValue });
      });
    });

    it('C60879 > should update only image downloaded flag (other properties values should remain the same)', async function () {
      this.test.testRailIds = ['60879'];

      // GIVEN
      const fax = sample(await faxServicesAPI.getReceivedFaxes({})
        .then(res => res.body.faxes));
      const faxId = fax.fax_id;
      const faxMetadata = await faxServicesAPI.getFaxMetadata({
        faxId,
        headers: { 'service-key': FAX_USER.inbound_servicekey }
      }).then(res => res.body);
      const expectedImageDownloadedValue = !faxMetadata.image_downloaded;
      const payload = {
        pages: 10,
        image_downloaded: expectedImageDownloadedValue,
        fax_status: 'NOT_STORED',
        direction: 'OUTBOUND',
        originating_fax_number: '19892038467',
        originating_fax_tsid: '11111111111',
        destination_fax_csid: '11111111111'
      };

      // WHEN
      const patchFaxMetadataResponse = await faxServicesAPI.patchFaxMetadata({
        faxId,
        payload,
        headers: { 'service-key': FAX_USER.inbound_servicekey }
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(patchFaxMetadataResponse)});
      this.test.response = patchFaxMetadataResponse;
      expect(patchFaxMetadataResponse.status, 'Response status code is incorrect').to.equal(200);
      expect(patchFaxMetadataResponse.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(patchFaxMetadataResponse.body).to.be.jsonSchema(inboundFaxMetadata);
      expect(patchFaxMetadataResponse.body, 'PATCH /faxes/{fax_id}/metadata response body').to.deep.include({
        ...faxMetadata,
        image_downloaded: expectedImageDownloadedValue
      });

      // WHEN
      const getFaxMetadataResponse = await faxServicesAPI.getFaxMetadata({
        faxId,
        headers:{ 'service-key': FAX_USER.inbound_servicekey }
      });

      // THEN
      expect(getFaxMetadataResponse.body, 'GET /faxes/{fax_id}/metadata response body').to.deep.include({
        ...faxMetadata,
        image_downloaded: expectedImageDownloadedValue
      });

      const faxesReceived = await faxServicesAPI.getReceivedFaxes({})
      const faxReceived = faxesReceived.body.faxes.filter(faxInbound => faxInbound.fax_id === faxId);
      expect(faxReceived[0]).to.include({ image_downloaded: expectedImageDownloadedValue });
    });
  });

  context('Positive Cases for sent faxes', () => {
    [true].forEach(expectedImageDownloadedValue => {
      it(`C60859 > should update image downloaded flag to be ${expectedImageDownloadedValue}`, async function () {
        this.test.testRailIds = ['60859'];

        // GIVEN
        const fax = sample(await faxServicesAPI.getSentFaxes({ parameters: { image_downloaded: !expectedImageDownloadedValue } }).then(res => res.body.faxes));
        if (!fax) throw new Error(`Couldn't find inbound fax with image_downloaded=${!expectedImageDownloadedValue}`);
        const faxId = fax.fax_id;

        // WHEN
        const patchFaxMetadataResponse = await faxServicesAPI.patchFaxMetadata({
          faxId,
          payload: { image_downloaded: expectedImageDownloadedValue }
        });

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(patchFaxMetadataResponse)});
        this.test.response = patchFaxMetadataResponse;
        expect(patchFaxMetadataResponse.status, 'Response status code is incorrect').to.equal(200);
        expect(patchFaxMetadataResponse.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(patchFaxMetadataResponse.body).to.be.jsonSchema(outboundFaxMetadata);
        expect(patchFaxMetadataResponse.body, 'PATCH /faxes/{fax_id}/metadata response body').to.include({ image_downloaded: expectedImageDownloadedValue });

        // WHEN
        const getFaxMetadataResponse = await faxServicesAPI.getFaxMetadata({
          faxId
        });

        // THEN
        expect(getFaxMetadataResponse.body, 'GET /faxes/{fax_id}/metadata response body').to.include({ image_downloaded: expectedImageDownloadedValue });
      });
    });

    it('C60879 > should update only image downloaded flag (other properties values should remain the same)', async function () {
      this.test.testRailIds = ['60879'];
      // GIVEN
      const fax = sample(await faxServicesAPI.getSentFaxes({}).then(res => res.body.faxes));
      const faxId = fax.fax_id;
      const faxMetadata = await faxServicesAPI.getFaxMetadata({ faxId }).then(res => res.body);
      const expectedImageDownloadedValue = !faxMetadata.image_downloaded;
      const payload = {
        pages: 10,
        image_downloaded: expectedImageDownloadedValue,
        fax_status: 'NOT_STORED',
        direction: 'INBOUND',
        completed_timestamp: '2018-10-10T12:12:39.715+0000',
        originating_fax_number: '19892038467',
        destination_fax_number: '11111111111',
        routing_data: {
          to_name: 'test name',
          to_company: 'test company'
        },
        transmission_data: {
          transmission_status: 'NEW'
        },
        client_tracking_data: {}
      };

      // WHEN
      const patchFaxMetadataResponse = await faxServicesAPI.patchFaxMetadata({ faxId, payload });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(patchFaxMetadataResponse)});
      this.test.response = patchFaxMetadataResponse;
      expect(patchFaxMetadataResponse.status, 'Response status code is incorrect').to.equal(200);
      expect(patchFaxMetadataResponse.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(patchFaxMetadataResponse.body).to.be.jsonSchema(outboundFaxMetadata);
      expect(patchFaxMetadataResponse.body, 'PATCH /faxes/{fax_id}/metadata response body').to.deep.include({
        ...faxMetadata,
        image_downloaded: expectedImageDownloadedValue
      });

      // WHEN
      const getFaxMetadataResponse = await faxServicesAPI.getFaxMetadata({ faxId });

      // THEN
      expect(getFaxMetadataResponse.body, 'GET /faxes/{fax_id}/metadata response body').to.deep.include({
        ...faxMetadata,
        image_downloaded: expectedImageDownloadedValue
      });

      const faxSent = await faxServicesAPI.getSentFaxes().then(res => res.body.faxes.filter(faxOutbound => faxOutbound.fax_id === faxId));
      expect(faxSent[0]).to.include({ image_downloaded: expectedImageDownloadedValue });
    });
  });

  it('C60861 > should update image downloaded flag with correlation-id', async function () {
    this.test.testRailIds = ['60861'];

    // GIVEN
    const correlationId = faker.random.uuid();
    const fax = sample(await faxServicesAPI.getSentFaxes({ parameters: { image_downloaded: false } }).then(res => res.body.faxes));
    if (!fax) throw new Error(`Couldn't find inbound fax with image_downloaded=false`);
    addContext(this, { title: 'Test fax object before PATCH call:', value: fax });
    const faxId = fax.fax_id;

    // WHEN
    const { body, headers } = await faxServicesAPI.patchFaxMetadata({
      faxId,
      payload: { image_downloaded: true },
      headers: {
        'service-key': FAX_USER.outbound_servicekey,
        'x-correlation-id': correlationId }
    });
    addContext(this, { title: 'Test fax object after PATCH call:', value: body });

    // THEN
    expect(body, 'PATCH /faxes/{fax_id}/metadata response body').to.include({ image_downloaded: true });
    // expect(headers).to.contain.keys('transaction-id');
    expect(headers['x-correlation-id']).to.equal(correlationId);
    expect(body).to.be.jsonSchema(outboundFaxMetadata);

    const faxSent = await faxServicesAPI.getSentFaxes().then(res => res.body.faxes.filter(faxOutbound => faxOutbound.fax_id === faxId));
    expect(faxSent[0]).to.include({ image_downloaded: true });
  });

  context('Negative Cases', () => {
    it('C60863 > should return error if supplied fax_id does not exist', async function () {
      this.test.testRailIds = ['60863'];
      // GIVEN
      const faxId = '11111111-2222-3333-4444-555555555555';
      const expectedError = [{
        error_code: 'not_found',
        element_name: "fax_id",
        developer_message: `Resource not found for fax_id=${faxId}.`,
        user_message: `Resource not found for fax_id=${faxId}.`
      }];

      // WHEN
      const patchFaxMetadataResponse = await faxServicesAPI.patchFaxMetadata({
        faxId,
        payload: { image_downloaded: true },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(patchFaxMetadataResponse) });
      this.test.response = patchFaxMetadataResponse;
      expect(patchFaxMetadataResponse.status).to.equal(404);
      expect(patchFaxMetadataResponse.response.headers).to.contain.keys('x-correlation-id');
      expect(patchFaxMetadataResponse.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(patchFaxMetadataResponse.response.body).to.be.jsonSchema(errorsSchema);
      expect(patchFaxMetadataResponse.response.body.errors).to.deep.equal(expectedError);
    });

    it('C60864 > should return error if supplied fax_id is invalid', async function () {
      this.test.testRailIds = ['60864'];
      // GIVEN
      const faxId = 'invalid';
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: "fax_id",
        developer_message: `fax_id value [${faxId}] is invalid`,
        user_message: `fax_id value [${faxId}] is invalid`
      }];

      // WHEN
      const patchFaxMetadataResponse = await faxServicesAPI.patchFaxMetadata({
        faxId,
        payload: { image_downloaded: true },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(patchFaxMetadataResponse) });
      this.test.response = patchFaxMetadataResponse;
      expect(patchFaxMetadataResponse.status).to.equal(400);
      expect(patchFaxMetadataResponse.response.headers).to.contain.keys('x-correlation-id');
      expect(patchFaxMetadataResponse.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(patchFaxMetadataResponse.response.body).to.be.jsonSchema(errorsSchema);
      expect(patchFaxMetadataResponse.response.body.errors).to.deep.equal(expectedError);
    });

    context('should receive 401 "Unauthenticated" error response', async () => {
      it('C60866 > using invalid API token', async function () {
        this.test.testRailIds = ['60866'];
        // GIVEN
        const expectedError = [{
          error_code: 'Forbidden'
        }];

        // WHEN
        const { status, message, response } = await faxServicesAPI.patchFaxMetadata({
          faxId: '11111111-2222-3333-4444-555555555555',
          headers: { Authorization: 'Bearer invalidToken', 'service-key': FAX_USER.outbound_servicekey },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status).to.equal(403);
        expect(message).to.equal('Forbidden');
        expect(response.headers).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      it('C60865 > using empty API token', async function () {
        this.test.testRailIds = ['60865'];
        // GIVEN
        const expectedError = [{
          error_code: 'Forbidden'
        }];

        // WHEN
        const { status, message, response } = await faxServicesAPI.patchFaxMetadata({
          faxId: '11111111-2222-3333-4444-555555555555',
          headers: { Authorization: '', 'service-key': FAX_USER.outbound_servicekey },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status).to.equal(403);
        expect(message).to.equal('Forbidden');
        expect(response.headers).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.body.errors).to.deep.equal(expectedError);
      });
    });

    context('should receive 403 "Forbidden" error response', async () => {
      it('C60868 > using empty service key', async function () {
        this.test.testRailIds = ['60868'];

        // GIVEN
        const expectedError = [{
          error_code: 'BAD_REQUEST',
          developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
          user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
        }];

        // WHEN
        const { status, message, response } = await faxServicesAPI.patchFaxMetadata({
          faxId: '11111111-2222-3333-4444-555555555555',
          headers: { 'service-key': '' },
          payload: { image_downloaded: true },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status).to.equal(400);
        expect(message).to.equal('Bad Request');
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'x-correlation-id in headers is empty').to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      it('C60870 > using empty subscription id', async function () {
        this.test.testRailIds = ['60870'];

        // GIVEN
        const expectedError = [{
          error_code: 'BAD_REQUEST',
          developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
          user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
        }];

        // WHEN
        const { status, message, response } = await faxServicesAPI.patchFaxMetadata({
          faxId: '11111111-2222-3333-4444-555555555555',
          headers: { 'subscription-id': '' },
          payload: { image_downloaded: true },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status).to.equal(400);
        expect(message).to.equal('Bad Request');
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'x-correlation-id in headers is empty').to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      it('C60869 > using invalid service key', async function () {
        this.test.testRailIds = ['60869'];
        // GIVEN
        const serviceKey = '1111';
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
          user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
        }];

        // WHEN
        const { status, message, response } = await faxServicesAPI.patchFaxMetadata({
          faxId: '11111111-2222-3333-4444-555555555555',
          headers: { 'service-key': serviceKey },
          payload: { image_downloaded: true },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status).to.equal(403);
        expect(message).to.equal('Forbidden');
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'x-correlation-id in headers is empty').to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      it('C60871 > using invalid subscription id', async function () {
        this.test.testRailIds = ['60871'];

        // GIVEN
        const subscriptionID = '1111';
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Subscription id ${subscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
          user_message: `Subscription id ${subscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
        }];

        // WHEN
        const { status, message, response } = await faxServicesAPI.patchFaxMetadata({
          faxId: '11111111-2222-3333-4444-555555555555',
          headers: { 'subscription-id': subscriptionID },
          payload: { image_downloaded: true },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status).to.equal(403);
        expect(message).to.equal('Forbidden');
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'x-correlation-id in headers is empty').to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      it('C60867 > should return an error if another user tried to edit metadata', async function () {
        this.test.testRailIds = ['60867'];
        if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');
        if (!config.get('apis.jwt.access_token2')) skip(this, 'Skipped because tenant B token is not available');

        // GIVEN
        const expectedError = {
          developer_message: 'The user is not authorized to perform the requested actions.',
          error_code: 'UNAUTHORIZED',
          user_message: 'The subscription-id/service-key is invalid or the user is not authorized to perform the requested actions.',
        };

        // WHEN
        const anotherUserToken = config.get('apis.jwt.access_token2');

        const fax = sample(await faxServicesAPI.getSentFaxes({}).then(res => res.body.faxes));
        const faxId = fax.fax_id;

        const response = await faxServicesAPI.patchFaxMetadata({
          faxId,
          payload: { image_downloaded: false },
          headers: { Authorization: `Bearer ${anotherUserToken}`,
            'service-key': FAX_USER2.outbound_servicekey },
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

      it('C60872 > should return an error if metadata for inbound fax is edited passing outbound service key', async function () {
        this.test.testRailIds = ['60872'];
        if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');

        // GIVEN
        const expectedError = {
          developer_message: 'The user is not authorized to perform the requested actions.',
          error_code: 'UNAUTHORIZED',
          user_message: 'The subscription-id/service-key is invalid or the user is not authorized to perform the requested actions.'
        };

        // WHEN
        const fax = sample(await faxServicesAPI.getReceivedFaxes({}).then(res => res.body.faxes));
        const faxId = fax.fax_id;

        const response = await faxServicesAPI.patchFaxMetadata({
          faxId,
          payload: { image_downloaded: false },
          headers: { 'service-key': FAX_USER.outbound_servicekey },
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

      it('C60872 > should return an error if metadata for outbound fax is edited passing inbound subscription id', async function () {
        this.test.testRailIds = ['60872'];
        if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');

        // GIVEN
        const expectedError = {
          developer_message: 'The user is not authorized to perform the requested actions.',
          error_code: 'UNAUTHORIZED',
          user_message: 'The subscription-id/service-key is invalid or the user is not authorized to perform the requested actions.'
        };

        // WHEN
        const fax = sample(await faxServicesAPI.getSentFaxes({}).then(res => res.body.faxes));
        const faxId = fax.fax_id;

        const response = await faxServicesAPI.patchFaxMetadata({
          faxId,
          payload: { image_downloaded: false },
          headers: { 'service-key': FAX_USER.inbound_servicekey },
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
    });
  });
});