// utils:
const moment = require('moment-timezone');
const { expect, config, addContext, lodash: { sample, sampleSize } } = require('../../../helpers/common_libs');
const { obfuscateSensitiveData, skip } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');
const { getSingleFax } = require('../../../helpers/services/fstorApi');

const faxServicesAPI = new FaxServicesAPI();

// validation schemas:
const sentFaxesSchema = require('../../../schemas/sentFaxes');
const errorsSchema = require('../../../schemas/errors');

// config constants:
const ENV = config.get('env');
const FAX_USER = config.get('account_details');
const Fax_USER2 = config.get('account_details_other_tenant');

describe('GET /faxes/sent @regression @reg3 ', () => {
  const endpoint = 'GET /faxes/sent';
  let outboundServiceKey

  before( async() => {
    outboundServiceKey = FAX_USER.outbound_servicekey;
  })

  it('C51746 > should contain correct faxes data (without FSTOR validation) @smoke @prod', async function () {
    this.test.testRailIds = ['51746'];

    // GIVEN
    const response = await faxServicesAPI.getSentFaxes({});
    const sampleSentFax = response.body.faxes.find(f => f.size > 0 && f.transmission_data.transmission_status === 'COMPLETE') || sample(response.body.faxes);
    addContext(this, { title: 'Test fax metadata returned by GET /faxes/sent', value: sampleSentFax });

    // THEN
    addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
    expect(response.body.faxes).to.be.jsonSchema(sentFaxesSchema);
    if (sampleSentFax.transmission_data.transmission_status === 'COMPLETE') {
      expect(sampleSentFax.pages).to.not.equal(0);
      expect(sampleSentFax.size).to.not.equal(0);
    }
  });

  it('C51746 > should contain correct faxes data', async function () {
    this.test.testRailIds = ['51746'];
    if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

    // GIVEN
    const response = await faxServicesAPI.getSentFaxes({});
    const sampleSentFax = sample(response.body.faxes);
    addContext(this, { title: 'Test fax metadata returned by GET /faxes/sent', value: sampleSentFax });

    // WHEN
    const { body: metadataFromFstor } = await getSingleFax({ faxId: sampleSentFax.fax_id });
    addContext(this, { title: 'Test fax metadata returned by FSTOR', value: metadataFromFstor });

    // THEN
    addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
    expect(response.body.faxes).to.be.jsonSchema(sentFaxesSchema);
    expect(sampleSentFax).to.include(
      {
        fax_id: metadataFromFstor.repository_id,
        size: metadataFromFstor.file_size,
        duration: metadataFromFstor.duration,
        pages: metadataFromFstor.pages,
        image_downloaded: metadataFromFstor.is_read,
        fax_status:
          (['SUBMITTED', 'NEW'].includes(metadataFromFstor.repository_status)) ? 'NOT_STORED' : metadataFromFstor.repository_status,
        completed_timestamp: metadataFromFstor.completed_timestamp.replace('Z', '+0000'),
        originating_fax_number: metadataFromFstor.originating_fax_number,
        destination_fax_number: metadataFromFstor.destination_fax_number,
        ...((metadataFromFstor.originating_fax_tsid !== null) ? { originating_fax_tsid: metadataFromFstor.originating_fax_tsid } : {}),
        ...((metadataFromFstor.destination_fax_csid !== null) ? { destination_fax_csid: metadataFromFstor.destination_fax_csid } : {})
      }
    );
    expect(sampleSentFax.routing_data).to.include(
      Object.assign(
          (metadataFromFstor.to_name !== null) ? { to_name: metadataFromFstor.to_name } : {},
          (metadataFromFstor.to_company !== null) ? { to_company: metadataFromFstor.to_company } : {},
          (metadataFromFstor.subject !== null) ? { subject: metadataFromFstor.subject } : {},
        ));
    expect(sampleSentFax.transmission_data).to.include(
      { transmission_status:
            ((metadataFromFstor.transmission_status === 'SUBMITTED') ? 'NEW' : metadataFromFstor.transmission_status) ||
            ((metadataFromFstor.transmission_status === null) ? 'ERROR' : metadataFromFstor.transmission_status),
        ...((metadataFromFstor.error_code !== null) ? { error_code: metadataFromFstor.error_code } : {}),
        ...((metadataFromFstor.error_message !== null) ? { error_message: metadataFromFstor.error_message } : {})
      });
    });

  describe('Search Criteria tests ', () => {
    it(`C51193 > should return only faxes with certain 'transmission_status'`, async function () {
      this.test.testRailIds = ['51193'];

      // GIVEN
      const requestParams = {
        transmission_status: 'ComPletE'
      };

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({ parameters: requestParams });
      const sentFaxes = response.body.faxes;

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(sentFaxes, `Sent faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      sentFaxes.forEach(fax => {
        expect(fax.transmission_data.transmission_status).to.equal(requestParams.transmission_status.toUpperCase());
      });
    });

    it(`C51186 > should return only faxes with certain 'originating_fax_number'`, async function () {
      this.test.testRailIds = ['51186'];

      // GIVEN
      const sampleOriginatingFaxNumber = await faxServicesAPI.getSentFaxes({}).then(res => sample(res.body.faxes).originating_fax_number);
      const requestParams = {
        originating_fax_number: sampleOriginatingFaxNumber
      };

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({ parameters: requestParams });
      const sentFaxes = response.body.faxes;

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(sentFaxes, `Sent faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      sentFaxes.forEach(fax => {
        expect(fax).to.include(requestParams);
      });
    });

    it(`C51185 > should return only faxes with certain 'destination_fax_number'`, async function () {
      this.test.testRailIds = ['51185'];

      // GIVEN
      const sampleDestinationFaxNumber = await faxServicesAPI.getSentFaxes({}).then(res => {
        const faxesThatHaveDestinationFaxNumber = res.body.faxes.filter(fax => fax.destination_fax_number.length);
        return sample(faxesThatHaveDestinationFaxNumber).destination_fax_number;
      });
      const requestParams = {
        destination_fax_number: sampleDestinationFaxNumber
      };

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({ parameters: requestParams });
      const sentFaxes = response.body.faxes;

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(sentFaxes, `Sent faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      expect(response.body.faxes).to.be.jsonSchema(sentFaxesSchema);
      sentFaxes.forEach(fax => {
        expect(fax).to.include(requestParams);
      });
    });

    it(`C51184 > should return only faxes with certain 'error_code'`, async function () {
      this.test.testRailIds = ['51184'];

      // GIVEN
      const sampleErrorCode = await faxServicesAPI.getSentFaxes({
        parameters: {
          'transmission_status': 'ERROR'
        }
      }).then(res => {
        if (res.body.faxes.length === 0) this.skip('We do not have failed faxes'); // we might not have failed faxes
        const faxesThatHaveErrorCode = sample(res.body.faxes).transmission_data.error_code;
        return faxesThatHaveErrorCode;
      });
      const requestParams = {
        error_code: sampleErrorCode
      };

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({ parameters: requestParams });
      const sentFaxes = response.body.faxes;

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(sentFaxes, `Sent faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      expect(response.body.faxes).to.be.jsonSchema(sentFaxesSchema);
      await Promise.all(sampleSize(sentFaxes, 3).map(async (fax) => {
        const faxMetadata = await faxServicesAPI.getFaxMetadata({ faxId: fax.fax_id }).then(res => res.body);
        expect(faxMetadata).to.containSubset({ transmission_data: requestParams });
      }));
    });

    it(`C51187 > should return only faxes with amount of pages equal or more than 'min_pages'`, async function () {
      this.test.testRailIds = ['51187'];

      // GIVEN
      const requestParams = {
        min_pages: 2
      };

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({ parameters: requestParams });
      const sentFaxes = response.body.faxes;

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      // expect(sentFaxes, `Sent faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      sentFaxes.forEach(fax => {
        expect(fax.pages).to.be.at.least(requestParams.min_pages);
      });
    });

    it(`C51188 > should return only faxes with amount of pages equal or less than 'max_pages'`, async function () {
      this.test.testRailIds = ['51188'];

      // GIVEN
      const requestParams = {
        max_pages: 2
      };

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({ parameters: requestParams });
      const sentFaxes = response.body.faxes;

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      sentFaxes.forEach(fax => {
        expect(fax.pages).to.be.below(requestParams.max_pages + 1);
      });
    });

    it(`C51189 > should return only faxes completed after 'min_completed_timestamp'`, async function () {
      this.test.testRailIds = ['51189'];

      // GIVEN
      const requestParams = {
        min_completed_timestamp: moment().subtract(2, 'days').format('YYYY-MM-DDThh:mm:ssZ')
      };

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({ parameters: requestParams });
      const sentFaxes = response.body.faxes;

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(sentFaxes, `Sent faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      sentFaxes.forEach(fax => {
        expect(Date.parse(fax.completed_timestamp)).to.be.at.least(Date.parse(requestParams.min_completed_timestamp));
      });
    });

    it(`C51190 > should return only faxes completed before 'max_completed_timestamp'`, async function () {
      this.test.testRailIds = ['51190'];

      // GIVEN
      const requestParams = {
        max_completed_timestamp: moment().subtract(2, 'days').format('YYYY-MM-DDThh:mm:ssZ')
      };

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({ parameters: requestParams });
      const sentFaxes = response.body.faxes;

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      sentFaxes.forEach(fax => {
        expect(Date.parse(fax.completed_timestamp)).to.be.below(Date.parse(requestParams.max_completed_timestamp) + 1);
      });
    });

    context('should return only faxes with ', async () => {
    [
      { state: 'already', downloaded: true },
      { state: 'not yet', downloaded: false }
    ].forEach(({ state, downloaded }) => {
      it(`C51191 > should return only faxes with ${state} downloaded image`, async function () {
        this.test.testRailIds = ['51191'];

        // GIVEN
        const requestParams = {
          image_downloaded: downloaded
        };

        // WHEN
        const response = await faxServicesAPI.getSentFaxes({ parameters: requestParams });
        const sentFaxes = response.body.faxes;

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(sentFaxes, `Sent faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
        expect(sentFaxes).to.be.jsonSchema(sentFaxesSchema);
        sentFaxes.forEach(fax => {
          expect(fax.image_downloaded).to.equal(requestParams.image_downloaded);
        });
      });
    });
  });

    it(`C51192 > should return only faxes with certain 'search_text'`, async function () {
      this.test.testRailIds = ['51192'];

      // GIVEN
      const sampleFaxWithSubject = await faxServicesAPI.getSentFaxes({
        min_completed_timestamp: moment().subtract(30, 'days').format('YYYY-MM-DDTHH:mm:ss')
      }).then(res => {
        const sampleSentFaxSubject = res.body.faxes.filter(fax => fax.routing_data.subject !== undefined);
        return sample(sampleSentFaxSubject);
      });
      const sampleSubject = sampleFaxWithSubject.routing_data.subject;
      const requestParams = {
        search_text: `${sampleSubject}`
      };

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({
        parameters: requestParams
      });
      const sentFaxes = response.body.faxes;

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(sentFaxes, `Sent faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
      const matchedFax = sentFaxes.find(f => f.fax_id === sampleFaxWithSubject.fax_id);
      // eslint-disable-next-line no-unused-expressions
      expect(matchedFax, `Original fax not found in search results for subject: ${sampleSubject}`).to.not.be.undefined;
      expect(matchedFax.routing_data.subject).to.include(sampleSubject);
    });

    context('query parameters enums must be case insensitive', () => {
      ['COMPLETE', 'Complete', 'completE'].forEach(transmissionStatus => {
        it(`C51196 > transmission_status: ${transmissionStatus}`, async function () {
          this.test.testRailIds = ['51196'];

          // GIVEN
          const requestParams = { transmission_status: transmissionStatus };

          // WHEN
          const sentFaxes = await faxServicesAPI.getSentFaxes({ parameters: requestParams });

          // THEN
          addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(sentFaxes)});
          this.test.response = sentFaxes;
          expect(sentFaxes.status, 'Response status code is incorrect').to.equal(200);
          expect(sentFaxes.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(sentFaxes.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
          expect(sentFaxes.body.faxes, `Sent faxes endpoint didn't return any fax`).to.have.lengthOf.at.least(1);
          sentFaxes.body.faxes.forEach(fax => {
            expect(fax.transmission_data).to.include({ transmission_status: transmissionStatus.toUpperCase() });
          });
        });
      });
    });
  });

  describe('Headers tests', () => {
    context('pagination-offset ', () => {
      const expectedDefaultPaginationOffset = 0;

      it(`C51206 > default value should be ${expectedDefaultPaginationOffset}`, async function () {
        this.test.testRailIds = ['51206'];
        // GIVEN
        const additionalHeaders = {
          'pagination-offset': expectedDefaultPaginationOffset
        };

        // WHEN - make both requests back-to-back to minimize data changes between them
        const [responseWithOffset, responseWithoutOffset] = await Promise.all([
          faxServicesAPI.getSentFaxes({ additionalHeaders }),
          faxServicesAPI.getSentFaxes({})
        ]);

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(responseWithoutOffset.body)});
        this.test.response = responseWithoutOffset.body;
        expect(responseWithoutOffset.body.first_record).to.be.equal(1);
        expect(responseWithoutOffset.body.faxes.length).to.equal(responseWithOffset.body.faxes.length);
        // Verify default offset produces same first fax as explicit offset=0
        expect(
          responseWithoutOffset.body.faxes[0].fax_id,
          `Default value of 'pagination-offset' is not equal '0'`
        ).to.equal(responseWithOffset.body.faxes[0].fax_id);
      });

      it(`C51207 > return faxes should be in accordance with passed in 'pagination-offset'`, async function () {
        this.test.testRailIds = ['51207'];

        // GIVEN
        const offsetDiff = 2;
        const additionalHeaders1 = {
          'pagination-offset': 1
        };
        const additionalHeaders2 = {
          'pagination-offset': additionalHeaders1['pagination-offset'] + offsetDiff
        };

        // WHEN
        const sentFaxIds1 = await faxServicesAPI.getSentFaxes({
          additionalHeaders: additionalHeaders1 }).then(res => res.body.faxes.map(fax => fax.fax_id));
        const sentFaxIds2 = await faxServicesAPI.getSentFaxes({
          additionalHeaders: additionalHeaders2 }).then(res => res.body.faxes.map(fax => fax.fax_id));

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(sentFaxIds1)});
        this.test.response = sentFaxIds1;
        expect(
          sentFaxIds1[offsetDiff],
          `wrong offset is being used`
        ).to.equal(sentFaxIds2[0]);
      });
    });

    context('pagination-limit ', () => {
      const expectedDefaultPaginationLimit = 100;

      it(`C51208 > default value should be ${expectedDefaultPaginationLimit}`, async function () {
        this.test.testRailIds = ['51208'];
        // GIVEN
        const additionalHeaders = {
          'pagination-limit': expectedDefaultPaginationLimit
        };

        // WHEN
        const getSentFaxesWithPaginationLimitSet = await faxServicesAPI.getSentFaxes({
          additionalHeaders })
        const amountOfSentFaxesWithPaginationLimitSet = getSentFaxesWithPaginationLimitSet.body.faxes.length;
        const getSentFaxesWithoutPaginationLimitSet = await faxServicesAPI.getSentFaxes({});
        const amountOfSentFaxesWithoutPaginationLimitSet = getSentFaxesWithoutPaginationLimitSet.body.faxes.length;

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(getSentFaxesWithoutPaginationLimitSet)});
        this.test.response = getSentFaxesWithoutPaginationLimitSet;
        expect(
          amountOfSentFaxesWithPaginationLimitSet,
          `Default value of 'pagination-limit' is not equal '${expectedDefaultPaginationLimit}'`
        ).to.deep.equal(amountOfSentFaxesWithoutPaginationLimitSet);
      });

      it(`C51209 > return faxes amount should be in accordance with passed in 'pagination-limit'`, async function () {
        this.test.testRailIds = ['51209'];
        // GIVEN
        const expectedAmountOfReturnedFaxes = 3;
        const additionalHeaders = {
          'pagination-limit': expectedAmountOfReturnedFaxes
        };

        // WHEN
        const amountOfSentFaxesWithPaginationLimitSet = await faxServicesAPI.getSentFaxes({ additionalHeaders }).then(res => res.body.faxes.length);

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(amountOfSentFaxesWithPaginationLimitSet)});
        this.test.response = amountOfSentFaxesWithPaginationLimitSet;
        expect(
          amountOfSentFaxesWithPaginationLimitSet,
          `wrong offset is being used`
        ).to.equal(expectedAmountOfReturnedFaxes);
      });
    });

    it(`C51210 > should return the same 'transaction-id' that passed in request `, async function () {
        this.test.testRailIds = ['51210'];
        // GIVEN
        const additionalHeaders = {
          'transaction-id': '1234567890'
        };

        // WHEN
        const response = await faxServicesAPI.getSentFaxes({ additionalHeaders });
        const responseHeaders = response.headers;

        // THEN
        addContext(this, {title: `${endpoint} responseHeaders`, value: obfuscateSensitiveData(responseHeaders)});
        this.test.response = responseHeaders;
        expect(responseHeaders, 'Headers do not contain transaction-id').to.contain.keys('transaction-id');
        expect(responseHeaders['transaction-id']).to.equal(additionalHeaders['transaction-id']);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      });

    context('x-correlation-id ', () => {
      it(`C51212 > should return the same 'x-correlation-id' that passed in request`, async function () {
        this.test.testRailIds = ['51212'];
        // GIVEN
        const additionalHeaders = {
          'x-correlation-id': '1234567890'
        };

        // WHEN
        const response = await faxServicesAPI.getSentFaxes({
          additionalHeaders });
        const responseHeaders = response.headers;

        // THEN
        addContext(this, {title: `${endpoint} responseHeaders`, value: obfuscateSensitiveData(responseHeaders)});
        this.test.response = responseHeaders;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          responseHeaders,
          `wrong offset is being used`
        ).to.include(additionalHeaders);
      });

      it(`C51213 > should return 'x-correlation-id' generated by API`, async function () {
        this.test.testRailIds = ['51213'];
        // WHEN
        const response = await faxServicesAPI.getSentFaxes({});

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      });
    });

    it('C60701 > should contain correct faxes data using outbound service key @smoke @prod', async function () {
      this.test.testRailIds = ['60701'];

      // GIVEN
      const response = await faxServicesAPI.getSentFaxes({});

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.body.faxes).to.be.jsonSchema(sentFaxesSchema);
    });

    it('C60702 > should contain correct faxes data using outbound subscription id @smoke @prod', async function () {
      this.test.testRailIds = ['60702'];

      // GIVEN
      const response = await faxServicesAPI.getSentFaxes({
        headers: { 'subscription-id': FAX_USER.outbound_subscription_id }
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.body.faxes).to.be.jsonSchema(sentFaxesSchema);
    });

    it('C60706 > should contain correct faxes data not passing service key and subscription id ', async function () {
      this.test.testRailIds = ['60706'];

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({
        headers: await FaxServicesAPI.getAuthHeader()
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.body.faxes).to.be.jsonSchema(sentFaxesSchema);
    });

    it('C51244 > should contain correct faxes data using empty service key ', async function () {
      this.test.testRailIds = ['51244'];

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({
        headers: { 'service-key': '' }
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.body.faxes).to.be.jsonSchema(sentFaxesSchema);
    });

    it('C60703 > should contain correct faxes data using empty subscription id ', async function () {
      this.test.testRailIds = ['60703'];

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({
        headers: { 'subscription-id': '' }
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
      expect(response.body.faxes).to.be.jsonSchema(sentFaxesSchema);
    });

    context('should receive 403 "Forbidden" error response', async () => {
      it('C60704 > using invalid subscription id ', async function () {
        this.test.testRailIds = ['60704'];

        // GIVEN
        const invalidSubscriptionID = 'invalid';
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
          user_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
        }];

        // WHEN
        const { status, response } = await faxServicesAPI.getSentFaxes({
          headers: { 'subscription-id': invalidSubscriptionID },
          allowErrors: true
        });

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(403);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      context(' using ', async () => {
        [
          {
            testCase: 'C51245 > invalid service key ',
            testRailIds: ['51245'],
            serviceKey: '1111'
          }
        ].forEach(({ testCase, testRailIds, serviceKey }) => {
          it(`${testCase}`, async function () {
            this.test.testRailIds = testRailIds;

            // GIVEN
            const expectedError = [{
              error_code: 'FORBIDDEN',
              developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
              user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
            }];

            // WHEN
            const { status, response } = await faxServicesAPI.getSentFaxes({
              headers: { 'service-key': serviceKey },
              allowErrors: true
            });

            // THEN
            addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
            this.test.response = response;
            expect(status, 'Response status code is incorrect').to.equal(403);
            expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
            expect(response.body).to.be.jsonSchema(errorsSchema);
            expect(response.body.errors).to.deep.equal(expectedError);
          });
        });
      });

      it('C53221 > using service key that belongs to another user', async function () {
        this.test.testRailIds = ['53221'];
        if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');

        // GIVEN
        const serviceKey = Fax_USER2.outbound_servicekey;
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
          user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
        }];

        // WHEN
        const { status, response } = await faxServicesAPI.getSentFaxes({
          headers: { 'service-key': serviceKey },
          allowErrors: true
        });

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(403);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });
    });

    it('C51246 > should receive 400 "Bad Request" using inbound service-key ', async function () {
      this.test.testRailIds = ['51246'];

      // GIVEN
      const inboundServiceKey = FAX_USER.inbound_servicekey;
      const expectedError = [{
        error_code: 'FORBIDDEN',
        developer_message: `Provided service key ${inboundServiceKey} is not for OUTBOUND services.`,
        user_message: `Provided service key ${inboundServiceKey} is not for OUTBOUND services.`
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getSentFaxes({
        headers: { 'service-key': inboundServiceKey },
        allowErrors: true
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C60705 > should receive 400 "Bad Request" using inbound subscription id ', async function () {
      this.test.testRailIds = ['60705'];

      // GIVEN
      const inboundSubscriptionID = FAX_USER.inbound_subscription_id;
      const expectedError = [{
        error_code: 'FORBIDDEN',
        developer_message: `Provided subscription id ${inboundSubscriptionID} is not for OUTBOUND services.`,
        user_message: `Provided subscription id ${inboundSubscriptionID} is not for OUTBOUND services.`
      }
      ];

      // WHEN
      const { status, response } = await faxServicesAPI.getSentFaxes({
        headers: { 'subscription-id': inboundSubscriptionID },
        allowErrors: true
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });
  });

  context('should receive 400 "Bad Request" error response ', async () => {
    context('C51241 > if empty value provided for query parameter', () => {
      [
        'transmission_status',
        'originating_fax_number',
        'destination_fax_number',
        'error_code',
        'min_pages',
        'max_pages',
        'min_completed_timestamp',
        'max_completed_timestamp',
        'image_downloaded',
        'fax_status',
        'search_text'
      ].forEach(queryParameterName => {
        it(`${queryParameterName}=''`, async function () {
          this.test.testRailIds = ['51241'];
          // GIVEN
          const parameters = {};
          parameters[`${queryParameterName}`] = '';
          const expectedError = [{
            error_code: 'EMPTY_VALUE',
            element_name: queryParameterName,
            developer_message: `Parameter [${queryParameterName}] is empty.`,
            user_message: 'Parameter is empty.'
          }];

          // WHEN
          const { status, message, response } = await faxServicesAPI.getSentFaxes({
            parameters,
            allowErrors: true
          });

          // THEN
          addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
          this.test.response = response;
          expect(status, 'Response status code is incorrect').to.equal(400);
          expect(message).to.equal('Bad Request');
          expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
          expect(response.body).to.be.jsonSchema(errorsSchema);
          expect(response.body.errors).to.deep.equal(expectedError);
        });
      });
    });

    it('C51204 > if invalid query parameter is provided', async function () {
      this.test.testRailIds = ['51204'];

      // GIVEN
      const invalidParameterName = 'invalid_parameter_name';
      const parameters = {};
      parameters[`${invalidParameterName}`] = 'invalid_parameter_value';
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: `[${invalidParameterName}]`,
        developer_message: 'Parameter not supported',
        user_message: 'Parameter not supported'
      }];

      // WHEN
      const { status, message, response } = await faxServicesAPI.getSentFaxes({
        parameters,
        allowErrors: true
      });

      // THEN
      addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(400);
      expect(message).to.equal('Bad Request');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body).to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });
  });

  it('C51242 > should receive 403 "Forbidden" error response using invalid API token ', async function () {
        this.test.testRailIds = ['51242'];

        // GIVEN
        const expectedError = [{
          error_code: 'Forbidden'
        }];

        // WHEN
        const { status, response } = await faxServicesAPI.getSentFaxes({
          headers: { Authorization: 'Bearer invalidToken', 'service-key': outboundServiceKey },
          authorized: false,
          allowErrors: true
        });

        // THEN
        addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(403);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.body.errors).to.deep.equal(expectedError);
      });

  it('C51243 > should receive 403 "Forbidden" error response using invalid API token ', async function () {
    this.test.testRailIds = ['51243'];

    // GIVEN
    const expectedError = [{
      error_code: 'Forbidden'
    }];

    // WHEN
    const { status, response } = await faxServicesAPI.getSentFaxes({
      headers: { Authorization: '', 'service-key': outboundServiceKey },
      authorized: false,
      allowErrors: true
    });

    // THEN
    addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
    this.test.response = response;
    expect(status, 'Response status code is incorrect').to.equal(403);
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.body.errors).to.deep.equal(expectedError);
  });

  it(`C52198 > should return an error if 'max_pages' is less than 'min_pages' in Query Param `, async function () {
    this.test.testRailIds = ['52198'];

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
    const response = await faxServicesAPI.getSentFaxes({ parameters: requestParams, allowErrors: true });

    // THEN
    addContext(this, {title: `${endpoint} response`, value: obfuscateSensitiveData(response)});
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(400);
    expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.header['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.response.body).to.be.jsonSchema(errorsSchema);
    expect(response.response.body.errors).to.deep.equal(expectedError);
  });

  it(`C52199 > should return an error if 'max_completed_timestamp' is earlier than 'min_completed_timestamp' in Query Param `, async function () {
    this.test.testRailIds = ['52199'];

    // GIVEN
    const requestParams = {
      min_completed_timestamp: moment().format('YYYY-MM-DDThh:mm:ss'),
      max_completed_timestamp: moment().subtract(10, 'days').format('YYYY-MM-DDThh:mm:ss'),
    };
    const expectedError = [{
      error_code: 'INVALID_RANGE_VALUES',
      element_name: '[[min_completed_timestamp, max_completed_timestamp]]',
      developer_message: 'The value [min_completed_timestamp] must be less than [max_completed_timestamp]',
      user_message: 'The value [min_completed_timestamp] must be less than [max_completed_timestamp]'
    }];

    // WHEN
    const response = await faxServicesAPI.getSentFaxes({ parameters: requestParams, allowErrors: true });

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
        testRailIds: ['51211'],
        elementName: 'max_completed_timestamp',
        requestParams: {
          max_completed_timestamp: '2022'
        }
      },
      {
        testRailIds: ['51205'],
        elementName: 'min_completed_timestamp',
        requestParams: {
          min_completed_timestamp: '2022'
        }
      }
    ].forEach(({ elementName, testRailIds, requestParams }) => {
      it(`${elementName} is invalid`, async function () {
        this.test.testRailIds = testRailIds;

        // GIVEN
        const expectedError = [{
          error_code: 'REQUEST_QUERY_PARAM_INVALID_FORMAT',
          developer_message: `Invalid Format for the provided Query Param [${elementName}] - valid format(s) yyyy-MM-dd'T'HH:mm:ss.`,
          user_message: `Invalid Format for the provided Query Param [${elementName}] - valid format(s) yyyy-MM-dd'T'HH:mm:ss.`
        }];

        // WHEN
        const response = await faxServicesAPI.getSentFaxes({ parameters: requestParams, allowErrors: true });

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
      it(`C68275 > value for ${elementName} is invalid`, async function () {
        this.test.testRailIds = ['68275'];

        // GIVEN
        const expectedError = [{
          error_code: 'INVALID_VALUE',
          element_name: `${elementName}`,
          developer_message: `Invalid value for parameter [${elementName}]: value [invalid] must be an Integer.`,
          user_message: `${elementName} must be an Integer`
        }];

        // WHEN
        const response = await faxServicesAPI.getSentFaxes({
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
        it(`C68275 > value for ${elementName} is invalid`, async function () {
          this.test.testRailIds = ['68275'];

          // GIVEN
          const expectedError = [{
            error_code: 'INVALID_VALUE',
            element_name: `${elementName}`,
            developer_message: `${elementName} value [invalid] is invalid`,
            user_message: `${elementName} value [invalid] is invalid`
          }];

          // WHEN
          const response = await faxServicesAPI.getSentFaxes({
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

    it(`C68275 > should return an error if value for image_downloaded is invalid`, async function () {
      this.test.testRailIds = ['68275'];

      // GIVEN
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: `image_downloaded`,
        developer_message: `Invalid value for parameter [image_downloaded]: value of [image_downloaded] must be boolean.`,
        user_message: `image_downloaded must be boolean`
      }];

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({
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

    it(`C68275 > should return an error if value for transmission status is invalid`, async function () {
      this.test.testRailIds = ['68275'];

      // GIVEN
      const expectedError = [{
        error_code: 'invalid',
        element_name: `transmission_status`,
        developer_message: `Invalid value. This is not permitted.`,
        user_message: `Invalid value. This is not permitted.`
      }];

      // WHEN
      const response = await faxServicesAPI.getSentFaxes({
        parameters: { transmission_status: 'invalid' },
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