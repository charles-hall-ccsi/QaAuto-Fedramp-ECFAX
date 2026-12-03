// utils:
const moment = require('moment-timezone');
const { expect, config, addContext, lodash: { sample }, faker } = require('../../../helpers/common_libs');
const { obfuscateSensitiveData, skip } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');

const faxServicesAPI = new FaxServicesAPI();
const { getSingleFax, updateTags } = require('../../../helpers/services/fstorApi');

// validation schemas:
const receivedFaxesSchema = require('../../../schemas/receivedFaxes');
const errorsSchema = require('../../../schemas/errors');

// config constants:
const FAX_USER = config.get('account_details');

describe('GET /faxes/received @regression @reg3 ', () => {
  const endpoint = 'GET /faxes/received';

  it('C44277 > should contain correct faxes data', async function () {
    this.test.testRailIds = ['44277'];
    if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

    // GIVEN
    const receivedFaxResponse = await faxServicesAPI.getReceivedFaxes({});
    const sampleReceivedFax = sample(receivedFaxResponse.body.faxes);

    // WHEN
    const getSingleFaxResponse = await getSingleFax({ faxId: sampleReceivedFax.fax_id });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(receivedFaxResponse) });
    this.test.response = receivedFaxResponse;
    expect(receivedFaxResponse.status, 'Response status code is incorrect').to.equal(200);
    expect(receivedFaxResponse.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(receivedFaxResponse.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
    expect(receivedFaxResponse.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
    expect(sampleReceivedFax).to.deep.equal({
      fax_id: getSingleFaxResponse.body.repository_id,
      size: getSingleFaxResponse.body.file_size,
      duration: getSingleFaxResponse.body.duration,
      pages: getSingleFaxResponse.body.pages,
      image_downloaded: getSingleFaxResponse.body.is_read,
      fax_status: getSingleFaxResponse.body.repository_status,
      completed_timestamp: getSingleFaxResponse.body.completed_timestamp.replace('Z', '+0000'),
    ...((getSingleFaxResponse.body.originating_fax_number !== null) ? { originating_fax_number: getSingleFaxResponse.body.originating_fax_number } : {}),
    ...((getSingleFaxResponse.body.originating_fax_tsid !== null) ? { originating_fax_tsid: getSingleFaxResponse.body.originating_fax_tsid } : {})
    });
  });

  it('C44277 > should contain correct faxes data (without FSTOR validation) @smoke @prod', async function () {
    this.test.testRailIds = ['44277'];

    // WHEN
    const receivedFaxResponse = await faxServicesAPI.getReceivedFaxes({});
    const receivedFaxesBody = receivedFaxResponse.body.faxes;
    const sampleReceivedFax = receivedFaxesBody.find(f => f.size > 0) || sample(receivedFaxesBody);

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(receivedFaxResponse) });
    this.test.response = receivedFaxResponse;
    expect(receivedFaxResponse.status, 'Response status code is incorrect').to.equal(200);
    expect(receivedFaxResponse.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(receivedFaxResponse.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
    expect(receivedFaxResponse.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
    expect(receivedFaxesBody).to.be.jsonSchema(receivedFaxesSchema);
    expect(sampleReceivedFax.size).to.not.equal(0);
    expect(sampleReceivedFax.pages).to.not.equal(0);
  });

  describe('Search Criteria tests', () => {
    it(`C44286 > should return only faxes with certain 'originating_fax_number' `, async function () {
      this.test.testRailIds = ['44286'];

      // GIVEN
      const sampleOriginatingFaxNumber = await faxServicesAPI.getReceivedFaxes({})
          .then(res => sample(res.body.faxes).originating_fax_number);
      const requestParams = {
        originating_fax_number: sampleOriginatingFaxNumber
      };

      // WHEN
      const receivedFaxes = await faxServicesAPI.getReceivedFaxes({ parameters: requestParams })
      const receivedFaxesBody = receivedFaxes.body.faxes;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(receivedFaxes) });
      this.test.response = receivedFaxes;
      expect(receivedFaxes.status, 'Response status code is incorrect').to.equal(200);
      expect(receivedFaxes.headers).to.contain.keys('x-correlation-id');
      expect(receivedFaxes.headers['x-correlation-id']).to.be.a.uuid();
      expect(receivedFaxesBody, `Received faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      expect(receivedFaxesBody).to.be.jsonSchema(receivedFaxesSchema);
      receivedFaxesBody.forEach(fax => {
        expect(fax, fax.fax_id).to.include(requestParams);
      });
    });

    it(`C44287 > should return only faxes with amount of pages equal or more than 'min_pages' `, async function () {
      this.test.testRailIds = ['44287'];

      // GIVEN
      const requestParams = {
        min_pages: 2
      };

      // WHEN
      const receivedFaxes = await faxServicesAPI.getReceivedFaxes({ parameters: requestParams })
      const receivedFaxesBody = receivedFaxes.body.faxes;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(receivedFaxes) });
      this.test.response = receivedFaxes;
      expect(receivedFaxes.status, 'Response status code is incorrect').to.equal(200);
      expect(receivedFaxes.headers).to.contain.keys('x-correlation-id');
      expect(receivedFaxes.headers['x-correlation-id']).to.be.a.uuid();
      expect(receivedFaxesBody, `Received faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      expect(receivedFaxesBody).to.be.jsonSchema(receivedFaxesSchema);
      receivedFaxesBody.forEach(fax => {
        expect(fax.pages, `Filter by 'min_pages' parameter works incorrectly`).to.be.at.least(requestParams.min_pages);
      });
    });

    it(`C44288 > should return only faxes with amount of pages equal or less than 'max_pages' `, async function () {
      this.test.testRailIds = ['44288'];

      // GIVEN
      const requestParams = {
        max_pages: 2
      };

      // WHEN
      const receivedFaxes = await faxServicesAPI.getReceivedFaxes({ parameters: requestParams })
      const receivedFaxesBody = receivedFaxes.body.faxes;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(receivedFaxes) });
      this.test.response = receivedFaxes;
      expect(receivedFaxes.status, 'Response status code is incorrect').to.equal(200);
      expect(receivedFaxes.headers).to.contain.keys('x-correlation-id');
      expect(receivedFaxes.headers['x-correlation-id']).to.be.a.uuid();
      expect(receivedFaxesBody, `Received faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      expect(receivedFaxesBody).to.be.jsonSchema(receivedFaxesSchema);
      receivedFaxesBody.forEach(fax => {
        expect(fax.pages,`Filter by 'max_pages' parameter works incorrectly`).to.be.below(requestParams.max_pages + 1);
      });
    });

    it(`C44289 > should return only faxes completed after 'min_completed_timestamp' `, async function () {
      this.test.testRailIds = ['44289'];

      // GIVEN
      const requestParams = {
        min_completed_timestamp: moment().subtract(2, 'days').format('YYYY-MM-DDTHH:mm:ssZ')
      };

      // WHEN
      const receivedFaxes = await faxServicesAPI.getReceivedFaxes({ parameters: requestParams })
      const receivedFaxesBody = receivedFaxes.body.faxes;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(receivedFaxes) });
      this.test.response = receivedFaxes;
      expect(receivedFaxes.status, 'Response status code is incorrect').to.equal(200);
      expect(receivedFaxes.headers).to.contain.keys('x-correlation-id');
      expect(receivedFaxes.headers['x-correlation-id']).to.be.a.uuid();
      expect(receivedFaxesBody, `Received faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      expect(receivedFaxesBody).to.be.jsonSchema(receivedFaxesSchema);
      receivedFaxesBody.forEach(fax => {
        expect(Date.parse(fax.completed_timestamp),`Filter by 'min_completed_timestamp' parameter works incorrectly`).to.be.at.least(Date.parse(requestParams.min_completed_timestamp));
      });
    });

    it(`C44290 > should return only faxes completed before 'max_completed_timestamp' `, async function () {
      this.test.testRailIds = ['44290'];

      // GIVEN
      const requestParams = {
        // Use a recent cutoff: faxes older than the retention window age out, so a far-past cutoff
        // returns nothing when the suite hasn't run for a while.
        // Include the UTC offset so the API doesn't read local time as UTC (same format as the min_completed_timestamp test).
        max_completed_timestamp: moment().subtract(5, 'minutes').format('YYYY-MM-DDTHH:mm:ssZ')
      };

      // WHEN
      const receivedFaxes = await faxServicesAPI.getReceivedFaxes({
        parameters: requestParams
      })
      const receivedFaxesBody = receivedFaxes.body.faxes;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(receivedFaxes) });
      this.test.response = receivedFaxes;
      expect(receivedFaxes.status, 'Response status code is incorrect').to.equal(200);
      expect(receivedFaxes.headers).to.contain.keys('x-correlation-id');
      expect(receivedFaxes.headers['x-correlation-id']).to.be.a.uuid();
      expect(receivedFaxesBody).to.be.jsonSchema(receivedFaxesSchema);
      expect(receivedFaxesBody, `Received faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      receivedFaxesBody.forEach(fax => {
        expect(Date.parse(fax.completed_timestamp),`Filter by 'max_completed_timestamp' parameter works incorrectly`).to.be.below(Date.parse(requestParams.max_completed_timestamp));
      });
    });

    context('C44291 > should return only faxes with ', async () => {
      [
        { state: 'already', downloaded: true },
        { state: 'not yet', downloaded: false }
      ].forEach(({ state, downloaded }) => {
        it(`${state} downloaded image`, async function () {
        this.test.testRailIds = ['44291'];

        // GIVEN
        const requestParams = {
          image_downloaded: downloaded
        };

        // WHEN
        const receivedFaxes = await faxServicesAPI.getReceivedFaxes({ parameters: requestParams })
        const receivedFaxesBody = receivedFaxes.body.faxes;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(receivedFaxes) });
        this.test.response = receivedFaxes;
        expect(receivedFaxes.status, 'Response status code is incorrect').to.equal(200);
        expect(receivedFaxes.headers).to.contain.keys('x-correlation-id');
        expect(receivedFaxes.headers['x-correlation-id']).to.be.a.uuid();
        expect(receivedFaxesBody).to.be.jsonSchema(receivedFaxesSchema);
          expect(receivedFaxesBody, `Received faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
        receivedFaxesBody.forEach(fax => {
          expect(fax.image_downloaded, `Filter by 'image_downloaded' parameter works incorrectly`).to.equal(requestParams.image_downloaded);
        });
      });
      });
    });

    it(`C44292 > should return only faxes with certain 'search_text'`, async function () {
      this.test.testRailIds = ['44292'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

      // GIVEN
      const sampleReceivedFaxId = await faxServicesAPI.getReceivedFaxes({})
        .then(res => sample(res.body.faxes).fax_id);
      const searchText = `tag_${new Date().getTime()}`;
      await updateTags({ faxId: sampleReceivedFaxId, tagsArr: [searchText] });
      const requestParams = {
        search_text: searchText
      };

      // WHEN
      const receivedFaxes = await faxServicesAPI.getReceivedFaxes({ parameters: requestParams });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(receivedFaxes) });
      this.test.response = receivedFaxes;
      expect(receivedFaxes.status, 'Response status code is incorrect').to.equal(200);
      expect(receivedFaxes.headers).to.contain.keys('x-correlation-id');
      expect(receivedFaxes.headers['x-correlation-id']).to.be.a.uuid();
      expect(receivedFaxes.body.faxes, `Received faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      expect(receivedFaxes.body.faxes).to.be.jsonSchema(receivedFaxesSchema);
      expect(receivedFaxes.body.faxes).to.have.lengthOf(1);
      expect(receivedFaxes.body.faxes[0]).to.include({ fax_id: sampleReceivedFaxId });
    });
 });

  describe('Headers tests', () => {
    it('C53332 > should contain correct faxes data with inbound service key @smoke @prod', async function () {
      this.test.testRailIds = ['53332'];

      // WHEN
      const receivedFaxResponse = await faxServicesAPI.getReceivedFaxes({});
      const receivedFaxesBody = receivedFaxResponse.body.faxes;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(receivedFaxResponse) });
      this.test.response = receivedFaxResponse;
      expect(receivedFaxResponse.status, 'Response status code is incorrect').to.equal(200);
      expect(receivedFaxResponse.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(receivedFaxResponse.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(receivedFaxesBody).to.be.jsonSchema(receivedFaxesSchema);
    });

    it('C53333 > should contain correct faxes data with inbound subscription id @smoke @prod', async function () {
      this.test.testRailIds = ['53333'];

      // WHEN
      const receivedFaxResponse = await faxServicesAPI.getReceivedFaxes({
        headers: { 'subscription-id': FAX_USER.inbound_subscription_id }
      });
      const receivedFaxesBody = receivedFaxResponse.body.faxes;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(receivedFaxResponse) });
      this.test.response = receivedFaxResponse;
      expect(receivedFaxResponse.status, 'Response status code is incorrect').to.equal(200);
      expect(receivedFaxResponse.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(receivedFaxResponse.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(receivedFaxesBody).to.be.jsonSchema(receivedFaxesSchema);
    });

    context('pagination-offset ', () => {
      const expectedDefaultPaginationOffset = 0;

      it(`C44309 > default value should be ${expectedDefaultPaginationOffset}`, async function () {
        this.test.testRailIds = ['44309'];

        // GIVEN
        const additionalHeaders = {
          'pagination-offset': expectedDefaultPaginationOffset
        };

        // WHEN
        const [
          withPaginationOffsetResponse,
          withoutPaginationOffsetResponse
        ] = await Promise.all([
          faxServicesAPI.getReceivedFaxes({ additionalHeaders }),
          faxServicesAPI.getReceivedFaxes({})
        ]);

        const receivedFaxIdsWithPaginationOffsetSet = withPaginationOffsetResponse.body.faxes.map(fax => fax.fax_id);
        addContext(this, { title: `fax_ids returned by GET /faxes/received with pagination-offset=${expectedDefaultPaginationOffset}`, value: obfuscateSensitiveData(withPaginationOffsetResponse) });
        const receivedFaxIdsWithoutPaginationOffsetSet = withoutPaginationOffsetResponse.body.faxes.map(fax => fax.fax_id);
        addContext(this, { title: `fax_ids returned by GET /faxes/received without pagination-offset`, value: obfuscateSensitiveData(withoutPaginationOffsetResponse) });

        // THEN
        this.test.response = withoutPaginationOffsetResponse;
        expect(withPaginationOffsetResponse.status, 'Response status code is incorrect').to.equal(200);
        expect(withPaginationOffsetResponse.headers).to.contain.keys('x-correlation-id');
        expect(withPaginationOffsetResponse.headers['x-correlation-id']).to.be.a.uuid();
        expect(withoutPaginationOffsetResponse.body.first_record).to.be.equal(1);
        expect(receivedFaxIdsWithPaginationOffsetSet,
          `Default value of 'pagination-offset' is not equal '${expectedDefaultPaginationOffset}'`
        ).to.deep.equal(receivedFaxIdsWithoutPaginationOffsetSet);
      });

      it(`C44310 > return faxes should be in accordance with passed in 'pagination-offset'`, async function () {
        this.test.testRailIds = ['44310'];
        // GIVEN
        const offsetDiff = 2;
        const additionalHeaders1 = {
          'pagination-offset': 1
        };
        const additionalHeaders2 = {
          'pagination-offset': additionalHeaders1['pagination-offset'] + offsetDiff
        };

        // WHEN
        const [
          receivedFaxIds1,
          receivedFaxIds2
        ] = await Promise.all([
          faxServicesAPI.getReceivedFaxes({
            additionalHeaders: additionalHeaders1 }).then(res => res.body.faxes.map(fax => fax.fax_id)),
          faxServicesAPI.getReceivedFaxes({
            additionalHeaders: additionalHeaders2 }).then(res => res.body.faxes.map(fax => fax.fax_id))
        ]);

        // THEN
        this.test.response = receivedFaxIds1;
        expect(
          receivedFaxIds1[offsetDiff],
          `wrong offset is being used`
        ).to.equal(receivedFaxIds2[0]);
      });
    });

    context('pagination-limit ', () => {
      const expectedDefaultPaginationLimit = 100;

      it(`C44311 > default value should be ${expectedDefaultPaginationLimit}`, async function () {
        this.test.testRailIds = ['44311'];

        // GIVEN
        const additionalHeaders = {
          'pagination-limit': expectedDefaultPaginationLimit
        };

        // WHEN
        const getReceivedFaxesWithPaginationLimitSet = await faxServicesAPI.getReceivedFaxes({ additionalHeaders })
        const amountOfReceivedFaxesWithPaginationLimitSet = getReceivedFaxesWithPaginationLimitSet.body.faxes.length;
        const getReceivedFaxesWithoutPaginationLimitSet = await faxServicesAPI.getReceivedFaxes({});
        const amountOfReceivedFaxesWithoutPaginationLimitSet = getReceivedFaxesWithoutPaginationLimitSet.body.faxes.length;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getReceivedFaxesWithPaginationLimitSet) });
        this.test.response = getReceivedFaxesWithPaginationLimitSet;
        expect(getReceivedFaxesWithPaginationLimitSet.status, 'Response status code is incorrect').to.equal(200);
        expect(getReceivedFaxesWithPaginationLimitSet.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(getReceivedFaxesWithPaginationLimitSet.headers['x-correlation-id']).to.be.a.uuid();
        expect(getReceivedFaxesWithoutPaginationLimitSet.status, 'Response status code is incorrect').to.equal(200);
        expect(getReceivedFaxesWithoutPaginationLimitSet.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(getReceivedFaxesWithoutPaginationLimitSet.headers['x-correlation-id']).to.be.a.uuid();
        expect(
          amountOfReceivedFaxesWithPaginationLimitSet,
          `Default value of 'pagination-limit' is not equal '${expectedDefaultPaginationLimit}'`
        ).to.deep.equal(amountOfReceivedFaxesWithoutPaginationLimitSet);
      });

      it(`C44312 > return faxes amount should be in accordance with passed in 'pagination-limit'`, async function () {
        this.test.testRailIds = ['44312'];

        // GIVEN
        const expectedAmountOfReturnedFaxes = 3;
        const additionalHeaders = {
          'pagination-limit': expectedAmountOfReturnedFaxes
        };

        // WHEN
        const getReceivedFaxesResponse = await faxServicesAPI.getReceivedFaxes({ additionalHeaders });
        const amountOfReceivedFaxesWithPaginationLimitSet = getReceivedFaxesResponse.body.faxes.length;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getReceivedFaxesResponse) });
        this.test.response = getReceivedFaxesResponse;
        expect(getReceivedFaxesResponse.status, 'Response status code is incorrect').to.equal(200);
        expect(getReceivedFaxesResponse.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(getReceivedFaxesResponse.headers['x-correlation-id']).to.be.a.uuid();
        expect(
          amountOfReceivedFaxesWithPaginationLimitSet,
          `wrong pagination limit is being used`
        ).to.be.lessThan(expectedAmountOfReturnedFaxes+1);
      });
    });

    it(`C44313 > should return the same 'transaction-id' that passed in request `, async function () {
        this.test.testRailIds = ['44313'];

        // GIVEN
        const additionalHeaders = {
          'transaction-id': faker.random.uuid()
        };

        // WHEN
        const getReceivedFaxesResponse = await faxServicesAPI.getReceivedFaxes({ additionalHeaders });
        const responseHeaders = getReceivedFaxesResponse.headers;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseHeaders) });
        this.test.response = responseHeaders;
        expect(getReceivedFaxesResponse.status, 'Response status code is incorrect').to.equal(200);
        expect(responseHeaders, 'Headers do not contain transaction-id').to.contain.keys('transaction-id');
        expect(responseHeaders['transaction-id']).to.equal(additionalHeaders['transaction-id']);
      });

    context('x-correlation-id ', () => {
      it(`C51356 > should return the same 'x-correlation-id' that passed in request`, async function () {
        this.test.testRailIds = ['51356'];

        // GIVEN
        const additionalHeaders = {
          'x-correlation-id': faker.random.uuid()
        };

        // WHEN
        const getReceivedFaxesResponse = await faxServicesAPI.getReceivedFaxes({ additionalHeaders });
        const responseHeaders = getReceivedFaxesResponse.headers;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseHeaders) });
        this.test.response = responseHeaders;
        expect(getReceivedFaxesResponse.status, 'Response status code is incorrect').to.equal(200);
        expect(
            responseHeaders,
            `wrong headers are returned`
        ).to.include(additionalHeaders);
        expect(responseHeaders, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(responseHeaders, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
      });

      it(`C44314 > should return 'x-correlation-id' generated by API`, async function () {
        this.test.testRailIds = ['44314'];

        // WHEN
        const getReceivedFaxesResponse = await faxServicesAPI.getReceivedFaxes({});
        const responseHeaders = getReceivedFaxesResponse.headers;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseHeaders) });
        this.test.response = responseHeaders;
        expect(getReceivedFaxesResponse.status, 'Response status code is incorrect').to.equal(200);
        expect(responseHeaders, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
        expect(responseHeaders, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(responseHeaders['x-correlation-id']).to.be.a.uuid();
      });
    });
  });

  it('C44280 > should receive 403 "Forbidden" error response using invalid API token ', async function () {
    this.test.testRailIds = ['44280'];

      // GIVEN
      const expectedError = [{
        error_code: 'Forbidden'
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getReceivedFaxes({
        headers: { Authorization: 'Bearer invalid' },
        authorized: false,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(response.headers, 'Headers contain do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body.errors).to.deep.equal(expectedError);
      });

  it('C44281 > should receive 403 "Forbidden" error response using empty API token ', async function () {
    this.test.testRailIds = ['44281'];

    // GIVEN
    const expectedError = [{
      error_code: 'Forbidden'
    }];

    // WHEN
    const { status, response } = await faxServicesAPI.getReceivedFaxes({
      headers: { Authorization: '' },
      authorized: false,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(status, 'Response status code is incorrect').to.equal(403);
    expect(response.headers, 'Headers contain do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id']).to.be.a.uuid();
    expect(response.body.errors).to.deep.equal(expectedError);
  });

  context('should receive 400 "Bad Request" error response', async () => {
    context('C44279 > if empty value provided for query parameter ', () => {
      [
        'originating_fax_number',
        'destination_fax_number',
        'min_pages',
        'max_pages',
        'min_completed_timestamp',
        'max_completed_timestamp',
        'image_downloaded',
        'search_text'
      ].forEach(queryParameterName => {
        it(`${queryParameterName}=''`, async function () {
          this.test.testRailIds = ['44279'];

          // GIVEN
          const parameters = {};
          parameters[`${queryParameterName}`] = '';

          // WHEN
          const { status, message, response } = await faxServicesAPI.getReceivedFaxes({
            parameters,
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(status, 'Response status code is incorrect').to.equal(400);
          expect(message).to.equal('Bad Request');
          expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id']).to.be.a.uuid();
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
          expect(response.body.errors).to.deep.equal([{
            error_code: 'EMPTY_VALUE',
            element_name: queryParameterName,
            developer_message: `Parameter [${queryParameterName}] is empty.`,
            user_message: 'Parameter is empty.'
          }]);
        });
      });
    });

    it('C44278 > if invalid query parameter is provided ', async function () {
      this.test.testRailIds = ['44278'];

      // GIVEN
      const invalidParameterName = 'invalid_parameter_name';
      const parameters = {};
      parameters[`${invalidParameterName}`] = 'invalid_parameter_value';

      // WHEN
      const { status, message, response } = await faxServicesAPI.getReceivedFaxes({
        parameters,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(400);
      expect(message).to.equal('Bad Request');
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal([{
        error_code: 'INVALID_VALUE',
        element_name: `[${invalidParameterName}]`,
        developer_message: 'Parameter not supported',
        user_message: 'Parameter not supported'
      }]);
    });
  });

  context('should receive 403 "Forbidden" error response ', async () => {
    it('C44282 > using empty service key', async function () {
      this.test.testRailIds = ['44282'];

      // GIVEN
      const expectedError = [{
        error_code: 'BAD_REQUEST',
        developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
        user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getReceivedFaxes({
        headers: { 'service-key': '' },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(400);
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C53337 > using empty subscription id', async function () {
      this.test.testRailIds = ['53337'];

      // GIVEN
      const expectedError = [{
        error_code: 'BAD_REQUEST',
        developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
        user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getReceivedFaxes({
        headers: { 'subscription-id': '' },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(400);
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C49389 > using outbound service key', async function () {
      this.test.testRailIds = ['49389'];

      // GIVEN
      const serviceKey = config.get('account_details.outbound_servicekey');
      const expectedError = [{
        error_code: 'FORBIDDEN',
        developer_message: `Provided service key ${serviceKey} is not for INBOUND services.`,
        user_message: `Provided service key ${serviceKey} is not for INBOUND services.`
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getReceivedFaxes({
        headers: { 'service-key': serviceKey },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C53335 > using outbound subscription id', async function () {
      this.test.testRailIds = ['53335'];

      // GIVEN
      const subscriptionID = config.get('account_details.outbound_subscription_id');
      const expectedError = [{
        error_code: 'FORBIDDEN',
        developer_message: `Provided subscription id ${subscriptionID} is not for INBOUND services.`,
        user_message: `Provided subscription id ${subscriptionID} is not for INBOUND services.`
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getReceivedFaxes({
        headers: { 'subscription-id': subscriptionID },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C53336 > using invalid subscription id', async function () {
      this.test.testRailIds = ['53336'];

      // GIVEN
      const invalidSubscriptionID = 'invalid';
      const expectedError = [{
        error_code: 'FORBIDDEN',
        developer_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
        user_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getReceivedFaxes({
        headers: { 'subscription-id': invalidSubscriptionID },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C44283 > using invalid service key', async function () {
      this.test.testRailIds = ['44283'];

      // GIVEN
      const serviceKey = '1111';
      const expectedError = [{
        error_code: 'FORBIDDEN',
        developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
        user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
      }];

      // WHEN
      const { status, message, response } = await faxServicesAPI.getReceivedFaxes({
        headers: { 'service-key': serviceKey },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(message).to.equal('Forbidden');
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C53334 > not passing service key and subscription id', async function () {
      this.test.testRailIds = ['53334'];

      // GIVEN
      const expectedError = [{
        error_code: 'BAD_REQUEST',
        developer_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.',
        user_message: 'One of [service-key, subscription-id] headers is required to perform the requested actions.'
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getReceivedFaxes({
        headers: await FaxServicesAPI.getAuthHeader(),
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(400);
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });
  });

  it(`C52200 > should return an error if 'max_pages' is less than 'min_pages' in Query Param `, async function () {
    this.test.testRailIds = ['52200'];

    // GIVEN
    const requestParams = {
      min_pages: 5,
      max_pages: 2
    };
    const expectedError = [{
      error_code: 'INVALID_RANGE_VALUES',
      element_name: '[[min_pages, max_pages]]',
      developer_message: 'The value [min_pages] must be less than [max_pages]',
      user_message: 'The value [min_pages] must be less than [max_pages]'
    }];

    // WHEN
    const response = await faxServicesAPI.getReceivedFaxes({ parameters: requestParams, allowErrors: true });

    // THEN
    addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(400);
    expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.header['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.response.body).to.be.jsonSchema(errorsSchema);
    expect(response.response.body.errors).to.deep.equal(expectedError);
  });

  it(`C52201 > should return an error if 'max_completed_timestamp' is earlier than 'min_completed_timestamp' in Query Param `, async function () {
    this.test.testRailIds = ['52201'];

    // GIVEN
    const requestParams = {
      min_completed_timestamp: moment().format(`YYYY-MM-DDTHH:mm:ss`),
      max_completed_timestamp: moment().subtract(10, 'days').format('YYYY-MM-DDTHH:mm:ss'),
    };
    const expectedError = [{
      error_code: 'INVALID_RANGE_VALUES',
      element_name: '[[min_completed_timestamp, max_completed_timestamp]]',
      developer_message: 'The value [min_completed_timestamp] must be less than [max_completed_timestamp]',
      user_message: 'The value [min_completed_timestamp] must be less than [max_completed_timestamp]'
    }];

    // WHEN
    const response = await faxServicesAPI.getReceivedFaxes({
      parameters: requestParams,
      allowErrors: true
    });

    // THEN
    addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(400);
    expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.header['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.response.body).to.be.jsonSchema(errorsSchema);
    expect(response.response.body.errors).to.deep.equal(expectedError);
  });

  context('should return an error if ', async () => {
    [
      {
        elementName: 'min_pages',
        requestParams: {
          min_pages: 'invalid'
        }
      },
      {
        elementName: 'max_pages',
        requestParams: {
          max_pages: 'invalid'
        }
      }
    ].forEach(({ elementName, requestParams }) => {
      it(`C > value for ${elementName} is invalid`, async function () {
        this.test.testRailIds = [''];

        // GIVEN
        const expectedError = [{
          error_code: 'INVALID_VALUE',
          element_name: `${elementName}`,
          developer_message: `Invalid value for parameter [${elementName}]: value [invalid] must be an Integer.`,
          user_message: `${elementName} must be an Integer`
        }];

        // WHEN
        const response = await faxServicesAPI.getReceivedFaxes({
          parameters: requestParams,
          allowErrors: true
        });

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.response.header['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.response.body).to.be.jsonSchema(errorsSchema);
        expect(response.response.body.errors).to.deep.equal(expectedError);
      });
    });
  
    context('should return an error if ', async () => {
      [
        {
          elementName: 'originating_fax_number',
          requestParams: {
            originating_fax_number: 'invalid'
          }
        },
        {
          elementName: 'destination_fax_number',
          requestParams: {
            destination_fax_number: 'invalid'
          }
        }
      ].forEach(({ elementName, requestParams }) => {
        it(`C62525 > value for ${elementName} is invalid`, async function () {
          this.test.testRailIds = ['62525'];

        // GIVEN
        const expectedError = [{
          error_code: 'INVALID_VALUE',
          element_name: `${elementName}`,
          developer_message: `${elementName} value [invalid] is invalid`,
          user_message: `${elementName} value [invalid] is invalid`
        }];

        // WHEN
        const response = await faxServicesAPI.getReceivedFaxes({
          parameters: requestParams,
          allowErrors: true
        });

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.response.header['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.response.body).to.be.jsonSchema(errorsSchema);
        expect(response.response.body.errors).to.deep.equal(expectedError);
        });
      });
    });

    it(`C62525 > should return an error if value for image_downloaded is invalid`, async function () {
      this.test.testRailIds = ['62525'];

      // GIVEN
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: `image_downloaded`,
        developer_message: `Invalid value for parameter [image_downloaded]: value of [image_downloaded] must be boolean.`,
        user_message: `image_downloaded must be boolean`
      }];

      // WHEN
      const response = await faxServicesAPI.getReceivedFaxes({
        parameters: { image_downloaded: 'invalid' },
        allowErrors: true
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.header['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.response.body).to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });
  });

  context('should return an error if ', async () => {
    [
      {
        elementName: 'max_completed_timestamp',
        requestParams: {
          max_completed_timestamp: '2022'
        }
      },
      {
        elementName: 'min_completed_timestamp',
        requestParams: {
          min_completed_timestamp: '2022'
        }
      }
    ].forEach(({ elementName, requestParams }) => {
      it(`C62525 > value for ${elementName} is invalid`, async function () {
        this.test.testRailIds = ['62525'];

        // GIVEN
        const expectedError = [{
          error_code: 'REQUEST_QUERY_PARAM_INVALID_FORMAT',
          developer_message: `Invalid Format for the provided Query Param [${elementName}] - valid format(s) yyyy-MM-dd'T'HH:mm:ss.`,
          user_message: `Invalid Format for the provided Query Param [${elementName}] - valid format(s) yyyy-MM-dd'T'HH:mm:ss.`
        }];

        // WHEN
        const response = await faxServicesAPI.getReceivedFaxes({ parameters: requestParams, allowErrors: true });

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.response.header['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.response.body).to.be.jsonSchema(errorsSchema);
        expect(response.response.body.errors).to.deep.equal(expectedError);
      });
    });
  });
});