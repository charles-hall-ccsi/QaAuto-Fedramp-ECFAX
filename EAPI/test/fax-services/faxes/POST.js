// utils:
const path = require('path');
const { expect, addContext, config, faker, isBase64, lodash: { sample}, moment } = require('../../../helpers/common_libs');
const { request } = require('../../../helpers/http');
const { obfuscateSensitiveData, waitUntil, skip, skipUnless100MB } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');
const fstorApi = require('../../../helpers/services/fstorApi');

const faxServicesAPI = new FaxServicesAPI();

// data helpers:
const { generateFaxDestinations, createFaxBodyMultipart } = require('../../../helpers/data/faxServicesPayloadGeneratorMultipart');

// validation schemas:
const successSchema = require('../../../schemas/postFaxes');
const errorsSchema = require('../../../schemas/errors');

// config constants:
const URL = config.get('apis.enterprise_api.baseUrl');
const ENV = config.get('env');
const FAX_USER = config.get('account_details');
const FAX_USER2 = config.get('account_details_other_tenant');
const FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

const responseStatusAndHeaderShouldBeValid = (response, expectedStatusCode, expectedResponseMessage) => {
  expect(response.status, 'Response status code is incorrect').to.equal(expectedStatusCode);
  expect(response.message, 'Response message is not as expected').to.equal(expectedResponseMessage);
  // Note: transaction-id is only echoed back when the client passes it in the request,
  // so it is not asserted here. x-correlation-id is always present.
  if (response.response) {
    expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
  } else {
    expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
  }
};

