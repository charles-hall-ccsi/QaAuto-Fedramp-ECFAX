const path = require('path');
// utils:
const { expect, config, addContext, lodash: { sample, sampleSize }, faker, moment } = require('../../../helpers/common_libs');
const { randomInt, obfuscateSensitiveData, skip, waitUntil } = require('../../../helpers/utils');
const { request } = require('../../../helpers/http');
const endpoints = require('../../../helpers/endpoint');

// APIs:
const { getReceivedFaxes, getSentFaxes, getSingleFax, getNsentFaxes } = require('../../../helpers/services/fstorApi');
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');
const TokenAPI = require('../../../helpers/services/tokenAPI');

const faxServicesAPI = new FaxServicesAPI();

// validation schemas:
const { inboundFaxesMetadata, outboundFaxesMetadata } = require('../../../schemas/faxesMetadata');
const errorsSchema = require('../../../schemas/errors');
const successSchema = require('../../../schemas/postFaxes');

// config constants:
const FAX_USER = config.get('account_details');
const FAX_USER2 = config.get('account_details_other_tenant');
const ENV = config.get('env');
const URL = config.get('apis.enterprise_api.baseUrl');
const FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

describe('POST /faxes/metadata @regression @reg3 ', () => {
  const endpoint = 'POST /faxes/metadata';
  let inboundServiceKey;

  before( async() => {
    inboundServiceKey = FAX_USER.inbound_servicekey;
  })

  it('C51273 > should return metadata for inbound faxes with inbound service-key (without FSTOR validation) @smoke @prod', async function () {
    this.test.testRailIds = ['51273'];

    // GIVEN
    const receivedFaxesResponse = await faxServicesAPI.getReceivedFaxes();
    const receivedFaxId1 = sample(receivedFaxesResponse.body.faxes).fax_id;
    const receivedFaxId2 = sample(receivedFaxesResponse.body.faxes).fax_id;
    const testFaxIds = [];
    testFaxIds.push(receivedFaxId1,receivedFaxId2)
    const length = (receivedFaxId1 === receivedFaxId2) ? 1 : 2;

    // WHEN
    const { body: faxesMetadata } = await faxServicesAPI.getFaxesMetadata({
      faxIds: testFaxIds,
      headers: { 'service-key': inboundServiceKey }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(faxesMetadata) });
    this.test.response = faxesMetadata;
    expect(faxesMetadata).to.be.jsonSchema(inboundFaxesMetadata);
    expect(faxesMetadata, 'Wrong number of faxes metadata is returned').to.have.lengthOf(length);

    await Promise.all(testFaxIds.map(async testFaxId => {
      const testFaxMetadataFromFaxServices = faxesMetadata.find(fax => fax.fax_id === testFaxId);
      if (!testFaxMetadataFromFaxServices) throw new Error(`Response does not include metadata for ${testFaxId} fax_id`);
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('destination_fax_number');
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('destination_fax_csid');
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('routing_data');
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('transmission_data');
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('client_tracking_data');
    }));
  });

  it('C51273 > should return metadata for inbound faxes with inbound service-key', async function () {
    this.test.testRailIds = ['51273'];
    if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

    // GIVEN
    const { body: { faxes: listOfInboundFaxesFromFstor } } = await getReceivedFaxes({
      params: {
        fax_system: 'ECFAX',
        element_name: 'servicekey',
        element_value: inboundServiceKey,
        pagination_limit: randomInt(2, 5) }
    });
    const testFaxIds = listOfInboundFaxesFromFstor.map(fax => fax.repository_id);

    // WHEN
    const { body: faxesMetadata } = await faxServicesAPI.getFaxesMetadata({
      faxIds: testFaxIds,
      headers: { 'service-key': inboundServiceKey }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(faxesMetadata) });
    this.test.response = faxesMetadata;
    expect(faxesMetadata).to.be.jsonSchema(inboundFaxesMetadata);
    expect(faxesMetadata, 'Wrong number of faxes metadata is returned').to.have.lengthOf(testFaxIds.length);

    await Promise.all(testFaxIds.map(async testFaxId => {
      const { body: testFaxMetadataFromFstor } = await getSingleFax({ faxId: testFaxId });

      const testFaxMetadataFromFaxServices = faxesMetadata.find(fax => fax.fax_id === testFaxId);
      if (!testFaxMetadataFromFaxServices) throw new Error(`Response does not include metadata for ${testFaxId} fax_id`);

      expect(testFaxMetadataFromFaxServices).to.include({
        fax_id: testFaxMetadataFromFstor.repository_id,
        size: testFaxMetadataFromFstor.file_size,
        duration: testFaxMetadataFromFstor.duration,
        pages: testFaxMetadataFromFstor.pages,
        image_downloaded: testFaxMetadataFromFstor.is_read,
        fax_status: testFaxMetadataFromFstor.repository_status,
        completed_timestamp: testFaxMetadataFromFstor.completed_timestamp.replace('Z', '+0000'),
        direction: testFaxMetadataFromFstor.fax_direction,
        originating_fax_number: testFaxMetadataFromFstor.originating_fax_number,
        ...((testFaxMetadataFromFstor.originating_fax_tsid !== null) ? { originating_fax_tsid: testFaxMetadataFromFstor.originating_fax_tsid } : {}),
      });

      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('destination_fax_number');
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('destination_fax_csid');
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('routing_data');
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('transmission_data');
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('client_tracking_data');
    }));
  });

  it('C51274 > should return metadata for outbound faxes with outbound service-key (without FSTOR validation) @smoke @prod', async function () {
    this.test.testRailIds = ['51274'];

    // GIVEN
    const sentFaxesResponse = await faxServicesAPI.getSentFaxes();
    const sentFaxes = sentFaxesResponse.body.faxes;
    const sentFaxId1 = sentFaxes[0].fax_id;
    const sentFaxId2 = sentFaxes.length > 1 ? sentFaxes[1].fax_id : sentFaxes[0].fax_id;
    const testFaxIds = [...new Set([sentFaxId1, sentFaxId2])];

    // WHEN
    const { body: faxesMetadata } = await faxServicesAPI.getFaxesMetadata({
      faxIds: testFaxIds
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(faxesMetadata) });
    this.test.response = faxesMetadata;
    expect(faxesMetadata).to.be.jsonSchema(outboundFaxesMetadata);
    expect(faxesMetadata, 'Wrong number of faxes metadata is returned').to.have.lengthOf(testFaxIds.length);
  });

  it('C51274 > should return metadata for outbound faxes with outbound service-key', async function () {
    this.test.testRailIds = ['51274'];
    if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

    // GIVEN
    const { body: { faxes: listOfOutboundFaxesFromFstor } } = await getSentFaxes({
      params: {
        fax_system: 'ECFAX',
        element_name: 'servicekey',
        element_value: FAX_USER.outbound_servicekey,
        pagination_limit: randomInt(2, 5)
      }
    });
    const testFaxIds = listOfOutboundFaxesFromFstor.map(fax => fax.repository_id);

    // WHEN
    const { body: faxesMetadata } = await faxServicesAPI.getFaxesMetadata({
      faxIds: testFaxIds
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(faxesMetadata) });
    this.test.response = faxesMetadata;
    expect(faxesMetadata).to.be.jsonSchema(outboundFaxesMetadata);
    expect(faxesMetadata, 'Wrong number of faxes metadata is returned').to.have.lengthOf(testFaxIds.length);

    await Promise.all(testFaxIds.map(async testFaxId => {
        const { body: testFaxMetadataFromFstor } = await getSingleFax({ faxId: testFaxId });

        const testFaxMetadataFromFaxServices = faxesMetadata.find(fax => fax.fax_id === testFaxId);
        if (!testFaxMetadataFromFaxServices) throw new Error(`Response does not include metadata for ${testFaxId} fax_id`);

        expect(testFaxMetadataFromFaxServices).to.include({
          fax_id: testFaxMetadataFromFstor.repository_id,
          size: testFaxMetadataFromFstor.file_size,
          duration: testFaxMetadataFromFstor.duration,
          pages: testFaxMetadataFromFstor.pages,
          image_downloaded: testFaxMetadataFromFstor.is_read,
          fax_status: testFaxMetadataFromFstor.repository_status,
          completed_timestamp: testFaxMetadataFromFstor.completed_timestamp.replace('Z', '+0000'),
          direction: testFaxMetadataFromFstor.fax_direction,
          originating_fax_number: testFaxMetadataFromFstor.originating_fax_number,
          destination_fax_number: testFaxMetadataFromFstor.destination_fax_number,
          ...(testFaxMetadataFromFstor.originating_fax_tsid ? { originating_fax_tsid: testFaxMetadataFromFstor.originating_fax_tsid} : {}),
          ...(testFaxMetadataFromFstor.destination_fax_csid ? { destination_fax_csid: testFaxMetadataFromFstor.destination_fax_csid } : {})
        });

        expect(testFaxMetadataFromFaxServices.routing_data, `routing_data is incorrect for ${testFaxId} fax_id`).to.include({
          ...(testFaxMetadataFromFstor.to_name ? { to_name: testFaxMetadataFromFstor.to_name} : {}),
          ...(testFaxMetadataFromFstor.to_company ? { to_company: testFaxMetadataFromFstor.to_company} : {}),
          ...(testFaxMetadataFromFstor.subject ? { subject: testFaxMetadataFromFstor.subject} : {}),
          // from_name: testFaxMetadataFromFstor.from_name,
          ...(testFaxMetadataFromFstor.cover_page_tags ? { cover_page_tags: testFaxMetadataFromFstor.cover_page_tags } : {})
        });

        expect(testFaxMetadataFromFaxServices.transmission_data, `transmission_data is incorrect for ${testFaxId} fax_id`).to.include({
          transmission_status: testFaxMetadataFromFstor.transmission_status,
          billable_retries: testFaxMetadataFromFstor.billable_retries,
          ...(testFaxMetadataFromFstor.error_code ? { error_code: testFaxMetadataFromFstor.error_code } : {}),
          ...(testFaxMetadataFromFstor.error_message ? { error_message: testFaxMetadataFromFstor.error_message } : {})
        });
      })
    );
  });

  it('C60764 > should return metadata for inbound faxes with inbound subscription-id (without FSTOR validation) @smoke @prod', async function () {
    this.test.testRailIds = ['60764'];

    // GIVEN
    const receivedFaxesResponse = await faxServicesAPI.getReceivedFaxes();
    const receivedFaxId1 = sample(receivedFaxesResponse.body.faxes).fax_id;
    const receivedFaxId2 = sample(receivedFaxesResponse.body.faxes).fax_id;
    const testFaxIds = [];
    testFaxIds.push(receivedFaxId1,receivedFaxId2)
    let length;
    if (receivedFaxId1 === receivedFaxId2) {
      length = 1
    } else { length = 2 }

    // WHEN
    const { body: faxesMetadata } = await faxServicesAPI.getFaxesMetadata({
      faxIds: testFaxIds,
      headers: { 'subscription-id': FAX_USER.inbound_subscription_id }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(faxesMetadata) });
    this.test.response = faxesMetadata;
    expect(faxesMetadata).to.be.jsonSchema(inboundFaxesMetadata);
    expect(faxesMetadata, 'Wrong number of faxes metadata is returned').to.have.lengthOf(length);

    await Promise.all(testFaxIds.map(async testFaxId => {
      const testFaxMetadataFromFaxServices = faxesMetadata.find(fax => fax.fax_id === testFaxId);
      if (!testFaxMetadataFromFaxServices) throw new Error(`Response does not include metadata for ${testFaxId} fax_id`);
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('destination_fax_number');
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('destination_fax_csid');
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('routing_data');
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('transmission_data');
      expect(testFaxMetadataFromFaxServices).not.to.contain.keys('client_tracking_data');
    }));
  });

  it('C60765 > should return metadata for outbound faxes with outbound subscription-id (without FSTOR validation) @smoke @prod', async function () {
    this.test.testRailIds = ['60765'];

    // GIVEN
    const sentFaxesResponse = await faxServicesAPI.getSentFaxes();
    const sentFaxId1 = sample(sentFaxesResponse.body.faxes).fax_id;
    const sentFaxId2 = sample(sentFaxesResponse.body.faxes).fax_id;
    const testFaxIds = [];
    testFaxIds.push(sentFaxId1,sentFaxId2)
    let length;
    if (sentFaxId1 === sentFaxId2) {
      length = 1
    } else { length = 2 }

    // WHEN
    const { body: faxesMetadata } = await faxServicesAPI.getFaxesMetadata({
      faxIds: testFaxIds,
      'subscription-id': FAX_USER.outbound_subscription_id
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(faxesMetadata) });
    this.test.response = faxesMetadata;
    expect(faxesMetadata).to.be.jsonSchema(outboundFaxesMetadata);
    if (sentFaxId1 !== sentFaxId2) {
      expect(faxesMetadata, 'Wrong number of faxes metadata is returned').to.have.lengthOf(length);
    }
  });

  it('C51270 > should return metadata for up to 100 faxes', async function () {
    this.test.testRailIds = ['51270'];
    if (config.get('env').includes('prod')) skip(this, 'Skipped');

    // GIVEN
    const expectedAmount = 100;
    const faxes = await getNsentFaxes({
      params: { fax_system: 'ECFAX',
      element_name: 'servicekey',
      element_value: FAX_USER.outbound_servicekey
      },
      minAmount: expectedAmount
    });
    const actualAmount = faxes.length;
    const testFaxIds = sampleSize(faxes, expectedAmount).map(fax => fax.repository_id);
    addContext(this, { title: 'sent fax ids:', value: testFaxIds });

    // WHEN
    const { body: faxesMetadata } = await faxServicesAPI.getFaxesMetadata({ faxIds: testFaxIds });
    addContext(this, { title: 'received fax ids:', value: faxesMetadata.map(fax => fax.fax_id) });

    // THEN
    this.test.response = faxesMetadata;
    expect(faxesMetadata, 'Wrong number of faxes metadata is returned').to.have.lengthOf(actualAmount);
  });

  it(`C51272 > should return correct error message for invalid fax_ids (not valid guid format) `, async function () {
    this.test.testRailIds = ['51272'];
    // GIVEN
    const invalidFaxId = 'invalid';

    const receivedFaxesResponse = await faxServicesAPI.getReceivedFaxes();
    const receivedFaxId1 = sample(receivedFaxesResponse.body.faxes).fax_id;
    const receivedFaxId2 = sample(receivedFaxesResponse.body.faxes).fax_id;
    const testFaxIds = [];
    testFaxIds.push(receivedFaxId1,receivedFaxId2)

    const testFaxIdCombinations = [
      [...testFaxIds, invalidFaxId],
      [invalidFaxId, ...testFaxIds],
      [testFaxIds[0], invalidFaxId, testFaxIds[1]]
    ];

    await Promise.all(testFaxIdCombinations.map(async faxIds => {
      // WHEN
      const { body: faxesMetadata } = await faxServicesAPI.getFaxesMetadata({
        faxIds,
        headers: { 'service-key': inboundServiceKey }
      });

      // THEN
      expect(faxesMetadata).to.deep.include({
        fax_id: invalidFaxId,
        error_message: 'Invalid Fax ID format.'
      });
      testFaxIds.forEach(faxId => {
        const testFaxMetadata = faxesMetadata.find(fax => fax.fax_id === faxId);
        if (!testFaxMetadata) throw new Error(`Response does not include metadata for ${faxId} fax_id`);
        expect(testFaxMetadata, `Wrong metadata returned for ${faxId} fax_id`).to.not.have.property('error_message');
      });
    }));
  });

  it(`C51744 > should return correct error message for fax_ids that don't exist `, async function () {
    this.test.testRailIds = ['51744'];
    // GIVEN
    const nonExistentFaxId = '11111111-2222-3333-4444-555555555551';

    const receivedFaxesResponse = await faxServicesAPI.getReceivedFaxes();
    const receivedFaxId1 = sample(receivedFaxesResponse.body.faxes).fax_id;
    const receivedFaxId2 = sample(receivedFaxesResponse.body.faxes).fax_id;
    const testFaxIds = [];
    testFaxIds.push(receivedFaxId1,receivedFaxId2)

    const testFaxIdCombinations = [
      [...testFaxIds, nonExistentFaxId],
      [nonExistentFaxId, ...testFaxIds],
      [testFaxIds[0], nonExistentFaxId, testFaxIds[1]]
    ];

    await Promise.all(testFaxIdCombinations.map(async faxIds => {
      // WHEN
      const { body: faxesMetadata } = await faxServicesAPI.getFaxesMetadata({
        faxIds,
        headers: { 'service-key': inboundServiceKey }
      });

      // THEN
      expect(faxesMetadata).to.deep.include({
        fax_id: nonExistentFaxId,
        error_message: 'Fax ID not found.'
      });
      testFaxIds.forEach(faxId => {
        const testFaxMetadata = faxesMetadata.find(fax => fax.fax_id === faxId);
        if (!testFaxMetadata) throw new Error(`Response does not include metadata for ${faxId} fax_id`);
        expect(testFaxMetadata, `Wrong metadata returned for ${faxId} fax_id`).to.not.have.property('error_message');
      });
    }));
  });

  it('C51271 > if metadata is requested for more than 100 faxes ', async function () {
    this.test.testRailIds = ['51271'];

    // GIVEN
    const amount = 101;
    const testFaxIds = new Array(amount).fill('11111111-2222-3333-4444-555555555555');

    // WHEN
    const { status, headers, response } = await faxServicesAPI.getFaxesMetadata({ faxIds: testFaxIds, allowErrors: true });

    // THEN
    addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
    this.test.response = response;
    expect(status, 'Response status code is incorrect').to.equal(200);
    expect(headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
  });

  context('should return 400 "Bad Request" error response ', () => {
    it('C51743 > if requested fax_ids list is empty', async function () {
      this.test.testRailIds = ['51743'];

      // GIVEN
      const testFaxIds = [];
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: 'fax_ids',
        developer_message: 'fax_ids value [[]] is invalid',
        user_message: 'fax_ids value [[]] is invalid'
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getFaxesMetadata({ faxIds: testFaxIds, allowErrors: true });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(400);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });
  });

  it('C51319 > should return an error if sent fax is retrieved with inbound service key ', async function () {
        this.test.testRailIds = ['51319'];

        // GIVEN
        const sentFaxResponse = await faxServicesAPI.getSentFaxes({});
        const sampleSentFax = sample(sentFaxResponse.body.faxes).fax_id;

        const sampleFaxId = [ sampleSentFax ];
        const expectedError =  [{
          fax_id: sampleSentFax,
          error_message: 'Fax ID not found.'
        }];

        // WHEN
        const response = await faxServicesAPI.getFaxesMetadata({
          faxIds: sampleFaxId,
          headers: { 'service-key': inboundServiceKey }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.body).to.deep.equal(expectedError);
      });

  it('C51321 > should return an error if received fax is retrieved with outbound service key ', async function () {
    this.test.testRailIds = ['51321'];

    // GIVEN
    const receivedFaxResponse = await faxServicesAPI.getReceivedFaxes({});
    const sampleReceivedFax = sample(receivedFaxResponse.body.faxes).fax_id;

    const sampleFaxId = [ sampleReceivedFax ];
    const expectedError =  [{
      fax_id: sampleReceivedFax,
      error_message: 'Fax ID not found.'
    }];

    // WHEN
    const response = await faxServicesAPI.getFaxesMetadata({
      faxIds: sampleFaxId,
      headers: { 'service-key': FAX_USER.outbound_servicekey }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.body).to.deep.equal(expectedError);
  });

  describe('Headers tests ', () => {
    it(`C51327 > should return the same 'transaction-id' that passed in request`, async function () {
      this.test.testRailIds = ['51327'];

      // GIVEN
      const additionalHeaders = {
        'transaction-id': faker.random.uuid()
      };
      const receivedFaxesResponse = await faxServicesAPI.getReceivedFaxes();
      const receivedFaxId1 = sample(receivedFaxesResponse.body.faxes).fax_id;
      const receivedFaxId2 = sample(receivedFaxesResponse.body.faxes).fax_id;
      const testFaxIds = [];
      testFaxIds.push(receivedFaxId1,receivedFaxId2)

      // WHEN
      const faxesMetadata = await faxServicesAPI.getFaxesMetadata({
        faxIds: testFaxIds,
        headers: { 'service-key': inboundServiceKey, ...additionalHeaders }
      });
      const responseHeaders = faxesMetadata.headers;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseHeaders) });
      this.test.response = responseHeaders;
      expect(faxesMetadata.status, 'Response status code is incorrect').to.equal(200);
      expect(responseHeaders, 'Headers do not contain transaction-id').to.contain.keys('transaction-id');
      expect(responseHeaders['transaction-id']).to.equal(additionalHeaders['transaction-id']);
    });

    context('x-correlation-id', () => {
      it(`C51325 > should return the same 'x-correlation-id' that passed in request`, async function () {
      this.test.testRailIds = ['51325'];

      // GIVEN
      const additionalHeaders = {
        'x-correlation-id': '1234567890'
      };
        const receivedFaxesResponse = await faxServicesAPI.getReceivedFaxes();
        const receivedFaxId1 = sample(receivedFaxesResponse.body.faxes).fax_id;
        const receivedFaxId2 = sample(receivedFaxesResponse.body.faxes).fax_id;
        const testFaxIds = [];
        testFaxIds.push(receivedFaxId1,receivedFaxId2)

      // WHEN
      const faxesMetadata = await faxServicesAPI.getFaxesMetadata({
        faxIds: testFaxIds,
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

      it(`C51324 > should return 'x-correlation-id' generated by API`, async function () {
      this.test.testRailIds = ['51324'];

      // GIVEN
        const receivedFaxesResponse = await faxServicesAPI.getReceivedFaxes();
        const receivedFaxId1 = sample(receivedFaxesResponse.body.faxes).fax_id;
        const receivedFaxId2 = sample(receivedFaxesResponse.body.faxes).fax_id;
        const testFaxIds = [];
        testFaxIds.push(receivedFaxId1,receivedFaxId2)

      // WHEN
      const faxesMetadata = await faxServicesAPI.getFaxesMetadata({
        faxIds: testFaxIds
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
  });

  it('C51333 > should receive 403 "Forbidden" error response using invalid API token ', async function () {
        this.test.testRailIds = ['51333'];

      // GIVEN
      const expectedError = [{
        error_code: 'Forbidden'
      }];

      // WHEN
      const response = await faxServicesAPI.getFaxesMetadata({
        headers: { Authorization: 'Bearer invalidToken' },
        faxIds: '11111111-2222-3333-4444-555555555555',
        authorized: false,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(403);
      expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

  it('C51326 > should receive 403 "Forbidden" error response using empty API token ', async function () {
    this.test.testRailIds = ['51326'];

    // GIVEN
    const expectedError = [{
      error_code: 'Forbidden'
    }];

    // WHEN
    const response = await faxServicesAPI.getFaxesMetadata({
      headers: { Authorization: '' },
      faxIds: '11111111-2222-3333-4444-555555555555',
      authorized: false,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.response.body.errors).to.deep.equal(expectedError);
  });

  it('C51742 > should receive 403 "Forbidden" error response using empty service key ', async function () {
    this.test.testRailIds = ['51742'];

    // GIVEN
    const faxIds = ['11111111-2222-3333-4444-555555555555'];
    const expectedError = [{
      error_code: 'BAD_REQUEST',
      developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
      user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
    }];

    // WHEN
    const response = await faxServicesAPI.getFaxesMetadata({
      faxIds,
      headers: { 'service-key': '' },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(400);
    expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.response.body.errors).to.deep.equal(expectedError);
  });

  it('C51323 > should receive 403 "Forbidden" error response using invalid service key ', async function () {
    this.test.testRailIds = ['51323'];

    // GIVEN
    const serviceKey = 'invalid';
    const faxIds = ['11111111-2222-3333-4444-555555555555'];
    const expectedError = [{
      error_code: 'FORBIDDEN',
      developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
      user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
    }];

    // WHEN
    const response = await faxServicesAPI.getFaxesMetadata({
      faxIds,
      headers: { 'service-key': serviceKey },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.response.body.errors).to.deep.equal(expectedError);
  });

  it('C51331 > should receive 403 "Forbidden" error response using empty subscription id ', async function () {
    this.test.testRailIds = ['51331'];

    // GIVEN
    const faxIds = ['11111111-2222-3333-4444-555555555555'];
    const expectedError = [{
      error_code: 'BAD_REQUEST',
      developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
      user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
    }];

    // WHEN
    const response = await faxServicesAPI.getFaxesMetadata({
      faxIds,
      headers: { 'subscription-id': '' },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(400);
    expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.response.body.errors).to.deep.equal(expectedError);
  });

  it('C60771 > should receive 403 "Forbidden" error response using invalid subscription id ', async function () {
    this.test.testRailIds = ['60771'];

    // GIVEN
    const faxIds = ['11111111-2222-3333-4444-555555555555'];
    const subscriptionID = 'invalid';
    const expectedError = [{
      error_code: 'FORBIDDEN',
      developer_message: `Subscription id ${subscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
      user_message: `Subscription id ${subscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
    }];

    // WHEN
    const response = await faxServicesAPI.getFaxesMetadata({
      faxIds,
      headers: { 'subscription-id': subscriptionID },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(403);
    expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.response.body.errors).to.deep.equal(expectedError);
  });

  it('C60770 > should return an error if metadata is requested for inbound faxes with outbound subscription-id ', async function () {
    this.test.testRailIds = ['60770'];

    // GIVEN
    const receivedFaxesResponse = await faxServicesAPI.getReceivedFaxes();
    const receivedFaxId1 = sample(receivedFaxesResponse.body.faxes).fax_id;
    const receivedFaxId2 = sample(receivedFaxesResponse.body.faxes).fax_id;
    const testFaxIds = [];
    testFaxIds.push(receivedFaxId1,receivedFaxId2);

    // WHEN
    const response = await faxServicesAPI.getFaxesMetadata({
      faxIds: testFaxIds,
      headers: { 'subscription-id': FAX_USER.outbound_subscription_id }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    response.body.forEach(faxID => expect(faxID.error_message).to.equal('Fax ID not found.'));
    });

  it('C60769 > should return an error if metadata is requested for outbound faxes with inbound subscription-id ', async function () {
    this.test.testRailIds = ['60769'];

    // GIVEN
    const sentFaxesResponse = await faxServicesAPI.getSentFaxes();
    const sentFaxId1 = sample(sentFaxesResponse.body.faxes).fax_id;
    const sentFaxId2 = sample(sentFaxesResponse.body.faxes).fax_id;
    const testFaxIds = [];
    testFaxIds.push(sentFaxId1,sentFaxId2);

    // WHEN
    const response = await faxServicesAPI.getFaxesMetadata({
      faxIds: testFaxIds,
      headers: { 'subscription-id': FAX_USER.inbound_subscription_id }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    response.body.forEach(faxID => expect(faxID.error_message).to.equal('Fax ID not found.'));
  });

  it('C60770 > should return an error if metadata is requested for inbound faxes with outbound subscription-id ', async function () {
    this.test.testRailIds = ['60770'];

    // GIVEN
    const receivedFaxesResponse = await faxServicesAPI.getReceivedFaxes();
    const receivedFaxId1 = sample(receivedFaxesResponse.body.faxes).fax_id;
    const receivedFaxId2 = sample(receivedFaxesResponse.body.faxes).fax_id;
    const testFaxIds = [];
    testFaxIds.push(receivedFaxId1,receivedFaxId2);

    // WHEN
    const response = await faxServicesAPI.getFaxesMetadata({
      faxIds: testFaxIds,
      headers: { 'subscription-id': FAX_USER.outbound_subscription_id }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    response.body.forEach(faxID => expect(faxID.error_message).to.equal('Fax ID not found.'));
    });

  context('Different file types ', () => {
    it('C61057 > should retrieve sent fax metadata with multiple files of same type', async function() {
      this.test.testRailIds = ['61057'];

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
        files,
        payloadOptions: { customTSID: 'tsid' }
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

      const responseMetadata = await faxServicesAPI.getFaxesMetadata({ faxIds: [ sentFaxID ] })

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseMetadata) });
      this.test.response = responseMetadata;
      expect(responseMetadata.status, 'Response status code is incorrect').to.equal(200);
      expect(responseMetadata.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(responseMetadata.body[0].fax_id).to.equal(sentFaxID);
      expect(responseMetadata.body[0].pages).to.equal(4);
      expect(responseMetadata.body).to.be.jsonSchema(outboundFaxesMetadata);
    });

    it('C61058 > should retrieve received fax metadata with multiple files of different type', async function() {
      this.test.testRailIds = ['61058'];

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
        files,
        payloadOptions: { customTSID: 'tsid' }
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
        expect(
          body.faxes[0].fax_id,
          `Sent fax didn't appear in received`
        ).to.be.a.uuid();
        return body.faxes[0].fax_id;
      }, 100000, 10000);

      const responseMetadata = await faxServicesAPI.getFaxesMetadata({
        faxIds: [receivedFaxID],
        headers: { 'service-key': inboundServiceKey }
      })

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseMetadata) });
      this.test.response = responseMetadata;
      expect(responseMetadata.status, 'Response status code is incorrect').to.equal(200);
      expect(responseMetadata.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(responseMetadata.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(responseMetadata.body[0].fax_id).to.equal(receivedFaxID);
      expect(responseMetadata.body[0].pages).to.equal(4);
      expect(responseMetadata.body).to.be.jsonSchema(inboundFaxesMetadata);
    });
  });

  it('C53163 > should not return data if faxes metadata is requested by another user', async function () {
    this.test.testRailIds = ['53163'];
    if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');
    if (!config.get('apis.jwt.access_token2')) skip(this, 'Skipped because tenant B token is not available');

    // GIVEN
    // find inbound faxes:
    const { body: { faxes } } = await faxServicesAPI.getReceivedFaxes({});
    const faxId1 = sample(faxes).fax_id;
    const faxId2 = sample(faxes).fax_id;
    const testFaxIds = [];
    testFaxIds.push(faxId1,faxId2);

    // WHEN
    const anotherUserToken = config.get('apis.jwt.access_token2');
    const response = await faxServicesAPI.getFaxesMetadata({
      faxIds: testFaxIds,
      headers: { Authorization: `Bearer ${anotherUserToken}`,
        'service-key': FAX_USER2.inbound_servicekey },
      allowErrors: true
    })

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers).to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id']).to.be.a.uuid();
    testFaxIds.forEach(faxId => {
      const testFaxMetadata = response.body.find(fax => fax.fax_id === faxId);
      if (!testFaxMetadata) throw new Error(`Response does not include metadata for ${faxId} fax_id`);
      expect(testFaxMetadata, `Wrong metadata returned for ${faxId} fax_id`).to.have.property('error_message');
      expect(testFaxMetadata.error_message).to.equal('Fax ID not found.');
    });

  });

  it('C68075 > should receive 400 "Bad Request" error response if request body is empty ', async function () {
    this.test.testRailIds = ['68075'];

    // GIVEN
    const expectedError = [{
      error_code: 'REQUEST_BODY_IS_EMPTY',
      element_name: 'n/a',
      developer_message: 'Request body is empty: fax_ids',
      user_message: 'Request body is empty'
    }];

    // WHEN
    const response = await request({
      method: 'POST',
      url: URL + endpoints.faxServices.faxesMetadata,
      headers: {  ...await FaxServicesAPI.getAuthHeader(),
        'service-key': inboundServiceKey },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(400);
    expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.response.body.errors).to.deep.equal(expectedError);
  });
});