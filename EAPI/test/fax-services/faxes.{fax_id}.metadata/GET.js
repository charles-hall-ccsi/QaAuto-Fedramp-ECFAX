// utils:
const path = require('path');
const { expect, config, lodash: { sample }, addContext, moment } = require('../../../helpers/common_libs');
const { obfuscateSensitiveData, skip, waitUntil } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');

const faxServicesAPI = new FaxServicesAPI();
const { getSingleFax } = require('../../../helpers/services/fstorApi');

// validation schemas:
const { inboundFaxMetadata, outboundFaxMetadata } = require('../../../schemas/faxMetadata');
const errorsSchema = require('../../../schemas/errors');
const successSchema = require('../../../schemas/postFaxes');
const receivedFaxesSchema = require('../../../schemas/receivedFaxes');
const TokenAPI = require('../../../helpers/services/tokenAPI');

// config constants:
const ENV = config.get('env');
const FAX_USER = config.get('account_details');
const FAX_USER2 = config.get('account_details_other_tenant');
const FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

describe('GET /faxes/{fax_id}/metadata @regression @reg2', () => {
  const endpoint = 'GET /faxes/{fax_id}/metadata';
  let inboundServiceKey;

  before( async() => {
    inboundServiceKey = FAX_USER.inbound_servicekey;
  })

  describe('Needs valid fax id', () => {
    let receivedFaxId;
    let sentFaxId;

    before('get inbound and outbound faxId', async () => {
      // get all sent faxes:
      const sentFaxesResponse = await faxServicesAPI.getSentFaxes();

      // find a fax with valid image:
      sentFaxId = sample(sentFaxesResponse.body.faxes).fax_id;

      // get all received faxes:
      const receivedFaxesResponse = await faxServicesAPI.getReceivedFaxes();

      // find a fax with valid image (non-zero size):
      const validReceivedFaxes = receivedFaxesResponse.body.faxes.filter(f => f.size > 0);
      receivedFaxId = sample(validReceivedFaxes.length ? validReceivedFaxes : receivedFaxesResponse.body.faxes).fax_id;
    });

      it('C44340 > should retrieve inbound fax metadata successfully with inbound service key (without FSTOR validation) @smoke @prod', async function () {
      this.test.testRailIds = ['44340'];

      // WHEN
      // send fax metadata request:
      const response = await faxServicesAPI.getFaxMetadata({
        faxId: receivedFaxId,
        headers: { 'service-key': inboundServiceKey }
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(inboundFaxMetadata);
      expect(response.body.size).not.to.equal(0);
      expect(response.body.pages).not.to.equal(0);
    });

      it('C44340 > should retrieve inbound fax metadata successfully with inbound service key', async function () {
      this.test.testRailIds = ['44340'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

      // WHEN
      // send fax metadata request:
      const response = await faxServicesAPI.getFaxMetadata({
        faxId: receivedFaxId,
        headers: { 'service-key': inboundServiceKey }
      });
      // get fax data from FSTOR:
      const getSingleFaxResponse = await getSingleFax({ faxId: receivedFaxId });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(inboundFaxMetadata);
      expect(response.body.size).not.to.equal(0);
      expect(response.body.pages).not.to.equal(0);
      expect(response.body).to.include({fax_id: getSingleFaxResponse.body.repository_id,
        size: getSingleFaxResponse.body.file_size,
        duration: getSingleFaxResponse.body.duration,
        pages: getSingleFaxResponse.body.pages,
        image_downloaded: getSingleFaxResponse.body.is_read,
        fax_status: getSingleFaxResponse.body.repository_status,
        completed_timestamp: getSingleFaxResponse.body.completed_timestamp.replace('Z', '+0000'),
        direction: getSingleFaxResponse.body.fax_direction,
        ...((getSingleFaxResponse.body.originating_fax_number !== null) ? {originating_fax_number: getSingleFaxResponse.body.originating_fax_number} : {}),
        ...((getSingleFaxResponse.body.originating_fax_tsid !== null) ? {originating_fax_tsid: getSingleFaxResponse.body.originating_fax_tsid} : {}),
      });
    });

      it('C44341 > should retrieve outbound fax metadata successfully with outbound service key (without FSTOR validation) @smoke @prod', async function () {
      this.test.testRailIds = ['44341'];

      // WHEN
      // send fax metadata request:
      const response = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxId });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(outboundFaxMetadata);
      if(response.body.fax_status === 'STORED') {
        expect(response.body.size).not.to.equal(0);
        expect(response.body.pages).not.to.equal(0);
      }
    });

      it('C44341 > should retrieve outbound fax metadata successfully with outbound service key ', async function () {
      this.test.testRailIds = ['44341'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

      // WHEN
      // send fax metadata request:
      const response = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxId });

      // get fax data from fstor:
      const getSingleFaxResponse = await getSingleFax({ faxId: sentFaxId });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(outboundFaxMetadata);
        if(response.body.fax_status === 'STORED') {
          expect(response.body.size).not.to.equal(0);
          expect(response.body.pages).not.to.equal(0);
          expect(response.body).to.include({ fax_status: getSingleFaxResponse.body.repository_status })
        }
        else {
          expect(response.body).to.include({ fax_status: 'NOT_STORED' })
        }
      expect(response.body).to.include(
        {
          fax_id: getSingleFaxResponse.body.repository_id,
          size: getSingleFaxResponse.body.file_size,
          duration: getSingleFaxResponse.body.duration,
          pages: getSingleFaxResponse.body.pages,
          image_downloaded: getSingleFaxResponse.body.is_read,
          direction: getSingleFaxResponse.body.fax_direction,
          ...((getSingleFaxResponse.body.originating_fax_number !== null) ? { originating_fax_number: getSingleFaxResponse.body.originating_fax_number } : {}),
          ...((getSingleFaxResponse.body.originating_fax_tsid !== null) ? { originating_fax_tsid: getSingleFaxResponse.body.originating_fax_tsid } : {}),
          ...((getSingleFaxResponse.body.destination_fax_number !== null) ? { destination_fax_number: getSingleFaxResponse.body.destination_fax_number } : {}),
          ...((getSingleFaxResponse.body.destination_fax_csid !== null) ? { destination_fax_csid: getSingleFaxResponse.body.destination_fax_csid } : {})
        }
      );
      expect(response.body.routing_data).to.include(
        Object.assign(
          (getSingleFaxResponse.body.to_name !== null) ? { to_name: getSingleFaxResponse.body.to_name } : {},
          (getSingleFaxResponse.body.to_company !== null) ? { to_company: getSingleFaxResponse.body.to_company } : {},
          (getSingleFaxResponse.body.subject !== null) ? { subject: getSingleFaxResponse.body.subject } : {},
          (getSingleFaxResponse.body.from_name !== null) ? { from_name: getSingleFaxResponse.body.from_name } : {}
        )
      );
      expect(response.body.transmission_data).to.include(
        {
          transmission_status: getSingleFaxResponse.body.transmission_status,
          billable_retries: getSingleFaxResponse.body.billable_retries,
          ...((getSingleFaxResponse.body.error_code !== null) ? { error_code: getSingleFaxResponse.body.error_code } : {}),
          ...((getSingleFaxResponse.body.error_message !== null) ? { error_message: getSingleFaxResponse.body.error_message } : {})
        }
      );
    });

      it('C60709 > should retrieve fax metadata successfully with service key @smoke @prod', async function () {
      this.test.testRailIds = ['60709'];

      // WHEN
      // send fax metadata request:
      const response = await faxServicesAPI.getFaxMetadata({
        faxId: receivedFaxId,
        headers: { 'service-key': inboundServiceKey }
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(inboundFaxMetadata);
    });

      it('C60708 > should retrieve fax metadata successfully with subscription id @smoke @prod', async function () {
      this.test.testRailIds = ['60708'];

      // WHEN
      // send fax metadata request:
      const response = await faxServicesAPI.getFaxMetadata({
        faxId: receivedFaxId,
        headers: { 'subscription-id': FAX_USER.inbound_subscription_id }
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(inboundFaxMetadata);
    });

      it(`C51459 > should return the same 'transaction-id' that passed in request `, async function () {
        this.test.testRailIds = ['51459'];

        // GIVEN
        const additionalHeaders = {
          'transaction-id': '1234567890'
        };

        // WHEN
        const faxesMetadata = await faxServicesAPI.getFaxMetadata({
          faxId: sentFaxId,
          headers: { 'service-key': FAX_USER.outbound_servicekey, ...additionalHeaders }
        });
        const responseHeaders = faxesMetadata.headers;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseHeaders) });
        this.test.response = responseHeaders;
        expect(faxesMetadata.status, 'Response status code is incorrect').to.equal(200);
        expect(faxesMetadata.headers, 'Headers do not contain transaction-id').to.contain.keys('transaction-id');
        expect(faxesMetadata.headers['transaction-id']).to.equal(additionalHeaders['transaction-id']);
      });

      context('x-correlation-id ', () => {
        it(`C51458 > should return the same 'x-correlation-id' that passed in request`, async function () {
        this.test.testRailIds = ['51458'];

        // GIVEN
        const additionalHeaders = {
          'x-correlation-id': '1234567890'
        };

        // WHEN
        const faxesMetadata = await faxServicesAPI.getFaxMetadata({
          faxId: receivedFaxId,
          headers: { 'service-key': inboundServiceKey, ...additionalHeaders }
        });
        const responseHeaders = faxesMetadata.headers;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseHeaders) });
        this.test.response = responseHeaders;
        expect(faxesMetadata.status, 'Response status code is incorrect').to.equal(200);
        expect(
          responseHeaders,
          `wrong headers are returned`
        ).to.include(additionalHeaders);
        expect(responseHeaders, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(responseHeaders, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
      });

        it(`C51750 > should return 'x-correlation-id' generated by API`, async function () {
        this.test.testRailIds = ['51750'];

        // WHEN
        const faxesMetadata = await faxServicesAPI.getFaxMetadata({
          faxId: sentFaxId,
        });
        const responseHeaders = faxesMetadata.headers;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseHeaders) });
        this.test.response = responseHeaders;
        expect(faxesMetadata.status, 'Response status code is incorrect').to.equal(200);
        expect(responseHeaders, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
        expect(responseHeaders, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(responseHeaders['x-correlation-id']).to.be.a.uuid();
      });
      });

      it('C48613 > should return an error if metadata is retrieved by another user', async function () {
        this.test.testRailIds = ['48613'];
        if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');
        if (!config.get('apis.jwt.access_token2')) skip(this, 'Skipped because tenant B token is not available');

        // GIVEN
        const expectedError = {
          developer_message: `Service key ${FAX_USER2.outbound_servicekey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
          error_code: 'FORBIDDEN',
          user_message: `Service key ${FAX_USER2.outbound_servicekey} is not valid or the user is not authorized to perform the requested actions on the service key.`
        };

    // WHEN
        const anotherUserToken = config.get('apis.jwt.access_token2');

    const response = await faxServicesAPI.getFaxMetadata({
      faxId: sentFaxId,
      headers: { Authorization: `Bearer ${anotherUserToken}`,
        'service-key': FAX_USER2.outbound_servicekey },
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

    it('C51751 > should return an error if metadata is retrieved using service key that belongs to another user ', async function () {
      this.test.testRailIds = ['51751'];
      if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');

      // GIVEN
      const expectedError = {
        developer_message: `Service key ${FAX_USER2.outbound_servicekey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
        error_code: 'FORBIDDEN',
        user_message: `Service key ${FAX_USER2.outbound_servicekey} is not valid or the user is not authorized to perform the requested actions on the service key.`
      };

      const response = await faxServicesAPI.getFaxMetadata({
        faxId: sentFaxId,
        headers: { 'service-key': FAX_USER2.outbound_servicekey },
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

    it('C57652 > should return an error if metadata is retrieved using subscription id that belongs to another user ', async function () {
      this.test.testRailIds = ['57652'];
      if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');

      // GIVEN
      const expectedError = {
        developer_message: `Subscription id ${FAX_USER2.outbound_subscription_id} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
        error_code: 'FORBIDDEN',
        user_message: `Subscription id ${FAX_USER2.outbound_subscription_id} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
      };

      const response = await faxServicesAPI.getFaxMetadata({
        faxId: sentFaxId,
        headers: { 'subscription-id': FAX_USER2.outbound_subscription_id },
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

      context('service key: should return an error if ', async () => {
      [
        {
          testCase: 'C51457 > sent fax is retrieved with inbound service key',
          faxDirection: 'outbound',
          testRailIds: ['51457']
        },
        {
          testCase: 'C51453 > received fax is retrieved with outbound service key',
          faxDirection: 'inbound',
          testRailIds: ['51453']
        }
      ].forEach(({ testCase, faxDirection, testRailIds }) => {
        it(`${testCase}`, async function () {
          this.test.testRailIds = testRailIds;

          // GIVEN
          const faxId = (faxDirection === 'outbound') ? sentFaxId : receivedFaxId;
          const serviceKey = (faxDirection === 'outbound') ? inboundServiceKey : FAX_USER.outbound_servicekey;
          const expectedError = {
            developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
            error_code: 'FORBIDDEN',
            user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
          };

          // WHEN
          const response = await faxServicesAPI.getFaxMetadata({
            faxId,
            headers: { 'service-key': serviceKey },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(403);
          expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
          expect(response.response.body.errors[0]).to.include(expectedError);
        });
      });
    });

      context('subscription_id: should return an error if ', async () => {
      [
        {
          testCase: ' C44351 > sent fax is retrieved with inbound subscription_id',
          faxDirection: 'outbound',
          testRailIds: ['44351']
        },
        {
          testCase: ' C51248 > received fax is retrieved with outbound subscription_id',
          faxDirection: 'inbound',
          testRailIds: ['51248']
        }
      ].forEach(({ testCase, faxDirection,testRailIds }) => {
        it(`${testCase}`, async function () {
          this.test.testRailIds = testRailIds;

          // GIVEN
          const faxId = (faxDirection === 'outbound') ? sentFaxId : receivedFaxId;
          const subscriptionID = (faxDirection === 'outbound') ? FAX_USER.inbound_subscription_id : FAX_USER.outbound_subscription_id;
          const expectedError = {
            developer_message: `Subscription id ${subscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
            error_code: 'FORBIDDEN',
            user_message: `Subscription id ${subscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
          };

          // WHEN
          const response = await faxServicesAPI.getFaxMetadata({
            faxId,
            headers: { 'subscription-id': subscriptionID },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(403);
          expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
          expect(response.response.body.errors[0]).to.include(expectedError);
        });
      });
    });
  });

  context('should return 400 "Bad Request" error response ', async () => {
    it('C44343 > if fax_id passed in url is invalid', async function () {
      this.test.testRailIds = ['44343'];

      // GIVEN
      const faxId = 'invalidFaxId';
      const expectedError = {
        developer_message: `fax_id value [${faxId}] is invalid`,
        error_code: 'INVALID_VALUE',
        element_name: 'fax_id',
        user_message: `fax_id value [${faxId}] is invalid`
      };

      // WHEN
      const response = await faxServicesAPI.getFaxMetadata({ faxId, allowErrors: true });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.headers).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body.errors[0]).to.deep.equal(expectedError);
    });
  });

  context('should return 403 "Forbidden" error response passing ', async () => {
    it('C44345 > invalid API token', async function () {
        this.test.testRailIds = ['44345'];

      // GIVEN
      const expectedError = [{
        error_code: 'Forbidden'
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getFaxMetadata({
        faxId: '11111111-2222-3333-4444-555555555555',
        headers: { Authorization: 'Bearer invalidToken' },
        authorized: false,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C44346 > empty API token', async function () {
    this.test.testRailIds = ['44346'];

    // GIVEN
    const expectedError = [{
      error_code: 'Forbidden'
    }];

    // WHEN
    const { status, message, response } = await faxServicesAPI.getFaxMetadata({
      faxId: '11111111-2222-3333-4444-555555555555',
      headers: { Authorization: '' },
      authorized: false,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(status, 'Response status code is incorrect').to.equal(403);
    expect(message, 'Response message is incorrect').to.equal('Forbidden');
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.body.errors).to.deep.equal(expectedError);
  });

    it('C44347 > empty service key', async function () {
    this.test.testRailIds = ['44347'];

    // GIVEN
    const expectedError = [{
      error_code: 'BAD_REQUEST',
      developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
      user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
    }];

    // WHEN
    const { status, response } = await faxServicesAPI.getFaxMetadata({
      faxId: '11111111-2222-3333-4444-555555555555',
      headers: { 'service-key': '' },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(status, 'Response status code is incorrect').to.equal(400);
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'x-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
    expect(response.body.errors).to.deep.equal(expectedError);
  });

    it('C53331 > empty subscription-id', async function () {
    this.test.testRailIds = ['53331'];

    // GIVEN
    const expectedError = [{
      error_code: 'BAD_REQUEST',
      developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
      user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
    }];

    // WHEN
    const { status, response } = await faxServicesAPI.getFaxMetadata({
      faxId: '11111111-2222-3333-4444-555555555555',
      headers: { 'subscription-id': '' },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(status, 'Response status code is incorrect').to.equal(400);
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'x-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
    expect(response.body.errors).to.deep.equal(expectedError);
  });

    it('C44348 > invalid service key', async function () {
    this.test.testRailIds = ['44348'];

    // GIVEN
    const serviceKey = '1111';
    const expectedError = [{
      error_code: 'FORBIDDEN',
      developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
      user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
    }];

    // WHEN
    const { status, message, response } = await faxServicesAPI.getFaxMetadata({
      faxId: '11111111-2222-3333-4444-555555555555',
      headers: { 'service-key': serviceKey },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(status, 'Response status code is incorrect').to.equal(403);
    expect(message, 'Response message is incorrect').to.equal('Forbidden');
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
    expect(response.body.errors).to.deep.equal(expectedError);
  });

    it('C44285 > invalid subscription id', async function () {
        this.test.testRailIds = ['44285'];

        // GIVEN
        const subscriptionID = '1111';
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Subscription id ${subscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
          user_message: `Subscription id ${subscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
        }];

        // WHEN
        const { status, message, response } = await faxServicesAPI.getFaxMetadata({
          faxId: '11111111-2222-3333-4444-555555555555',
          headers: { 'subscription-id': subscriptionID },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(403);
        expect(message, 'Response message is incorrect').to.equal('Forbidden');
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
    });
  });

  context('should receive 404 "Not Found" error response ', async () => {
    it('C44350 > if fax_id passed in url does not exist', async function () {
      this.test.testRailIds = ['44350'];

      // GIVEN
      const faxId = '11111111-2222-3333-4444-555555555555';
      const expectedError = [{
        error_code: 'not_found',
        element_name: "fax_id",
        developer_message: `Resource not found for fax_id=${faxId}.`,
        user_message: `Resource not found for fax_id=${faxId}.`
      }];

      // WHEN
      const { status, message, response }  = await faxServicesAPI.getFaxMetadata({ faxId, allowErrors: true });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status,'Response status code is incorrect').to.equal(404);
      expect(message, 'Response message is incorrect').to.equal('Not Found');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });
  });

  context('Different file types ', () => {
    it('C61055 > should retrieve sent fax metadata with multiple files of same type', async function() {
      this.test.testRailIds = ['61055'];

      // GIVEN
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
        files
      })
      const sentFaxID = response.body[0].fax_id;

      // THEN
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers).to.contain.keys('x-correlation-id');
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

      await waitUntil(async () => {
        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
        expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
      }, 200000, 10000);

      const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseMetadata) });
      this.test.response = responseMetadata;
      expect(responseMetadata.status, 'Response status code is incorrect').to.equal(200);
      expect(responseMetadata.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(responseMetadata.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
      expect(responseMetadata.body.pages).to.equal(4);
      expect(responseMetadata.body).to.be.jsonSchema(outboundFaxMetadata);

      if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

      // get fax data from fstor:
      const getSingleFaxResponse = await getSingleFax({ faxId: sentFaxID });
      expect(responseMetadata.body).to.include(
        {
          fax_id: getSingleFaxResponse.body.repository_id,
          size: getSingleFaxResponse.body.file_size,
          duration: getSingleFaxResponse.body.duration,
          pages: getSingleFaxResponse.body.pages,
          image_downloaded: getSingleFaxResponse.body.is_read,
          fax_status: getSingleFaxResponse.body.repository_status,
          direction: getSingleFaxResponse.body.fax_direction,
          ...((getSingleFaxResponse.body.originating_fax_number !== null) ? { originating_fax_number: getSingleFaxResponse.body.originating_fax_number } : {}),
          ...((getSingleFaxResponse.body.originating_fax_tsid !== null) ? { originating_fax_tsid: getSingleFaxResponse.body.originating_fax_tsid } : {}),
          ...((getSingleFaxResponse.body.destination_fax_number !== null) ? { destination_fax_number: getSingleFaxResponse.body.destination_fax_number } : {}),
          ...((getSingleFaxResponse.body.destination_fax_csid !== null) ? { destination_fax_csid: getSingleFaxResponse.body.destination_fax_csid } : {})
        }
      );
      expect(responseMetadata.body.routing_data).to.include(
        Object.assign(
          (getSingleFaxResponse.body.to_name !== null) ? { to_name: getSingleFaxResponse.body.to_name } : {},
          (getSingleFaxResponse.body.to_company !== null) ? { to_company: getSingleFaxResponse.body.to_company } : {},
          (getSingleFaxResponse.body.subject !== null) ? { subject: getSingleFaxResponse.body.subject } : {},
          (getSingleFaxResponse.body.from_name !== null) ? { from_name: getSingleFaxResponse.body.from_name } : {}
        )
      );
      expect(responseMetadata.body.transmission_data).to.include(
        {
          transmission_status: getSingleFaxResponse.body.transmission_status,
          billable_retries: getSingleFaxResponse.body.billable_retries,
          ...((getSingleFaxResponse.body.error_code !== null) ? { error_code: getSingleFaxResponse.body.error_code } : {}),
          ...((getSingleFaxResponse.body.error_message !== null) ? { error_message: getSingleFaxResponse.body.error_message } : {})
        }
      );
    });

    it('C61056 > should retrieve sent fax metadata with multiple files of different type', async function() {
      this.test.testRailIds = ['61056'];

      // GIVEN
      const files = [
        {
          name: 'file',
          path: path.resolve('helpers/test_files/different_file_types/sample1.doc')
        },
        {
          name: 'file',
          path: path.resolve('helpers/test_files/sample.pdf')
        }
      ];

      // WHEN
      const response = await faxServicesAPI.sendFaxMultipart({
        files
      });
      const sentFaxID = response.body[0].fax_id;

      // THEN
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers).to.contain.keys('x-correlation-id');
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

      // must reach COMPLETE: the metadata is compared with FSTOR below (mocha per-test timeout is 600s)
      await waitUntil(async () => {
        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
        expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
      }, 420000, 10000);

      const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseMetadata) });
      this.test.response = responseMetadata;
      expect(responseMetadata.status, 'Response status code is incorrect').to.equal(200);
      expect(responseMetadata.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(responseMetadata.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
      expect(responseMetadata.body.pages).to.equal(4);
      expect(responseMetadata.body).to.be.jsonSchema(outboundFaxMetadata);

      if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');
      // get fax data from fstor:
      const getSingleFaxResponse = await getSingleFax({ faxId: sentFaxID });

      expect(responseMetadata.body).to.include(
        {
          fax_id: getSingleFaxResponse.body.repository_id,
          size: getSingleFaxResponse.body.file_size,
          duration: getSingleFaxResponse.body.duration,
          pages: getSingleFaxResponse.body.pages,
          image_downloaded: getSingleFaxResponse.body.is_read,
          fax_status: getSingleFaxResponse.body.repository_status,
          direction: getSingleFaxResponse.body.fax_direction,
          ...((getSingleFaxResponse.body.originating_fax_number !== null) ? { originating_fax_number: getSingleFaxResponse.body.originating_fax_number } : {}),
          ...((getSingleFaxResponse.body.originating_fax_tsid !== null) ? { originating_fax_tsid: getSingleFaxResponse.body.originating_fax_tsid } : {}),
          ...((getSingleFaxResponse.body.destination_fax_number !== null) ? { destination_fax_number: getSingleFaxResponse.body.destination_fax_number } : {}),
          ...((getSingleFaxResponse.body.destination_fax_csid !== null) ? { destination_fax_csid: getSingleFaxResponse.body.destination_fax_csid } : {})
        }
      );
      expect(responseMetadata.body.routing_data).to.include(
        Object.assign(
          (getSingleFaxResponse.body.to_name !== null) ? { to_name: getSingleFaxResponse.body.to_name } : {},
          (getSingleFaxResponse.body.to_company !== null) ? { to_company: getSingleFaxResponse.body.to_company } : {},
          (getSingleFaxResponse.body.subject !== null) ? { subject: getSingleFaxResponse.body.subject } : {},
          (getSingleFaxResponse.body.from_name !== null) ? { from_name: getSingleFaxResponse.body.from_name } : {}
        )
      );
      expect(responseMetadata.body.transmission_data).to.include(
        {
          transmission_status: getSingleFaxResponse.body.transmission_status,
          billable_retries: getSingleFaxResponse.body.billable_retries,
          ...((getSingleFaxResponse.body.error_code !== null) ? { error_code: getSingleFaxResponse.body.error_code } : {}),
          ...((getSingleFaxResponse.body.error_message !== null) ? { error_message: getSingleFaxResponse.body.error_message } : {})
        }
      );
    });

    it('C61050 > should retrieve received fax metadata with multiple files of same type', async function() {
      this.test.testRailIds = ['61050'];

      // GIVEN
      const testStartTime = moment().tz('GMT').format(FORMAT);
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
        files
      })
      const sentFaxID = response.body[0].fax_id;

      // THEN
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers).to.contain.keys('x-correlation-id');
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

      await waitUntil(async () => {
        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
        expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
      }, 200000, 10000);

      const receivedFaxID = await waitUntil(async () => {
        const { body } = await faxServicesAPI.getReceivedFaxes({
          parameters: { min_completed_timestamp: testStartTime }
        });
        expect(body.faxes).to.be.jsonSchema(receivedFaxesSchema);
        expect(
          body.faxes[0].fax_id,
          `Sent fax didn't appear in received`
        ).to.be.a.uuid();
        return body.faxes[0].fax_id;
      }, 100000, 10000);

      const responseMetadata = await faxServicesAPI.getFaxMetadata({
        faxId: receivedFaxID,
        headers: { 'service-key': inboundServiceKey }
      })

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseMetadata) });
      this.test.response = responseMetadata;
      expect(responseMetadata.status, 'Response status code is incorrect').to.equal(200);
      expect(responseMetadata.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(responseMetadata.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(responseMetadata.body.fax_id).to.equal(receivedFaxID);
      expect(responseMetadata.body.pages).to.equal(4);
      expect(responseMetadata.body).to.be.jsonSchema(inboundFaxMetadata);

      if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

      // get fax data from fstor:
      const getSingleFaxResponse = await getSingleFax({ faxId: receivedFaxID });

      expect(responseMetadata.body).to.include({fax_id: getSingleFaxResponse.body.repository_id,
        size: getSingleFaxResponse.body.file_size,
        duration: getSingleFaxResponse.body.duration,
        pages: getSingleFaxResponse.body.pages,
        image_downloaded: getSingleFaxResponse.body.is_read,
        fax_status: getSingleFaxResponse.body.repository_status,
        completed_timestamp: getSingleFaxResponse.body.completed_timestamp.replace('Z', '+0000'),
        direction: getSingleFaxResponse.body.fax_direction,
        ...((getSingleFaxResponse.body.originating_fax_number !== null) ? {originating_fax_number: getSingleFaxResponse.body.originating_fax_number} : {}),
        ...((getSingleFaxResponse.body.originating_fax_tsid !== null) ? {originating_fax_tsid: getSingleFaxResponse.body.originating_fax_tsid} : {}),
      });
    });

    it('C61054 > should retrieve received fax metadata with multiple files of different type', async function() {
      this.test.testRailIds = ['61054'];

      // GIVEN
      const testStartTime = moment().tz('GMT').format(FORMAT);
      const files = [
          {
            name: 'file',
            path: path.resolve('helpers/test_files/sample.pdf')
          },
          {
            name: 'file',
            path: path.resolve('helpers/test_files/different_file_types/sample1.doc')
          }
        ];

      // WHEN
      const response = await faxServicesAPI.sendFaxMultipart({
        files
      })
      const sentFaxID = response.body[0].fax_id;

      // THEN
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers).to.contain.keys('x-correlation-id');
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

      await waitUntil(async () => {
        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
        expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
      }, 200000, 10000);

      const receivedFaxID = await waitUntil(async () => {
        const { body } = await faxServicesAPI.getReceivedFaxes({
          parameters: { min_completed_timestamp: testStartTime }
        });
        expect(body.faxes).to.be.jsonSchema(receivedFaxesSchema);
        expect(
          body.faxes[0].fax_id,
          `Sent fax didn't appear in received`
        ).to.be.a.uuid();
        return body.faxes[0].fax_id;
      }, 100000, 10000);

      const responseMetadata = await faxServicesAPI.getFaxMetadata({
        faxId: receivedFaxID,
        headers: { 'service-key': inboundServiceKey }
      })

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseMetadata) });
      this.test.response = responseMetadata;
      expect(responseMetadata.status, 'Response status code is incorrect').to.equal(200);
      expect(responseMetadata.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(responseMetadata.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(responseMetadata.body.fax_id).to.equal(receivedFaxID);
      expect(responseMetadata.body.pages).to.equal(4);
      expect(responseMetadata.body).to.be.jsonSchema(inboundFaxMetadata);

      if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

      // get fax data from fstor:
      const getSingleFaxResponse = await getSingleFax({ faxId: receivedFaxID });

      expect(responseMetadata.body).to.include({fax_id: getSingleFaxResponse.body.repository_id,
        size: getSingleFaxResponse.body.file_size,
        duration: getSingleFaxResponse.body.duration,
        pages: getSingleFaxResponse.body.pages,
        image_downloaded: getSingleFaxResponse.body.is_read,
        fax_status: getSingleFaxResponse.body.repository_status,
        completed_timestamp: getSingleFaxResponse.body.completed_timestamp.replace('Z', '+0000'),
        direction: getSingleFaxResponse.body.fax_direction,
        ...((getSingleFaxResponse.body.originating_fax_number !== null) ? {originating_fax_number: getSingleFaxResponse.body.originating_fax_number} : {}),
        ...((getSingleFaxResponse.body.originating_fax_tsid !== null) ? {originating_fax_tsid: getSingleFaxResponse.body.originating_fax_tsid} : {}),
      });
    });
  });
});