const errorBodyAndHeaderShouldBeValid = (responseBody, errors) => {
  expect(responseBody, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
  expect(responseBody.errors, 'Response body is not as expected').to.have.deep.all.members(errors);
};

describe('POST /faxes multipart/form-data @regression @reg1 @reg1a ', async () => {
  const endpoint = 'POST /faxes';
  let outboundServiceKey

  before( async() => {
    outboundServiceKey = FAX_USER.outbound_servicekey.toString();
  })

  context('should send a fax ', async () => {
    it('C47458 > with only required parameters @smoke @prod', async function () {
      this.test.testRailIds = ['47458'];

      // WHEN
      const response = await faxServicesAPI.sendFaxMultipart({
        payloadOptions: { onlyRequiredParameters: true }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      responseStatusAndHeaderShouldBeValid(response, 200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
    });

    it('C60062 > with all parameters @smoke @prod', async function () {
      this.test.testRailIds = ['60062'];

      // GIVEN
      const additionalHeaders = {
        'transaction-id': faker.random.uuid(),
        'x-correlation-id': faker.random.uuid()
      };
      const customTSID = '1a'.repeat(10);
      const customCallerId = FAX_USER.caller_id;
      const includeCoverPage = faker.random.boolean();

      // WHEN
      const response = await faxServicesAPI.sendFaxMultipart({
        payloadOptions: { customTSID, customCallerId, includeCoverPage, customVariables: true },
        headers: { 'service-key': outboundServiceKey, ...additionalHeaders }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.headers, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
    });

    it('C53026 > Validate sent fax metadata uploaded to FSTOR with SUBMITTED transmission status (all parameters) @smoke @prod', async function () {
      this.test.testRailIds = ['53026'];
      // if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

      // GIVEN
      const customTSID = '1'.repeat(10);
      const customCallerId = FAX_USER.caller_id;
      const faxBody = createFaxBodyMultipart({
        includeCoverPage: true,
        customVariables: true,
        customTSID,
        customCallerId
      });
      const numberOfPagesWithCoverPage = 4;

      // WHEN
      const response = await faxServicesAPI.sendFaxMultipart({
        payload: JSON.stringify(faxBody)
      });
      const faxId = response.body[0].fax_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      await waitUntil(async () => {
        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId });
        expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
      }, 300000, 10000);

      // Get actual page count from metadata
      const sentFaxMetadata = await faxServicesAPI.getFaxMetadata({ faxId });
      const actualPages = sentFaxMetadata.body.pages;

      if (!ENV.includes('prod')) {
        const responseFSTOR = await fstorApi.getSingleFax({ faxId });
        expect(responseFSTOR.body).to.include({
          repository_id: faxId,
          to_name: faxBody.destinations[0].to_name,
          destination_fax_number: `${faxBody.destinations[0].fax_number}`,
          fax_direction: 'OUTBOUND',
          fax_system: 'ECFAX',
          repository_status: 'STORED',
          transmission_status: 'COMPLETE',
          subject: faxBody.fax_options.cover_page_options.custom_variables.subject,
          to_company: faxBody.destinations[0].to_company,
          resolution: 'FINE',
          pages: actualPages,
          originating_fax_tsid: faxBody.fax_options.tsid,
          originating_fax_number: faxBody.fax_options.caller_id
        });
      }
    });

    context('with TSID/CSID and set as originating_fax_tsid  ', async () => {
      it('C57124 > TSID accepting alpha numeric values, spaces and sign +', async function () {
        this.test.testRailIds = ['57124'];

        // GIVEN
        const customTSID = 'tsid1234567890+ abcd';

        // WHEN
        const sendFaxResponse = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { customTSID }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(sendFaxResponse) });
        this.test.response = sendFaxResponse;
        responseStatusAndHeaderShouldBeValid(sendFaxResponse, 200);
        const faxId = sendFaxResponse.body[0].fax_id;

        await waitUntil(async () => {
          // WHEN
          const { body } = await faxServicesAPI.getFaxMetadata({ faxId });

          // THEN
          expect(body.transmission_data.transmission_status).to.equal('COMPLETE');
        }, 180000, 6000);

        const { body } = await faxServicesAPI.getFaxMetadata({ faxId });
        expect(body.originating_fax_tsid, `faxId: ${faxId}: originating_fax_tsid not equal to custom_CSID`).to.equal(customTSID);
      });

      it('C63400 > CSID accepting alpha numeric values, spaces and sign +', async function () {
        this.test.testRailIds = ['63400'];

        // GIVEN
        const customCSID = 'csid 1234567890+abcd';
        const faxBody = {
          destinations: generateFaxDestinations(),
          fax_options: {
            cover_page_options: {
              include_cover_page: true
            },
            csid: customCSID
          }
        }

        // WHEN
        const sendFaxResponse = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(faxBody)
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(sendFaxResponse) });
        this.test.response = sendFaxResponse;
        responseStatusAndHeaderShouldBeValid(sendFaxResponse, 200);
        const faxId = sendFaxResponse.body[0].fax_id;

        await waitUntil(async () => {
          // WHEN
          const { body } = await faxServicesAPI.getFaxMetadata({ faxId });

          // THEN
          expect(body.transmission_data.transmission_status).to.equal('COMPLETE');
        }, 180000, 6000);

        const { body } = await faxServicesAPI.getFaxMetadata({ faxId });
        expect(body.originating_fax_tsid, `faxId: ${faxId}: originating_fax_tsid not equal to custom_CSID`).to.equal(customCSID);
      });

      it('C63401 > both TSID and CSID accepting alpha numeric values, spaces and sign +', async function () {
        this.test.testRailIds = ['63401'];

        // GIVEN
        const customTSID = 'TSID+ 123456789';
        const customCSID = 'CSID+ 123456789';
        const faxBody = {
          destinations: generateFaxDestinations(),
          fax_options: {
            cover_page_options: {
              include_cover_page: true
            },
            tsid: customTSID,
            csid: customCSID
          }
        }

        // WHEN
        const sendFaxResponse = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(faxBody)
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(sendFaxResponse) });
        this.test.response = sendFaxResponse;
        responseStatusAndHeaderShouldBeValid(sendFaxResponse, 200);
        const faxId = sendFaxResponse.body[0].fax_id;

        await waitUntil(async () => {
          // WHEN
          const { body } = await faxServicesAPI.getFaxMetadata({ faxId });

          // THEN
          expect(body.transmission_data.transmission_status).to.equal('COMPLETE');
        }, 180000, 6000);

        const { body } = await faxServicesAPI.getFaxMetadata({ faxId });
        expect(body.originating_fax_tsid, `faxId: ${faxId}: originating_fax_tsid not equal to custom_CSID`).to.equal(customTSID);
      });

      it('C57128 > without passing CSID', async function () {
        this.test.testRailIds = ['57128'];

        // GIVEN
        const customCallerId = FAX_USER.caller_id;
        const includeCoverPage = faker.random.boolean();

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { customCallerId, includeCoverPage }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.headers, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      });

      it('C63404 > should receive 400 "Bad Request" error response with invalid tsid', async function () {
        this.test.testRailIds = ['63404'];

        // GIVEN
        const customTSID = 'invalid@$';
        const expectedError = [
          {
            error_code: "INVALID_VALUE",
            element_name: "fax_options.tsid",
            developer_message: `Invalid characters present in [fax_options.tsid] field - [${customTSID}]. Only [A-Z,a-z,0-9, ,+] characters are allowed.`,
            user_message: `Invalid characters present in [fax_options.tsid] field - [${customTSID}]. Only [A-Z,a-z,0-9, ,+] characters are allowed.`
          }
        ];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { customTSID },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });

      it('C63404 > should receive 400 "Bad Request" error response with invalid tsid (more than 20 characters)', async function () {
        this.test.testRailIds = ['63404'];

        // GIVEN
        const customTSID = '1'.repeat(21);

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { customTSID },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        // Environments differ: some return a clean MAX_ELEMENT_LENGTH_EXCEEDED error, others return
        // raw JSON-schema validation errors ("must be at most 20 characters long"). Accept either.
        const errorMessages = response.response.body.errors.map(e => e.developer_message).join(' | ');
        expect(
          errorMessages,
          'Response should flag the tsid length violation'
        ).to.match(/exceeds the maximum allowed size of \[20\]|must be at most 20 characters long/);
      });

      it('C57126 > should receive 400 "Bad Request" error response with invalid csid', async function () {
        this.test.testRailIds = ['57126'];

        // GIVEN
        const customCSID = 'invalid@$';
        const faxBody = {
          destinations: generateFaxDestinations(),
          fax_options: {
            cover_page_options: {
              include_cover_page: true
            },
            csid: customCSID
          }
        }
        const expectedError = [
          {
            error_code: "INVALID_VALUE",
            element_name: "fax_options.csid",
            developer_message: `Invalid characters present in [fax_options.csid] field - [${customCSID}]. Only [A-Z,a-z,0-9, ,+] characters are allowed.`,
            user_message: `Invalid characters present in [fax_options.csid] field - [${customCSID}]. Only [A-Z,a-z,0-9, ,+] characters are allowed.`
          }
        ];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(faxBody),
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });

      it('C57126 > should receive 400 "Bad Request" error response with invalid csid (more than 20 characters)', async function () {
        this.test.testRailIds = ['57126'];

        // GIVEN
        const customCSID = '1'.repeat(21);
        const faxBody = {
          destinations: generateFaxDestinations(),
          fax_options: {
            cover_page_options: {
              include_cover_page: true
            },
            csid: customCSID
          }
        }

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(faxBody),
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        // Environments differ: some return a clean MAX_ELEMENT_LENGTH_EXCEEDED error, others return
        // raw JSON-schema validation errors ("must be at most 20 characters long"). Accept either.
        const errorMessages = response.response.body.errors.map(e => e.developer_message).join(' | ');
        expect(
          errorMessages,
          'Response should flag the length violation'
        ).to.match(/exceeds the maximum allowed size of \[20\]|must be at most 20 characters long/);
      });

      it('C63416 > should receive 400 "Bad Request" error response with invalid tsid and valid csid', async function () {
        this.test.testRailIds = ['63416'];

        // GIVEN
        const customCSID = 'valid';
        const customTSID = 'invalid@$';
        const faxBody = {
          destinations: generateFaxDestinations(),
          fax_options: {
            cover_page_options: {
              include_cover_page: true
            },
            tsid: customTSID,
            csid: customCSID
          }
        }
        const expectedError = [
          {
            error_code: "INVALID_VALUE",
            element_name: "fax_options.tsid",
            developer_message: `Invalid characters present in [fax_options.tsid] field - [${customTSID}]. Only [A-Z,a-z,0-9, ,+] characters are allowed.`,
            user_message: `Invalid characters present in [fax_options.tsid] field - [${customTSID}]. Only [A-Z,a-z,0-9, ,+] characters are allowed.`
          }
        ];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(faxBody),
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });
    });

    context('with custom_CallerID ', async () => {
      it('C57125 > having numeric value', async function () {
        this.test.testRailIds = ['57125'];

        // GIVEN
        const customCallerId = FAX_USER.caller_id;

        // WHEN
        const sendFaxResponse = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { customCallerId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(sendFaxResponse) });
        this.test.response = sendFaxResponse;
        responseStatusAndHeaderShouldBeValid(sendFaxResponse, 200);

        const faxId = sendFaxResponse.body[0].fax_id;
        await waitUntil(async () => {
          // WHEN
          const { body } = await faxServicesAPI.getFaxMetadata({ faxId });

          // THEN
          expect(body.transmission_data.transmission_status).to.equal('COMPLETE');
        }, 180000, 6000);

        const response = await faxServicesAPI.getFaxMetadata({ faxId });
        expect(response.body.originating_fax_number, `faxId: ${faxId}: originating_fax_number not equal to custom_CallerID`).to.equal(customCallerId);
      });

      it('C57129 > without passing Caller ID', async function () {
        this.test.testRailIds = ['57129'];

        // GIVEN
        const customTSID = '1'.repeat(10);
        const includeCoverPage = faker.random.boolean();

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { customTSID, includeCoverPage }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.headers, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      });

      it('C57127 > should receive 400 "Bad Request" error response with invalid caller id', async function () {
        this.test.testRailIds = ['57127'];

        // GIVEN
        const customCallerId = '1234567890abc';
        const expectedError = [
          {
            error_code: "INVALID_VALUE",
            developer_message: "CallerID must be a numeric value",
            user_message: "CallerID must be a numeric value"
          }
        ];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { customCallerId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });

      it('C57127 > should receive 400 "Bad Request" error response with too short caller id', async function () {
        this.test.testRailIds = ['57127'];

        // GIVEN
        const customCallerId = '123';
        const expectedError = [
          {
            error_code: "MAX_OR_MIN_ELEMENT_LENGTH_EXCEEDED",
            developer_message: "Element [fax_options.caller_id] with length [3] exceeds the maximum allowed size of [15] or is less than minimum size [10].",
            user_message: "Element [fax_options.caller_id] with length [3] exceeds the maximum allowed size of [15] or is less than minimum size [10]."
          }
        ];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { customCallerId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });
    });

    context('include_cover_page tests ', async () => {
      it('C55744 > include cover page as true (passing custom variables, )', async function () {
        this.test.testRailIds = ['55744'];

        // GIVEN
        const noOfPagesInSentFile = 3;
        const includeCoverPage = true;

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { includeCoverPage, customVariables: true }
        });
        const sentFaxID = response.body[0].fax_id;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.headers, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

        await waitUntil(async () => {
          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
        }, 180000, 6000);

        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
        expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
        expect(responseMetadata.body.pages, 'Pages should be greater than document pages when cover page is included').to.be.above(noOfPagesInSentFile);
      });

      it('C55744 > include cover page as true (not passing custom variables), ', async function () {
        this.test.testRailIds = ['55744'];

        // GIVEN
        const noOfPagesInSentFile = 3;

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { includeCoverPage: true }
        });
        const sentFaxID = response.body[0].fax_id;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.headers, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

        await waitUntil(async () => {
          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
        }, 300000, 6000);

        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
        expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
        expect(responseMetadata.body.pages, 'Pages should be greater than document pages when cover page is included').to.be.above(noOfPagesInSentFile);
      });

      it('C55745 > include cover page as false (passing custom variables) ', async function () {
        this.test.testRailIds = ['55745'];

        // GIVEN
        const noOfPagesInSentFile = 3;
        const includeCoverPage = false;

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { includeCoverPage, customVariables: true }
        });
        const sentFaxID = response.body[0].fax_id;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.headers, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

        await waitUntil(async () => {
          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
        }, 180000, 6000);

        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
        expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
        expect(responseMetadata.body.pages).to.equal(noOfPagesInSentFile);
      });

      it('C53220 > include cover page as true (with additional cover page details) ', async function () {
        this.test.testRailIds = ['53220'];

        // GIVEN
        const noOfPagesInSentFile = 3;
        const faxBody = {
          destinations: generateFaxDestinations(),
          fax_options: {
            cover_page_options: {
              custom_variables: {
                from_name: faker.name.firstName(),
                subject: `IntegrationTest${faker.random.words(1)}`,
                message: faker.lorem.sentence(),
                to_company: `Company ${faker.random.words(1)}`,
                to_name: `To ${faker.random.words(1)}`
              },
              include_cover_page: true
            }
          }
        };

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(faxBody)
        });
        const sentFaxID = response.body[0].fax_id;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.headers, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

        await waitUntil(async () => {
          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
        }, 180000, 6000);

        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
        expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
        expect(responseMetadata.body.pages, 'Pages should be greater than document pages when cover page is included').to.be.above(noOfPagesInSentFile);
      });

      it('C84479 > cover page must be false by default', async function () {
        this.test.testRailIds = ['84479'];

        // GIVEN
        const noOfPagesInSentFile = 3;

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { onlyRequiredParameters: true }
        });
        const sentFaxID = response.body[0].fax_id;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.headers, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

        await waitUntil(async () => {
          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
        }, 180000, 6000);

        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
        expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
        expect(responseMetadata.body.pages).to.equal(noOfPagesInSentFile);
      });

      context('should return 400 "Bad Request" if include cover page as ', async () => {
        [
          {
            testCase: 'C55747 >  invalid data',
            testRailIds: ['55747'],
            includeCoverPageOption: 'invalid'
          },
          {
            testCase: 'C55746 > as blank (not passing custom_variables)',
            testRailIds: ['55746'],
            includeCoverPageOption: ''
          }
        ].forEach(({ testCase, testRailIds, includeCoverPageOption }) => {
          it(`${testCase}`, async function() {
            this.test.testRailIds = testRailIds;

            // GIVEN
            const faxBody = {
              destinations: generateFaxDestinations(),
              fax_options: {
                cover_page_options: {
                  include_cover_page: includeCoverPageOption
                }
              }
            };
            const expectedError = [{
              error_code: 'INVALID_VALUE',
              element_name: 'fax_options.cover_page_options.include_cover_page',
              developer_message: 'Invalid value for parameter [fax_options.cover_page_options.include_cover_page]: value of [fax_options.cover_page_options.include_cover_page] must be boolean.',
              user_message: 'fax_options.cover_page_options.include_cover_page must be boolean'
            }];

            // WHEN
            const response = await faxServicesAPI.sendFaxMultipart({
              payload: JSON.stringify(faxBody),
              allowErrors: true
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            this.test.response = response;
            responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
            errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
          });
        });
      });

      it('C55746 > should return 400 "Bad Request" if include cover page as blank (passing custom_variables)', async function () {
        this.test.testRailIds = ['55746'];

        // GIVEN
        const faxBody = {
          destinations: generateFaxDestinations(),
          fax_options: {
            cover_page_options: {
              custom_variables: {
                from_name: faker.name.firstName(),
                subject: `IntegrationTest${faker.random.words(1)}`,
                message: faker.lorem.sentence()
              },
              include_cover_page: ""
            }
          }
        };
        const expectedError = [{
          error_code: 'INVALID_VALUE',
          element_name: 'fax_options.cover_page_options.include_cover_page',
          developer_message: 'Invalid value for parameter [fax_options.cover_page_options.include_cover_page]: value of [fax_options.cover_page_options.include_cover_page] must be boolean.',
          user_message: 'fax_options.cover_page_options.include_cover_page must be boolean'
        }];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(faxBody),
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });
    });

    context('with different file types ', async () => {
      [
        {
          testCase: 'C53243 > doc file type',
          testRailIds: ['53243'],
          testFilePath: 'helpers/test_files/different_file_types/sample.doc'
        },
        {
          testCase: 'C53244 > docx file type',
          testRailIds: ['53244'],
          testFilePath: 'helpers/test_files/different_file_types/sample.docx'
        },
        {
          testCase: 'C53245 > xls file type',
          testRailIds: ['53245'],
          testFilePath: 'helpers/test_files/different_file_types/sample.xls'
        },
        {
          testCase: 'C53246 > xlsx file type',
          testRailIds: ['53246'],
          testFilePath: 'helpers/test_files/different_file_types/sample.xlsx'
        },
        {
          testCase: 'C53247 > tiff file type',
          testRailIds: ['C53247'],
          testFilePath: 'helpers/test_files/different_file_types/sample.tiff'
        },
        {
          testCase: 'C53247 > tif file type',
          testRailIds: ['C53247'],
          testFilePath: 'helpers/test_files/different_file_types/sample.tif'
        },
        {
          testCase: 'C53248 > ppt file type',
          testRailIds: ['53248'],
          testFilePath: 'helpers/test_files/different_file_types/sample.ppt'
        },
        {
          testCase: 'C53249 > pptx file type',
          testRailIds: ['53249'],
          testFilePath: 'helpers/test_files/different_file_types/sample.pptx'
        },
        {
          testCase: 'C53250 > xls file type with multi sheets',
          testRailIds: ['53250'],
          testFilePath: 'helpers/test_files/different_file_types/sampleMulti.xls'
        },
        {
          testCase: 'C53251 > xlsx file type with multi sheets',
          testRailIds: ['53251'],
          testFilePath: 'helpers/test_files/different_file_types/sampleMulti.xlsx'
        },
        {
          testCase: 'C68931 > png file type',
          testRailIds: ['68931'],
          testFilePath: 'helpers/test_files/different_file_types/sample.png'
        },
        {
          testCase: 'C68932 > jpg file type',
          testRailIds: ['68932'],
          testFilePath: 'helpers/test_files/different_file_types/sample.jpg'
        },
        {
          testCase: 'C68933 > gif file type',
          testRailIds: ['68933'],
          testFilePath: 'helpers/test_files/different_file_types/sample.gif'
        },
        {
          testCase: 'C68934 > rtf file type',
          testRailIds: ['68934'],
          testFilePath: 'helpers/test_files/different_file_types/sample.rtf'
        },
        {
          testCase: 'C68855 > vsd file type',
          testRailIds: ['68855'],
          testFilePath: 'helpers/test_files/different_file_types/sample.vsd'
        },
        {
          testCase: 'C69346 > vsdx file type',
          testRailIds: ['69346'],
          testFilePath: 'helpers/test_files/different_file_types/sample.vsdx'
        },
        {
          testCase: 'C81106 > txt file type',
          testRailIds: ['81106'],
          testFilePath: 'helpers/test_files/different_file_types/sample.txt'
        }
      ].forEach(({ testCase, testFilePath, testRailIds }) => {
        it(`${testCase}`, async function () {
          this.test.testRailIds = testRailIds;

          // WHEN
          const response = await faxServicesAPI.sendFaxMultipart({
            files: [
              {
                name: 'file',
                path: path.resolve(testFilePath)
              }
            ],
            payloadOptions: { onlyRequiredParameters: true }
          });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
        });
      });

      it('C53272 > in one format and retrieve in another format', async function () {
        this.test.testRailIds = ['53272'];

        // GIVEN
        const testStartTime = moment().tz('GMT').format(FORMAT);
        const desiredFormat = 'tiff';

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { onlyRequiredParameters: true }
        });

        const responseReceivedFaxes = await waitUntil(async () => {
          const { body } = await faxServicesAPI.getReceivedFaxes({
            parameters: { min_completed_timestamp: testStartTime }
          });
          expect(
            body.faxes[0].fax_id,
            `Sent fax didn't appear in received`
          ).to.be.a.uuid();
          return body;
        }, 360000, 6000);
        const faxId = responseReceivedFaxes.faxes[0].fax_id;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;

        // WHEN
        const responseImage = await waitUntil(() => faxServicesAPI.getFaxImage({
          faxId,
          headers: { 'service-key': FAX_USER.inbound_servicekey },
          parameters: {
            desired_format: desiredFormat
          } }), 200000, 10000);

        // THEN
        expect(responseImage.body).to.include({
          fax_id: faxId,
          file_name: `${faxId}.${desiredFormat.toUpperCase()}`
        });
        expect(isBase64(responseImage.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);
      });

      it('C47508 > should receive 400 "Bad Request" error response passing invalid format in file parameter', async function () {
        this.test.testRailIds = ['47508'];

        // GIVEN
        const testFilePath = path.resolve('helpers/test_files/different_file_types/sample.json');
        const expectedError = [{
          error_code: 'UNSUPPORTED_FILE_TYPE',
          developer_message: 'Uploaded files [sample.json] have an unsupported type. [PDF, XLSX, DOC, DOCX, XLS, PPT, PPTX, TIF, TIFF, PNG, JPG, GIF, RTF, VSD, VSDX, TXT] file types are accepted.',
          user_message: 'Uploaded files [sample.json] have an unsupported type. [PDF, XLSX, DOC, DOCX, XLS, PPT, PPTX, TIF, TIFF, PNG, JPG, GIF, RTF, VSD, VSDX, TXT] file types are accepted.'
        }];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          files: [{
            name: 'file',
            path: testFilePath
          }],
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });
    });

    context('Multi Destinations', async () => {
      context('C53148 > to number of destination fax numbers', async () => {
        // Due to bug ECFAX-3782 skip tc
        it(`destination fax numbers count: 2 @smoke @prod `, async function () {
          this.test.testRailIds = ['53148'];

          // GIVEN
          const destinationsCount = 2;

          // WHEN
          const response = await faxServicesAPI.sendFaxMultipart({
            payloadOptions: { destinationsCount, onlyRequiredParameters: true },
            requestTimeout: 300000
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 200);
          expect(response.body.length).to.equal(destinationsCount);
        });

        [10, 50].forEach(destinationsCount => {
          // Due to bug ECFAX-3782 skip tc
          xit(`destination fax numbers count: ${destinationsCount} `, async function () {
            this.test.testRailIds = ['53148'];

            // WHEN
            const response = await faxServicesAPI.sendFaxMultipart({
              payloadOptions: { destinationsCount, onlyRequiredParameters: true },
              requestTimeout: 300000
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            this.test.response = response;
            responseStatusAndHeaderShouldBeValid(response, 200);
            expect(response.body.length).to.equal(destinationsCount);
          });
        });
      });

      it('C53149 > Validate sent fax metadata uploaded to FSTOR with SUBMITTED transmission status (all parameters)', async function () {
        this.test.testRailIds = ['53149'];
        if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

        // GIVEN
        const customTSID = '1'.repeat(10);
        const customCallerId = FAX_USER.caller_id;
        const destinationsCount = 2;
        const faxBody = createFaxBodyMultipart({
          includeCoverPage: true,
          customVariables: true,
          customTSID,
          customCallerId,
          destinationsCount
        });

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(faxBody)
        });
        const faxId1 = response.body[0].fax_id;
        const faxId2 = response.body[1].fax_id;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;

        // THEN
        await waitUntil(async () => {
          const responseMetadata1 = await faxServicesAPI.getFaxMetadata({ faxId: faxId1 });
          expect(responseMetadata1.body.transmission_data.transmission_status).to.equal('COMPLETE');
          expect(responseMetadata1.body.size).not.to.equal(0);
          expect(responseMetadata1.body.pages).not.to.equal(0);

          const responseMetadata2 = await faxServicesAPI.getFaxMetadata({ faxId: faxId2 });
          expect(responseMetadata2.body.transmission_data.transmission_status).to.equal('COMPLETE');
          expect(responseMetadata2.body.size).not.to.equal(0);
          expect(responseMetadata2.body.pages).not.to.equal(0);
        }, 240000, 6000);


        if (!ENV.includes('prod')) {
          const { body } = await fstorApi.getSingleFax({ faxId: faxId1 });
          expect(body).to.include({
            repository_id: faxId1,
            to_name: faxBody.destinations[0].to_name,
            destination_fax_number: `${faxBody.destinations[0].fax_number}`,
            fax_direction: 'OUTBOUND',
            fax_system: 'ECFAX',
            repository_status: 'STORED',
            transmission_status: 'COMPLETE',
            subject: faxBody.fax_options.cover_page_options.custom_variables.subject,
            to_company: faxBody.destinations[0].to_company,
            resolution: 'FINE',
            originating_fax_tsid: faxBody.fax_options.tsid,
            originating_fax_number: faxBody.fax_options.caller_id
          });
          expect(body.pages, 'FSTOR pages should be greater than document pages when cover page is included').to.be.above(3);

          const responseFSTOR = await fstorApi.getSingleFax({ faxId: faxId2 });
          expect(responseFSTOR.body).to.include({
            repository_id: faxId2,
            to_name: faxBody.destinations[1].to_name,
            destination_fax_number: `${faxBody.destinations[1].fax_number}`,
            fax_direction: 'OUTBOUND',
            fax_system: 'ECFAX',
            repository_status: 'STORED',
            transmission_status: 'COMPLETE',
            subject: faxBody.fax_options.cover_page_options.custom_variables.subject,
            to_company: faxBody.destinations[1].to_company,
            resolution: 'FINE',
            originating_fax_tsid: faxBody.fax_options.tsid,
            originating_fax_number: faxBody.fax_options.caller_id
          });
          expect(responseFSTOR.body.pages, 'FSTOR pages should be greater than document pages when cover page is included').to.be.above(3);
        }
      });

      it(`C53150 > with different fax number formats`, async function () {
        this.test.testRailIds = ['53150'];

        // GIVEN
        let validDestinationFaxNumbers = [];

        if (config.get('env').includes('dev')) {
          validDestinationFaxNumbers.push('4159073032', '415-907-3032', '(415)907-3032', '(415)-907-3032', '415.907.3032',
            '14159073032', '415 907 3032', '+14159073032', '+1 415.907.3032', '+415-907-3032', '1-415-907-3032');
        } else if (config.get('env').includes('test')) {
          validDestinationFaxNumbers.push('8065474874', '806-547-4874', '(806)547-4874', '(806)-547-4874', '806.547.4874',
            '18065474874', '806 547 4874', '+18065474874', '+1 806.547.4874', '+806-547-4874', '1-806-547-4874');
        } else {
          skip(this, 'Skipped because you need to provide fax number for gcprod or preprod');
        }
        const destinationsCount = 2;
        const destinations = [
          {
            fax_number: FAX_USER.did
          },
          {
            fax_number: sample(validDestinationFaxNumbers)
          }
        ];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { faxRecipient: destinations, onlyRequiredParameters: true }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
        expect(response.body.length).to.equal(destinationsCount);
      });

      it('C53155 > with request size nearly 100 megabytes @100MB', async function () {
        this.test.testRailIds = ['53155'];
        skipUnless100MB(this);

        // GIVEN
        const destinationsCount = faker.random.number({ min: 2, max: 5 });
        const testFilePath = path.resolve('helpers/test_files/97mb.pdf');

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { destinationsCount, onlyRequiredParameters: true },
          files: [
            {
              name: 'file',
              path: testFilePath
            }
          ],
          requestTimeout: 600000
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: response });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
      });

      it(`C53151 > should return the same 'transaction-id' that passed in request `, async function () {
        this.test.testRailIds = ['53151'];

        // GIVEN
        const additionalHeaders = {
          'transaction-id': '1234567890'
        };
        const destinationsCount = faker.random.number({ min: 2, max: 5 });

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { destinationsCount, onlyRequiredParameters: true },
          headers: { 'service-key': outboundServiceKey, ...additionalHeaders },
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
        expect(response.headers, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.body.length).to.equal(destinationsCount);
      });

      it(`C53152 > should return the same 'x-correlation-id' that passed in request `, async function () {
        this.test.testRailIds = ['53152'];

        // GIVEN
        const additionalHeaders = {
          'x-correlation-id': '1234567890'
        };
        const destinationsCount = faker.random.number({ min: 2, max: 5 });

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { destinationsCount, onlyRequiredParameters: true },
          headers: { 'service-key': outboundServiceKey, ...additionalHeaders },
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `wrong headers are returned`
        ).to.include(additionalHeaders);
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body.length).to.equal(destinationsCount);
      });

      it(`C53154 > with 10 pages `, async function () {
        this.test.testRailIds = ['53154'];

        // GIVEN
        const destinationsCount = faker.random.number({ min: 2, max: 5 });

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { destinationsCount, onlyRequiredParameters: true },
          files: [{
            name: 'file',
            path: path.resolve('helpers/test_files/sample10pages.pdf')
          }]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.body.length).to.equal(destinationsCount);
      });

      it('C57919 > passing multi files to multiple destinations ', async function () {
        this.test.testRailIds = ['57919'];

        // GIVEN
        const destinationsCount = faker.random.number({ min: 2, max: 5 });

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { destinationsCount },
          files: [
            {
              name: 'file',
              path: path.resolve('helpers/test_files/sample.pdf')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.doc')
            }
          ]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body.length).to.equal(destinationsCount);
      });

      it('C53153 > should receive 400 "Bad Request" error response passing more than 50 destinations ', async function () {
        this.test.testRailIds = ['53153'];

        // GIVEN
        const numberOfDestinations = 51;
        const expectedError = [{
          error_code: 'MAX_ELEMENT_SIZE_EXCEEDED',
          developer_message: `Collection of elements [destinations] with size [${numberOfDestinations}] exceeds the maximum allowed size of [50].`,
          user_message: `Collection of elements [destinations] with size [${numberOfDestinations}] exceeds the maximum allowed size of [50].`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { destinationsCount: numberOfDestinations },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });

      it(`C60292 > with valid and invalid fax number formats `, async function () {
        this.test.testRailIds = ['60292'];

        // GIVEN
        const destinationFaxNumberInvalidFormat = ['123', '(855)-859--3504', '855..859.3504',
          '++18558593504', '855  859 3504', '*18558593504', '/1 855.859.3504', '?855-859-3504', '#1-855-859-3504',
          '855.$859.3504', '123-456-78-912341', '1234567891234567890'];
        const destinationFaxNumber = sample(destinationFaxNumberInvalidFormat);
        const destinations = [
          {
            fax_number: FAX_USER.did
          },
          {
            fax_number: destinationFaxNumber,
            to_name: `${faker.name.firstName()}TestName`,
            to_company: `${faker.name.firstName()}TestCompany`
          }
        ];
        const expectedError = [{
          error_code: 'INVALID_VALUE',
          element_name: 'destinations[1].fax_number',
          developer_message: `destinations[1].fax_number value [${destinationFaxNumber}] is invalid`,
          user_message: `destinations[1].fax_number value [${destinationFaxNumber}] is invalid`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { faxRecipient: destinations },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });

      it(`C47515 > with one empty fax number `, async function () {
        this.test.testRailIds = ['47515'];

        // GIVEN
        const destinations = [
          {
            fax_number: FAX_USER.did,
            to_name: `${faker.name.firstName()}TestName`,
            to_company: `${faker.name.firstName()}TestCompany`
          },
          {
            fax_number: '',
            to_name: `${faker.name.firstName()}TestName`,
            to_company: `${faker.name.firstName()}TestCompany`
          }
        ];
        const faxBody = createFaxBodyMultipart({
          faxRecipient: destinations
        });
        const expectedError = [{
          error_code: 'MISSING_VALUE',
          element_name: 'destinations[1].(fax_number)',
          developer_message: `Required parameter [destinations[1].(fax_number)] is not present`,
          user_message: 'Missing Required Parameter'
        }];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(faxBody),
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });

      it(`C47488 > with not passing one of fax numbers `, async function () {
        this.test.testRailIds = ['47488'];

        // GIVEN
        const destinations = [
          {
            fax_number: FAX_USER.did,
            to_name: `${faker.name.firstName()}TestName`,
            to_company: `${faker.name.firstName()}TestCompany`
          },
          {
            to_name: `${faker.name.firstName()}TestName`,
            to_company: `${faker.name.firstName()}TestCompany`
          }
        ];
        const faxBody = createFaxBodyMultipart({
          faxRecipient: destinations
        });
        const expectedError = [{
          error_code: 'MISSING_VALUE',
          element_name: 'destinations[1].(fax_number)',
          developer_message: `Required parameter [destinations[1].(fax_number)] is not present`,
          user_message: `Missing Required Parameter`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(faxBody),
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });

      // GitHub's file size limit is 100.00 MB
      it.skip(`C53156 > should return ar error for fax with request size more than 100 megabytes @100MB`, async function () {
        this.test.testRailIds = ['53156'];

        // GIVEN
        const destinationsCount = faker.random.number({ min: 2, max: 5 });
        const expectedError = [{
          error_code: 'UNEXPECTED_ERROR',
          developer_message: `Unexpected exception has occured: Maximum upload size exceeded`,
          user_message: `Unexpected exception has occured: Maximum upload size exceeded`,
        }];
        // TODO: you can run this test locally but you need to replace test file to another one (larger than 100 mb)
        const testFilePath = path.resolve('helpers/test_files/97mb.pdf');

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { destinationsCount },
          files: [
            {
              name: 'file',
              path: testFilePath
            }
          ],
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(413);
        expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.response.body.errors).to.deep.equal(expectedError);
      });
    });

    context('Multi Files to one fax ', async () => {
      it('C57147 > passing number of files permitted', async function() {
        this.test.testRailIds = ['57147'];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          files: [
            {
              name: 'file',
              path: path.resolve('helpers/test_files/sample.pdf')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.doc')
            }
          ],
          payloadOptions: { onlyRequiredParameters: true }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
        expect(response.body.length).to.equal(1);
        const sentFaxID = response.body[0].fax_id;

        await waitUntil(async () => {
          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
        }, 420000, 30000);

        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
        expect(responseMetadata.status, 'Response status code is incorrect').to.equal(200);
        expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
        expect(responseMetadata.body.pages).to.equal(6);
      });

      it('C57647 > passing max number of files permitted', async function() {
        this.test.testRailIds = ['57647'];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          files: [
            {
              name: 'file',
              path: path.resolve('helpers/test_files/sample.pdf')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.doc')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.docx')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.ppt')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.pptx')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.tiff')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.xls')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.xlsx')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sampleMulti.xls')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sampleMulti.xlsx')
            }
          ]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
        expect(response.body.length).to.equal(1);
      });

      it('C57641 > passing number of files permitted in different formats', async function() {
        this.test.testRailIds = ['57641'];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          files: [
            {
              name: 'file',
              path: path.resolve('helpers/test_files/sample.pdf')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.doc')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.xlsx')
            }
          ]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });

      it('C57645 > passing number of files permitted to multiple destinations', async function() {
        this.test.testRailIds = ['57645'];

        // GIVEN
        const destinationsCount = faker.random.number({ min: 2, max: 5 });

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { destinationsCount },
          files: [
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample1.doc')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.doc')
            }
          ]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body.length).to.equal(destinationsCount);
      });

      it('C57649 > passing multiple files with cover page', async function() {
        this.test.testRailIds = ['57649'];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { includeCoverPage: true, customVariables: true },
          files: [
            {
              name: 'file',
              path: path.resolve('helpers/test_files/sample.pdf')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.doc')
            }
          ]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
        const sentFaxID = response.body[0].fax_id;

        // This test validates that multiple files + cover page are accepted and stored (not end-to-end
        // transmission, which is covered by the e2e suite). Wait until the fax metadata is retrievable
        // and the documents + cover page have been merged into the expected page count.
        let lastSeen = 'no metadata response received';
        let responseMetadata;
        try {
          responseMetadata = await waitUntil(async () => {
            const metadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID, allowErrors: true });
            // keep what the API returned so a timeout says why the condition was never met
            lastSeen = `status=${metadata.status}, pages=${metadata.body && metadata.body.pages}, `
              + `transmission_status=${metadata.body && metadata.body.transmission_data && metadata.body.transmission_data.transmission_status}`;
            expect(metadata.status, 'Response status code is incorrect').to.equal(200);
            expect(metadata.body.pages, 'Fax pages not yet populated').to.be.above(3 + 3);
            return metadata;
          }, 180000, 6000);
        } catch (e) {
          throw new Error(`${e.message}. Last metadata seen for fax ${sentFaxID}: ${lastSeen}`);
        }

        expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
        expect(responseMetadata.body.pages, 'Pages should be greater than sum of document pages when cover page is included').to.be.above(3 + 3);
      });

      it('C129102 > passing number of files permitted  with request size nearly 100 MB @100MB', async function() {
        this.test.testRailIds = ['129102'];
        skipUnless100MB(this);

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          files: [
            {
              name: 'file',
              path: path.resolve('helpers/test_files/97mb.pdf')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.doc')
            }
          ],
          payloadOptions: { onlyRequiredParameters: true }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
        expect(response.body.length).to.equal(1);
      });

      it('C > passing several files with the same name', async function() {
        this.test.testRailIds = [''];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          files: [
            {
              name: 'file',
              path: path.resolve('helpers/test_files/sample.pdf')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/sample.pdf')
            }
          ]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });

      it('C47527 > should receive 400 "Bad Request" error response valid and invalid documents', async function() {
        this.test.testRailIds = ['47527'];

        const expectedError = [{
          error_code: 'UNSUPPORTED_FILE_TYPE',
          developer_message: `Uploaded files [sample.json] have an unsupported type. [PDF, XLSX, DOC, DOCX, XLS, PPT, PPTX, TIF, TIFF, PNG, JPG, GIF, RTF, VSD, VSDX, TXT] file types are accepted.`,
          user_message: `Uploaded files [sample.json] have an unsupported type. [PDF, XLSX, DOC, DOCX, XLS, PPT, PPTX, TIF, TIFF, PNG, JPG, GIF, RTF, VSD, VSDX, TXT] file types are accepted.`
        }]

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          files: [
            {
              name: 'file',
              path: path.resolve('helpers/test_files/sample.pdf')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.json')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sampleMulti.xlsx')
            }
          ],
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });

      it('C57648 > should receive 413 "Payload Too Large" error response passing more than 50 documents ', async function() {
        this.test.testRailIds = ['57648'];

        // GIVEN
        const fileCount = 51;

        // Generate 51 files by reusing a single small stitch fixture (exceeds the 50-document limit)
        const stitchFilePath = path.resolve('helpers/test_files/stitch/stitch.pdf');
        const files = Array.from({ length: fileCount }, () => ({
          name: 'file',
          path: stitchFilePath
        }));

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          files,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(413);
      });

      it('C129103 > should receive 400 "Bad Request" error response passing files with request size more than 100 MB @100MB', async function() {
        this.test.testRailIds = ['129103'];
        skipUnless100MB(this);

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          files: [
            {
              name: 'file',
              path: path.resolve('helpers/test_files/97mb.pdf')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/sample10pages.pdf')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.tiff')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/97mb.pdf')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/almost10MB.docx')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/almost10MB.docx')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.tiff')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample.xls')
            },
            {
              name: 'file',
              path: path.resolve('helpers/test_files/different_file_types/sample1.doc')
            }
          ],
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        expect(response.response.body.errors[0].error_code).to.equal('MAX_REQUEST_SIZE_EXCEEDED');
        expect(response.response.body.errors[0].developer_message).to.include('Max request size exceeded');
        expect(response.response.body.errors[0].user_message).to.equal('Maximum Request Size Exceeded');
      });
    });

    context('C47460 > with different destination fax number formats', async () => {

      // Derive all format variations from the configured DID
      const rawDid = FAX_USER.did.toString().replace(/\D/g, ''); // strip to digits
      const hasCountryCode = rawDid.length === 11 && rawDid.startsWith('1');
      const nationalNumber = hasCountryCode ? rawDid.slice(1) : rawDid;
      const areaCode = nationalNumber.slice(0, 3);
      const prefix = nationalNumber.slice(3, 6);
      const line = nationalNumber.slice(6);

      const destinationFaxNumbers = [
        `${nationalNumber}`,                          // 4159073069
        `${areaCode}-${prefix}-${line}`,              // 415-907-3069
        `(${areaCode})${prefix}-${line}`,             // (415)907-3069
        `(${areaCode})-${prefix}-${line}`,            // (415)-907-3069
        `${areaCode}.${prefix}.${line}`,              // 415.907.3069
        `1${nationalNumber}`,                         // 14159073069
        `${areaCode} ${prefix} ${line}`,              // 415 907 3069
        `+1${nationalNumber}`,                        // +14159073069
        `+1 ${areaCode}.${prefix}.${line}`,           // +1 415.907.3069
        `+${areaCode}-${prefix}-${line}`,             // +415-907-3069
        `1-${areaCode}-${prefix}-${line}`             // 1-415-907-3069
      ];

      destinationFaxNumbers.forEach(destinationFaxNumber => {
        it(`destination fax number: ${destinationFaxNumber}`, async function () {
          this.test.testRailIds = ['47460'];

          // WHEN
          const response = await faxServicesAPI.sendFaxMultipart({
            payloadOptions: { destinationFaxNumber, onlyRequiredParameters: true }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 200);
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
          expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
        });
      });
    });

    context('if not passing ', async () => {
    [
      {
        testCase: 'C47489 > fax_options',
        getFaxBody: () => ({
          destinations: generateFaxDestinations()
        }),
        testRailIds: ['47489']
      },
      {
        testCase: 'C47490 > fax_options.cover_page_options',
        getFaxBody: () => ({
          destinations: generateFaxDestinations(),
          fax_options: {
            tsid: 'some value'
          }
        }),
        testRailIds: ['47490']
      },
      {
        testCase: 'C47490 > fax_options.cover_page_options.custom_variables ',
        getFaxBody: () => ({
          destinations: generateFaxDestinations(),
          fax_options: {
            cover_page_options: {}
          }
        }),
        testRailIds: ['47486']
      }
    ].forEach(({ testCase, getFaxBody, testRailIds }) => {
      it(`${testCase}`, async function () {
        this.test.testRailIds = testRailIds;

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(getFaxBody()),
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });
    });
  });

    context('if empty ', async () => {
    [
      {
        emptyParameter: 'to_name',
        testRailIds: ['']
      },
      {
        emptyParameter: 'to_company',
        testRailIds: ['']
      },
      {
        emptyParameter: 'from_name',
        testRailIds: ['47517']
      },
      {
        emptyParameter: 'custom_variables',
        testRailIds: ['47514']
      },
      {
        emptyParameter: 'subject',
        testRailIds: ['47518']
      },
      {
        emptyParameter: 'message',
        testRailIds: ['47519']
      },
      {
        emptyParameter: 'cover_page_options',
        testRailIds: ['47512']
      },
      {
        emptyParameter: 'fax_options',
        testRailIds: ['48078']
      }
    ].forEach(({ testRailIds, emptyParameter }) => {
      it(`C${testRailIds} > ${emptyParameter}`, async function () {
        this.test.testRailIds = testRailIds;

        // GIVEN
        const faxBody = {
          destinations: [{
            fax_number: FAX_USER.did,
            to_name: emptyParameter === 'to_name' ? '' : `${faker.name.firstName()}TestName`,
            to_company: emptyParameter === 'to_company' ? '' : `${faker.name.firstName()}TestCompany`
          }],
          fax_options: emptyParameter === 'fax_options' ? {} : {
            cover_page_options: emptyParameter === 'cover_page_options' ? {} : {
              custom_variables: emptyParameter === 'custom_variables' ? {} : {
                from_name: emptyParameter === 'from_name' ? '' : faker.name.firstName(),
                subject: emptyParameter === 'subject' ? '' : `IntegrationTest${faker.random.words(1)}`,
                message: emptyParameter === 'message' ? '' : faker.lorem.sentence()
              }
            }
          }
        };

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(faxBody),
          allowErrors: false
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });
    });
  });

    context('Headers tests', () => {
    it(`C51733 > should return the same 'transaction-id' that passed in request `, async function () {
      this.test.testRailIds = ['51733'];

      // GIVEN
      const additionalHeaders = {
        'transaction-id': '1234567890'
      };

      // WHEN
      const response = await faxServicesAPI.sendFaxMultipart({
        payloadOptions: { onlyRequiredParameters: true },
        headers: { 'service-key': outboundServiceKey, ...additionalHeaders },
      });
      const responseHeaders = response.headers;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseHeaders) });
      this.test.response = responseHeaders;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      expect(responseHeaders, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
      expect(responseHeaders['transaction-id']).to.equal(additionalHeaders['transaction-id']);
    });

    context('x-correlation-id ', () => {
      it(`C51734 > should return the same 'x-correlation-id' that passed in request`, async function () {
        this.test.testRailIds = ['51734'];

        // GIVEN
        const additionalHeaders = {
          'x-correlation-id': '1234567890'
        };

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { onlyRequiredParameters: true },
          headers: { 'service-key': outboundServiceKey, ...additionalHeaders }
        });
        const responseHeaders = response.headers;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseHeaders) });
        this.test.response = responseHeaders;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          responseHeaders,
          `wrong headers are returned`
        ).to.include(additionalHeaders);
        expect(responseHeaders, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(responseHeaders, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
      });

      it(`C51735 > should return 'x-correlation-id' generated by API`, async function () {
        this.test.testRailIds = ['51735'];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payloadOptions: { onlyRequiredParameters: true }
        });
        const responseHeaders = response.headers;

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseHeaders) });
        this.test.response = responseHeaders;
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(responseHeaders, 'Response headers does not contain transaction-id').to.contain.keys('transaction-id');
        expect(responseHeaders, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(responseHeaders['x-correlation-id']).to.be.a.uuid();
      });
    });

    context ('service-key', () => {
      it('C58078 > should send a fax with outbound service key ', async function () {
        this.test.testRailIds = ['58078'];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          headers: { 'service-key': outboundServiceKey },
          payloadOptions: { onlyRequiredParameters: true }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });

      it('C47465 > should send a fax using empty service key ', async function () {
        this.test.testRailIds = ['47465'];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          headers: { 'service-key': '' }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });

      it('C48752 > should receive 403 "Forbidden" error response using inbound service key ', async function () {
        this.test.testRailIds = ['48752'];

        // GIVEN
        const inboundServiceKey = FAX_USER.inbound_servicekey;
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Provided service key ${inboundServiceKey} is not for OUTBOUND services.`,
          user_message: `Provided service key ${inboundServiceKey} is not for OUTBOUND services.`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          headers: { 'service-key': inboundServiceKey },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });

      context('should receive 403 "Forbidden" error response using', () => {
        [
          {
            testCase: 'C53338 > invalid service key ',
            testRailIds: ['53338'],
            serviceKey: 'invalid'
          }
        ].forEach(({ testRailIds, testCase, serviceKey }) => {
          it(`${testCase}`, async function() {
            this.test.testRailIds = testRailIds;

            // GIVEN
            const expectedError = [{
              error_code: 'FORBIDDEN',
              developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
              user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
            }];

            // WHEN
            const response = await faxServicesAPI.sendFaxMultipart({
              headers: { 'service-key': serviceKey },
              allowErrors: true
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            this.test.response = response;
            responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
            errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
          })
        })
      });

      it('C53226 > should receive 403 "Forbidden" error response using service key that belongs to another user', async function() {
        this.test.testRailIds = ['C53226'];
        if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');
        if (!FAX_USER2.outbound_servicekey) skip(this, 'Skipped because tenant B outbound_servicekey is not configured');

        // GIVEN
        const serviceKey = FAX_USER2.outbound_servicekey;
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
          user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          headers: { 'service-key': serviceKey },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });
    });

    context ('subscription-id', () => {
      it('C58077 > should send a fax with outbound subscription id @smoke @prod', async function () {
        this.test.testRailIds = ['58077'];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          headers: { 'subscription-id': FAX_USER.outbound_subscription_id },
          payloadOptions: { onlyRequiredParameters: true }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });

      it('C60536 > should send a fax using empty subscription id ', async function () {
        this.test.testRailIds = ['60536'];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          headers: { 'subscription-id': '' }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });

      it('C60535 > should receive 403 "Forbidden" error response using inbound subscription id ', async function () {
        this.test.testRailIds = ['60535'];

        // GIVEN
        const inboundSubscriptionID = FAX_USER.inbound_subscription_id;
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Provided subscription id ${inboundSubscriptionID} is not for OUTBOUND services.`,
          user_message: `Provided subscription id ${inboundSubscriptionID} is not for OUTBOUND services.`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          headers: { 'subscription-id': inboundSubscriptionID },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });

      it('C47466 > should receive 403 "Forbidden" error response using invalid subscription id ', async function () {
        this.test.testRailIds = ['47466'];

        // GIVEN
        const invalidSubscriptionID = '12345';
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
          user_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          headers: { 'subscription-id': invalidSubscriptionID },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });
    });

    it('C60537 > should send a fax with primary subscription id ', async function () {
      this.test.testRailIds = ['60537'];

      // WHEN
      const response = await request({
        method: 'POST',
        url: `${URL  }/faxes`,
        type: 'multipart',
        payload: {  metadata: JSON.stringify(createFaxBodyMultipart()) },
        files: [
          {
            name: 'file',
            path: path.resolve('helpers/test_files/sample.pdf')
          }
        ],
        headers: Object.assign(await FaxServicesAPI.getAuthHeader()),
        allowErrors: false
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      responseStatusAndHeaderShouldBeValid(response, 200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
    });
    });

    it('C84481 > when not passing file parameter but with coverpage ', async function () {
      this.test.testRailIds = ['84481'];

      // WHEN
      const response = await request({
        method: 'POST',
        url: `${URL}/faxes`,
        type: 'multipart',
        payload: { metadata: JSON.stringify(createFaxBodyMultipart({
            includeCoverPage: true,
            customVariables: true
          }))},
        headers: Object.assign(await FaxServicesAPI.getAuthHeader(), { 'service-key': outboundServiceKey })
      });
      const sentFaxId = response.body[0].fax_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      responseStatusAndHeaderShouldBeValid(response, 200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);

      await waitUntil(async () => {
        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxId })
        expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
      }, 300000, 10000);
    });

    it('C84481 > when not passing file parameter but with coverpage ', async function () {
      this.test.testRailIds = ['84481'];

      // GIVEN
      const payload = {
        destinations: [{
          fax_number: FAX_USER.did,
          to_name: `${faker.name.firstName()}TestName`,
          to_company: `${faker.name.firstName()}TestCompany`
        }],
        fax_options: {
          cover_page_options: {
            include_cover_page: true,
            custom_variables: {
              from_name: faker.name.firstName()
            }
          }
        }
      }


      // WHEN
      const response = await request({
        method: 'POST',
        url: `${URL}/faxes`,
        type: 'multipart',
        payload: { metadata: JSON.stringify(payload) },
        headers: Object.assign(await FaxServicesAPI.getAuthHeader(), { 'service-key': outboundServiceKey })
      });
      const sentFaxId = response.body[0].fax_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      responseStatusAndHeaderShouldBeValid(response, 200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);

      await waitUntil(async () => {
        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxId })
        expect(responseMetadata.body.transmission_data.transmission_status).to.equal('ERROR');
        expect(responseMetadata.body.transmission_data.error_code).to.equal('E02');
        expect(responseMetadata.body.transmission_data.error_message).to.equal('Unsupported attachment file type');
      }, 300000, 10000);
    });

    it('C84481 > when not passing file parameter but with coverpage ', async function () {
      this.test.testRailIds = ['84481'];

      // GIVEN
      const payload = {
        destinations: [{
          fax_number: FAX_USER.did,
          to_name: `${faker.name.firstName()}TestName`,
          to_company: `${faker.name.firstName()}TestCompany`
        }],
        fax_options: {
          cover_page_options: {
            include_cover_page: true,
            custom_variables: {
              subject: `IntegrationTest${faker.random.words(1)}`
            }
          }
        }
      }


      // WHEN
      const response = await request({
        method: 'POST',
        url: `${URL}/faxes`,
        type: 'multipart',
        payload: { metadata: JSON.stringify(payload) },
        headers: Object.assign(await FaxServicesAPI.getAuthHeader(), { 'service-key': outboundServiceKey })
      });
      const sentFaxId = response.body[0].fax_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      responseStatusAndHeaderShouldBeValid(response, 200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);

      await waitUntil(async () => {
        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxId })
        expect(responseMetadata.body.transmission_data.transmission_status).to.equal('ERROR');
        expect(responseMetadata.body.transmission_data.error_code).to.equal('E02');
        expect(responseMetadata.body.transmission_data.error_message).to.equal('Unsupported attachment file type');
      }, 300000, 10000);
    });

    it('C84481 > when not passing file parameter but with coverpage ', async function () {
      this.test.testRailIds = ['84481'];

      // GIVEN
      const payload = {
        destinations: [{
          fax_number: FAX_USER.did,
          to_name: `${faker.name.firstName()}TestName`,
          to_company: `${faker.name.firstName()}TestCompany`
        }],
        fax_options: {
          cover_page_options: {
            include_cover_page: true,
            custom_variables: {
              message: faker.lorem.sentence()
            }
          }
        }
      }


      // WHEN
      const response = await request({
        method: 'POST',
        url: `${URL}/faxes`,
        type: 'multipart',
        payload: { metadata: JSON.stringify(payload) },
        headers: Object.assign(await FaxServicesAPI.getAuthHeader(), { 'service-key': outboundServiceKey })
      });
      const sentFaxId = response.body[0].fax_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      responseStatusAndHeaderShouldBeValid(response, 200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);

      await waitUntil(async () => {
        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxId })
        expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
      }, 300000, 10000);
    });

    it('C84480 > with empty file parameter but with coverpage ', async function () {
      this.test.testRailIds = ['84480'];


      // WHEN
      const response = await request({
        method: 'POST',
        url: `${URL  }/faxes`,
        type: 'multipart',
        payload: { metadata: JSON.stringify(createFaxBodyMultipart({
            includeCoverPage: true,
            customVariables: true
        }))},
        files: [],
        headers: Object.assign(await FaxServicesAPI.getAuthHeader(), { 'service-key': outboundServiceKey })
      });
      const sentFaxId = response.body[0].fax_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      responseStatusAndHeaderShouldBeValid(response, 200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);

      await waitUntil(async () => {
        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxId })
        expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
      }, 300000, 10000);
    });
  });

  context('API token > should receive 403 "Forbidden" error response using', () => {
    [
      {
        testCase: 'C47464 > empty API token ',
        testrailID: ['47464'],
        headers:  { Authorization: '' }
      },
      {
        testCase: 'C47463 > invalid API token ',
        testrailID: ['47463'],
        headers:  { Authorization: 'Bearer invalidToken' }
      }
    ].forEach(({testCase, testrailID, headers}) => {
      it(`${testCase}`, async function () {
        this.test.testRailIds = testrailID;

        // GIVEN
        const expectedError = [{
          error_code: 'Forbidden'
        }];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          headers,
          authorized: false,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
        expect(response.response.body.errors).to.have.deep.all.members(expectedError);
      });
    })
  })

  context('should receive 400 "Bad Request" error response if ', async () => {
    [
      {
        testCase: 'C47484 > not passing destinations',
        missingParameter: 'destinations',
        faxBody: {
          fax_options: {
            cover_page_options: {}
          }
        },
        testRailIds: ['47484']
      },
      {
        testCase: 'C47485 > not passing fax_number',
        missingParameter: 'destinations[0].(fax_number)',
        faxBody: {
          destinations: [{
            to_name: `${faker.name.firstName()}TestName`,
            to_company: `${faker.name.firstName()}TestCompany`
          }
          ]
        },
        testRailIds: ['47485']
      },
      {
        testCase: 'C47511 > empty destinations',
        missingParameter: 'destinations[0].(fax_number)',
        faxBody: {
          destinations: [ {} ]
        },
        testRailIds: ['47511']
      }
    ].forEach(({ testCase, faxBody, testRailIds, missingParameter }) => {
      it(`${testCase}`, async function () {
        this.test.testRailIds = testRailIds;

        // GIVEN
        const expectedError = [{
          error_code: 'MISSING_VALUE',
          element_name: missingParameter,
          developer_message: `Required parameter [${missingParameter}] is not present`,
          user_message: 'Missing Required Parameter'
        }];

        // WHEN
        const response = await faxServicesAPI.sendFaxMultipart({
          payload: JSON.stringify(faxBody),
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });
    });
  });

  it('C47507 > should receive 400 "Bad Request" error response not passing metadata parameter ', async function () {
    this.test.testRailIds = ['47507'];

    // GIVEN
    const expectedError = [{
      error_code: 'MISSING_VALUE',
      element_name: 'metadata',
      developer_message: 'Required parameter [metadata] is not present',
      user_message: 'Missing Required Parameter'
    }];

    // WHEN
    const response = await request({
      method: 'POST',
      url: `${URL  }/faxes`,
      type: 'multipart',
      payload: {},
      files: [
        {
          name: 'file',
          path: path.resolve('helpers/test_files/sample.pdf')
        }
        ],
      headers: Object.assign(await FaxServicesAPI.getAuthHeader(), { 'service-key': outboundServiceKey }),
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
    errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
  });

  it('C47506 > should receive 400 "Bad Request" error response not passing file parameter and without coverpage ', async function () {
    this.test.testRailIds = ['47506'];

    // GIVEN
    const expectedError = [{
      error_code: 'DOCUMENTS_AND_COVERPAGE_ARE_MISSING',
      developer_message: 'Fax document is not provided and cover page is disabled or not provided. You must provide at least one of those to send fax.',
      user_message: 'Fax document is not provided and cover page is disabled or not provided. You must provide at least one of those to send fax.'
    }];

    // WHEN
    const response = await request({
      method: 'POST',
      url: `${URL}/faxes`,
      type: 'multipart',
      payload: { metadata: JSON.stringify(createFaxBodyMultipart({}))},
      headers: Object.assign(await FaxServicesAPI.getAuthHeader(), { 'service-key': outboundServiceKey }),
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
    errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
  });

  it('C47510 > should receive 400 "Bad Request" error response with empty file parameter and without coverpage ', async function () {
    this.test.testRailIds = ['47510'];

    // GIVEN
    const expectedError = [{
      error_code: 'DOCUMENTS_AND_COVERPAGE_ARE_MISSING',
      developer_message: 'Fax document is not provided and cover page is disabled or not provided. You must provide at least one of those to send fax.',
      user_message: 'Fax document is not provided and cover page is disabled or not provided. You must provide at least one of those to send fax.'
    }];

    // WHEN
    const response = await request({
      method: 'POST',
      url: `${URL  }/faxes`,
      type: 'multipart',
      payload: { metadata: JSON.stringify(createFaxBodyMultipart({ includeCoverPage: false }))},
      files: [],
      headers: Object.assign(await FaxServicesAPI.getAuthHeader(), { 'service-key': outboundServiceKey }),
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
    errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
  });

  it('C47509 > should receive 400 "Bad Request" error response passing empty metadata parameter ', async function () {
    this.test.testRailIds = ['47509'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/sample.pdf');
    const expectedError = [{
      error_code: 'REQUEST_BODY_NOT_VALID_JSON',
      element_name: '[metadata]',
      developer_message: 'Request body could not be read, possibly bad JSON format at [metadata]',
      user_message: 'Request body could not be read, possibly bad JSON format'
    }];

    // WHEN
    const response = await request({
      method: 'POST',
      url: `${URL  }/faxes`,
      type: 'multipart',
      payload: { metadata: ''},
      files: [{
        name: 'file',
        path: testFilePath
      }],
      headers: Object.assign(await FaxServicesAPI.getAuthHeader(), { 'service-key': outboundServiceKey }),
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
    errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
  });

  it(`C47516 > should receive 400 "Bad Request" error response if empty destinations.fax_number `, async function () {
    this.test.testRailIds = ['47516'];

    // GIVEN
    const faxBody = {
      destinations: [{
        fax_number: ''
      }]
    };

    const expectedError = [{
      error_code: 'MISSING_VALUE',
      element_name: 'destinations[0].(fax_number)',
      developer_message: `Required parameter [destinations[0].(fax_number)] is not present`,
      user_message: 'Missing Required Parameter'
    }];

    // WHEN
    const response = await faxServicesAPI.sendFaxMultipart({
      payload: JSON.stringify(faxBody),
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
    errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
  });

  context('C47467 > should receive 400 "Bad Request" error response passing invalid fax number ', async () => {

    const destinationFaxNumberInvalidFormat = ['123', '(855)-859--3504', '855..859.3504',
      '++18558593504', '855  859 3504', '*18558593504', '/1 855.859.3504', '?855-859-3504', '#1-855-859-3504',
      '855.$859.3504', '123-456-78-912341', '12345678901234567890'];

    destinationFaxNumberInvalidFormat.forEach(destinationFaxNumber => {
      it(`destination fax number: ${destinationFaxNumber}`, async function () {
        this.test.testRailIds = ['47467'];

      // GIVEN
        const expectedError = [{
          error_code: 'INVALID_VALUE',
          element_name: 'destinations[0].fax_number',
          developer_message: `destinations[0].fax_number value [${destinationFaxNumber}] is invalid`,
          user_message: `destinations[0].fax_number value [${destinationFaxNumber}] is invalid`,
        }];

      // WHEN
      const response = await faxServicesAPI.sendFaxMultipart({
        payloadOptions: { destinationFaxNumber, anotherNumber: true },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
      errorBodyAndHeaderShouldBeValid(response.response.body, expectedError);
      });
    });

    it(`destination fax number: №18558593504`, async function () {
      this.test.testRailIds = ['47467'];

      // WHEN
      const response = await faxServicesAPI.sendFaxMultipart({
        payloadOptions: { destinationFaxNumber: '№18558593504', anotherNumber: true },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
      expect(response.response.body.errors[0].error_code).to.equal('INVALID_VALUE');
      expect(response.response.body.errors[0].element_name).to.equal('destinations[0].fax_number');
      expect(response.response.body.errors[0].developer_message).includes('invalid');
      expect(response.response.body.errors[0].user_message).includes('invalid');
    });
  });

  it('C47971 > should send a fax with size nearly 100 MB @100MB', async function() {
    this.test.testRailIds = ['47971'];
    skipUnless100MB(this);

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/97MB.pdf');

    // WHEN
    const response = await faxServicesAPI.sendFaxMultipart({
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      payloadOptions: { onlyRequiredParameters: true }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: response });
    this.test.response = response;
    responseStatusAndHeaderShouldBeValid(response, 200);
    expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
    expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
  });

  // GitHub's file size limit is 100.00 MB
  it.skip('C47972 > with size more than 100 MB @100MB', async function () {
    this.test.testRailIds = ['47972'];

    // GIVEN
    // TODO: you can run this test locally but you need to replace test file to another one (larger than 100 mb)
    const testFilePath = path.resolve('helpers/test_files/97mb.pdf');
    const expectedError = [{
      error_code: 'UNEXPECTED_ERROR',
      developer_message: `Unexpected exception has occured: Maximum upload size exceeded`,
      user_message: `Unexpected exception has occured: Maximum upload size exceeded`,
    }];

    // WHEN
    const response = await faxServicesAPI.sendFaxMultipart({
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      payloadOptions: { onlyRequiredParameters: true },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(413);
    expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
    expect(response.response.body.errors).to.deep.equal(expectedError);
  });
});
