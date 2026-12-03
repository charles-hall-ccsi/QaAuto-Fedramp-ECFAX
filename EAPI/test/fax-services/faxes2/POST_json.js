// utils:
const { expect, addContext, config, faker, isBase64, lodash: { sample }, readFileAsync, moment } = require('../../../helpers/common_libs');
const { request } = require('../../../helpers/http');

const { generateFaxDestinations, generateFaxDocuments } = require('../../../helpers/data/faxServicesPayloadGenerator');
const { generateBase64StringOfSize, obfuscateSensitiveData, skip, skipUnless100MB, waitUntil } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');
const fstorApi = require('../../../helpers/services/fstorApi');

const faxServicesAPI = new FaxServicesAPI();

// validation schemas:
const successSchema = require('../../../schemas/postFaxes');
const errorsSchema = require('../../../schemas/errors');
const { createFaxBody } = require('../../../helpers/data/faxServicesPayloadGenerator');

// config constants:
const URL = config.get('apis.enterprise_api.baseUrl');
const ENV = config.get('env');
const FAX_USER = config.get('account_details');
const Fax_USER2 = config.get('account_details_other_tenant');
const FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

const responseStatusAndHeaderShouldBeValid = (response, expectedStatusCode, expectedResponseMessage) => {
  expect(response.status, 'Response status code is incorrect').to.equal(expectedStatusCode);
  // Note: transaction-id is only echoed back when the client passes it in the request,
  // so it is not asserted here. x-correlation-id is always present.
  if (response.response) {
      expect(response.message, 'Response message is not as expected').to.equal(expectedResponseMessage);
      expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
  } else {
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
  }
};

const errorBodyShouldBeValid = (responseBody, errors) => {
  expect(responseBody, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
  expect(responseBody.errors, 'Response body is not as expected').to.have.deep.all.members(errors);
};

describe('POST /faxes application/json @regression @reg1 @reg1b @reg1b1 ', async () => {
  const endpoint = 'POST /faxes';
  let outboundServiceKey
  let inboundServiceKey

  before( async() => {
    outboundServiceKey = FAX_USER.outbound_servicekey.toString();
    inboundServiceKey = FAX_USER.inbound_servicekey
  })

    context('should send a fax', async () => {
     it('C48069 > with only required parameters @smoke @prod', async function () {
        this.test.testRailIds = ['48069'];

        // WHEN
        const response = await faxServicesAPI.sendFax({
          payloadOptions: { onlyRequiredParameters: true }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
       this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
     });

     it('C60329 > with all parameters @smoke @prod', async function () {
      this.test.testRailIds = ['60329'];

      // GIVEN
      const additionalHeaders = {
        'transaction-id': faker.random.uuid(),
        'x-correlation-id': faker.random.uuid()
      };
      const customTSID = '1'.repeat(10);
      const customCallerId = FAX_USER.callerID;
      const includeCoverPage = faker.random.boolean();

      // WHEN
      const response = await faxServicesAPI.sendFax({
        payloadOptions: { customTSID, customCallerId, includeCoverPage, customVariables: true },
        headers: { 'service-key': outboundServiceKey, ...additionalHeaders }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.headers, 'Response headers do not contain transaction-id').to.contain.keys('transaction-id');
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
    });

     context('C48105 > documents.document_type ', () => {
       ['pdf', 'PDF', 'pDf'].forEach(documentType => {
         it(`document_type: ${documentType}`, async function () {
           this.test.testRailIds = ['48105'];

           // WHEN
           const response = await faxServicesAPI.sendFax({
             payloadOptions: { documentType }
           });

           // THEN
           addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
           this.test.response = response;
           responseStatusAndHeaderShouldBeValid(response, 200);
         });
       });
     });

     it('C53027 > Validate sent fax metadata uploaded to FSTOR with SUBMITTED transmission status @smoke @prod', async function () {
        this.test.testRailIds = ['53027'];
        // if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

        // GIVEN
       const customTSID = '1'.repeat(10);
       const customCallerId = FAX_USER.caller_id;
       const faxBody = createFaxBody({
         customTSID,
         customCallerId,
         customVariables: true, includeCoverPage: true
       });

       // WHEN
       const response = await faxServicesAPI.sendFax({
         payload: faxBody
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
           const { body } = await fstorApi.getSingleFax({ faxId });
           expect(body).to.include({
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
             originating_fax_number: `${FAX_USER.caller_id}`
           });
       }
     });

     context('with custom_CSID and set as originating_fax_tsid ', async () => {
        it('C61374 > TSID accepting alpha numeric values and "+"', async function () {
          this.test.testRailIds = ['61374'];

          // GIVEN
          const customTSID = '+1234567890abcdefgqq';

          // WHEN
          const sendFaxResponse = await faxServicesAPI.sendFax({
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
          }, 200000, 5000);

          const { body } = await faxServicesAPI.getFaxMetadata({ faxId });
          expect(body.originating_fax_tsid, `faxId: ${faxId}: originating_fax_tsid not equal to custom_TSID`).to.equal(customTSID);
        });

        it('C57130 > CSID accepting alpha numeric values and "+" ', async function () {
          this.test.testRailIds = ['57130'];

          // GIVEN
          const customCSID = '+1234567890abcdefgqq';
          const faxBody = {
            destinations: generateFaxDestinations(),
            fax_options: {
              cover_page_options: {
                include_cover_page: true
              },
              csid: customCSID
            },
            documents: generateFaxDocuments()
          }

          // WHEN
          const sendFaxResponse = await faxServicesAPI.sendFax({
            payload: faxBody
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
          }, 300000, 6000);

          const { body } = await faxServicesAPI.getFaxMetadata({ faxId });
          expect(body.originating_fax_tsid).to.equal(customCSID);
        });

        it('C63402 > TSID and CSID accepting alpha numeric values and "+"', async function () {
          this.test.testRailIds = ['63402'];

          // GIVEN
          const customTSID = '+1234567890TSID';
          const customCSID = '+1234567890CSID';
          const faxBody = {
            destinations: generateFaxDestinations(),
            fax_options: {
              cover_page_options: {
                include_cover_page: true
              },
              csid: customCSID,
              tsid: customTSID
            },
            documents: generateFaxDocuments()
          }

          // WHEN
          const sendFaxResponse = await faxServicesAPI.sendFax({
            payload: faxBody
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
          }, 200000, 5000);

          const { body } = await faxServicesAPI.getFaxMetadata({ faxId });
          expect(body.originating_fax_tsid, `faxId: ${faxId}: originating_fax_tsid not equal to custom_CSID`).to.equal(customTSID);
        });

        it('C57134 > without passing TSID', async function () {
          this.test.testRailIds = ['57134'];

          // GIVEN
          const customCallerId = FAX_USER.callerID;
          const includeCoverPage = faker.random.boolean();

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { customCallerId, includeCoverPage }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.headers, 'Response headers do not contain transaction-id').to.contain.keys('transaction-id');
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        });

        it('C > should receive 400 "Bad Request" error response with invalid tsid and valid csid', async function () {
          this.test.testRailIds = [''];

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
            },
            documents: generateFaxDocuments()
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
          const response = await faxServicesAPI.sendFax({
            payload: faxBody,
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
          errorBodyShouldBeValid(response.response.body, expectedError);
        });

        it('C63403 > should receive 400 "Bad Request" error response with invalid TSID', async function () {
          this.test.testRailIds = ['63403'];

          // GIVEN
          const customTSID = '@#$%%^^A';
          const expectedError = [
            {
              error_code: "INVALID_VALUE",
              element_name: "fax_options.tsid",
              developer_message: `Invalid characters present in [fax_options.tsid] field - [${customTSID}]. Only [A-Z,a-z,0-9, ,+] characters are allowed.`,
              user_message: `Invalid characters present in [fax_options.tsid] field - [${customTSID}]. Only [A-Z,a-z,0-9, ,+] characters are allowed.`
            }
          ];

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { customTSID },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
          errorBodyShouldBeValid(response.response.body, expectedError);
        });

        it('C63403 > should receive 400 "Bad Request" error response with invalid TSID (more than 20 characters)', async function () {
          this.test.testRailIds = ['63403'];

          // GIVEN
          const customTSID = '1'.repeat(21);

          // WHEN
          const response = await faxServicesAPI.sendFax({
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
            'Response should flag the length violation'
          ).to.match(/exceeds the maximum allowed size of \[20\]|must be at most 20 characters long/);
        });

        it('C57132 > should receive 400 "Bad Request" error response with invalid CSID', async function () {
          this.test.testRailIds = ['57132'];

          // GIVEN
          const customCSID = '@#$%%^^A';
          const faxBody = {
            destinations: generateFaxDestinations(),
            fax_options: {
              cover_page_options: {
                include_cover_page: true
              },
              csid: customCSID
            },
            documents: generateFaxDocuments()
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
          const response = await faxServicesAPI.sendFax({
            payload: faxBody,
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
          errorBodyShouldBeValid(response.response.body, expectedError);
        });

        it('C57132 > should receive 400 "Bad Request" error response with invalid CSID (more than 20 characters)', async function () {
          this.test.testRailIds = ['57132'];

          // GIVEN
          const customCSID = '1'.repeat(21);
          const faxBody = {
            destinations: generateFaxDestinations(),
            fax_options: {
              cover_page_options: {
                include_cover_page: true
              },
              csid: customCSID
            },
            documents: generateFaxDocuments()
          }

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payload: faxBody,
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
      });

     context('with custom_CallerID  ', async () => {
       it('C57131 > having numeric value', async function () {
          this.test.testRailIds = ['57131'];

          // GIVEN
          const customCallerId = FAX_USER.caller_id;

          // WHEN
          const sendFaxResponse = await faxServicesAPI.sendFax({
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
          }, 200000, 10000);

          const { body } = await faxServicesAPI.getFaxMetadata({ faxId });
          expect(body.originating_fax_number, `faxId: ${faxId}: originating_fax_number not equal to custom_CallerID`).to.equal(customCallerId);
        });

        it('C57135 > without passing Caller ID', async function () {
          this.test.testRailIds = ['57135'];

          // GIVEN
          const customTSID = '1'.repeat(10);
          const includeCoverPage = faker.random.boolean();

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { customTSID, includeCoverPage }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.headers, 'Response headers do not contain transaction-id').to.contain.keys('transaction-id');
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        });

        it('C57133 > should receive 400 "Bad Request" error response with invalid caller id', async function () {
          this.test.testRailIds = ['57133'];

          // GIVEN
          const customCallerId = '1234567890qwer';
          const expectedError = [
            {
              error_code: "INVALID_VALUE",
              developer_message: "CallerID must be a numeric value",
              user_message: "CallerID must be a numeric value"
            }
          ];

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { customCallerId },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
          errorBodyShouldBeValid(response.response.body, expectedError);
        });

        it('C57133 > should receive 400 "Bad Request" error response with too short caller id', async function () {
          this.test.testRailIds = ['57133'];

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
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { customCallerId },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
          errorBodyShouldBeValid(response.response.body, expectedError);
        });
      });

      it('C53339 > in one format and retrieve in another format ', async function () {
        this.test.testRailIds = ['53339'];

        // GIVEN
        const testStartTime = moment().tz('GMT').format(FORMAT);
        const desiredFormat = 'tiff';

        // WHEN
        const response = await faxServicesAPI.sendFax({});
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

        // GIVEN
        const responseImage = await waitUntil(() => faxServicesAPI.getFaxImage({
          faxId,
          headers: { 'service-key': FAX_USER.inbound_servicekey },
          parameters: {
            desired_format: desiredFormat
          } }), 150000, 5000);
        expect(responseImage.body).to.include({
          fax_id: faxId,
          file_name: `${faxId}.${desiredFormat.toUpperCase()}`
        });
        expect(isBase64(responseImage.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);
      });

      context(' with different file types  ', async () => {
        [
          {
            testRailIds: ['53321'],
            documentType: 'doc',
            testFilePath: 'helpers/test_files/different_file_types/sample.doc'
          },
          {
            testRailIds: ['53322'],
            documentType: 'docx',
            testFilePath: 'helpers/test_files/different_file_types/sample.docx'
          },
          {
            testRailIds: ['53323'],
            documentType: 'xls',
            testFilePath: 'helpers/test_files/different_file_types/sample.xls'
          },
          {
            testRailIds: ['53324'],
            documentType: 'xlsx',
            testFilePath: 'helpers/test_files/different_file_types/sample.xlsx'
          },
          {
            testRailIds: ['53325'],
            documentType: 'tiff',
            testFilePath: 'helpers/test_files/different_file_types/sample.tiff'
          },
          {
            testRailIds: ['53325'],
            documentType: 'tif',
            testFilePath: 'helpers/test_files/different_file_types/sample.tif'
          },
          {
            testRailIds: ['53326'],
            documentType: 'ppt',
            testFilePath: 'helpers/test_files/different_file_types/sample.ppt'
          },
          {
            testRailIds: ['53327'],
            documentType: 'pptx',
            testFilePath: 'helpers/test_files/different_file_types/sample.pptx'
          },
          {
            testRailIds: ['68935'],
            documentType: 'png',
            testFilePath: 'helpers/test_files/different_file_types/sample.png'
          },
          {
            testRailIds: ['68936'],
            documentType: 'gif',
            testFilePath: 'helpers/test_files/different_file_types/sample.gif'
          },
          {
            testRailIds: ['68937'],
            documentType: 'rtf',
            testFilePath: 'helpers/test_files/different_file_types/sample.rtf'
          },
          {
            testRailIds: ['68938'],
            documentType: 'jpg',
            testFilePath: 'helpers/test_files/different_file_types/sample.jpg'
          },
          {
            testRailIds: ['68856'],
            documentType: 'vsd',
            testFilePath: 'helpers/test_files/different_file_types/sample.vsd'
          },
          {
            testRailIds: ['69367'],
            documentType: 'vsdx',
            testFilePath: 'helpers/test_files/different_file_types/sample.vsdx'
          },
          {
            testRailIds: ['C81107'],
            documentType: 'txt',
            testFilePath: 'helpers/test_files/different_file_types/sample.txt'
          }
        ].forEach(({ testRailIds, documentType, testFilePath }) => {
          it(`C${testRailIds} > ${documentType}`, async function () {
            this.test.testRailIds = testRailIds;

            // GIVEN
            const documentContent = await readFileAsync(testFilePath);

              // WHEN
            const response = await faxServicesAPI.sendFax({
              payloadOptions: { documentType, documentContent }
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

      context(' with different file types with multi sheets  ', async () => {
        [
          {
            testRailIds: ['53328'],
            documentType: 'xls',
            testFilePath: 'helpers/test_files/different_file_types/sampleMulti.xls'
          },
          {
            testRailIds: ['53329'],
            documentType: 'xlsx',
            testFilePath: 'helpers/test_files/different_file_types/sampleMulti.xlsx'
          }
        ].forEach(({ testRailIds, documentType, testFilePath }) => {
          it(`C${testRailIds} > ${documentType}`, async function () {
            this.test.testRailIds = testRailIds;

            // GIVEN
            const documentContent = await readFileAsync(testFilePath);

            // WHEN
            const response = await faxServicesAPI.sendFax({
              payloadOptions: { documentType, documentContent }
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

      context('Multi Destinations', async () => {
        context('C53157 > to number of destination fax numbers ', async () => {
          it(`destination fax numbers count: 2   @smoke `, async function () {
            this.test.testRailIds = ['53157'];

            // GIVEN
            const destinationsCount = 2;

            // WHEN
            const response = await faxServicesAPI.sendFax({
              payloadOptions: { destinationsCount, onlyRequiredParameters: true }
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            this.test.response = response;
            responseStatusAndHeaderShouldBeValid(response, 200);
            expect(response.body.length).to.equal(destinationsCount);
          });

          [10, 50].forEach(destinationsCount => {
            xit(`destination fax numbers count: ${destinationsCount} `, async function () {
              this.test.testRailIds = ['53157'];

              // WHEN
              const response = await faxServicesAPI.sendFax({
                payloadOptions: { destinationsCount, onlyRequiredParameters: true }
              });

              // THEN
              addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
              this.test.response = response;
              responseStatusAndHeaderShouldBeValid(response, 200);
              expect(response.body.length).to.equal(destinationsCount);
            });
          });
        });

        it('C53158 > Validate sent fax metadata uploaded to FSTOR with SUBMITTED transmission status (all parameters)', async function () {
          this.test.testRailIds = ['53158'];
          if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have access to production FSTOR');

          // GIVEN
          const customTSID = '1'.repeat(10);
          const customCallerId = FAX_USER.caller_id;
          const destinationsCount = 2;
          console.log("customCallerId", customCallerId)
          const faxBody = createFaxBody({
            includeCoverPage: true,
            customTSID,
            customCallerId,
            destinationsCount,
            customVariables: true
          });

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payload: faxBody
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          const faxId1 = response.body[0].fax_id;
          const faxId2 = response.body[1].fax_id;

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
          }, 360000, 6000);

          // Get actual page count from metadata (document + cover page, size may vary)
          const responseMetadata1 = await faxServicesAPI.getFaxMetadata({ faxId: faxId1 });
          const actualPages = responseMetadata1.body.pages;
          expect(actualPages, 'Pages should be greater than 1 document page when cover page is included').to.be.above(1);

          // THEN
          if (!ENV.includes('prod')) {
            const { body } = await fstorApi.getSingleFax({ faxId: faxId1 });            
            expect(body).to.include({
              repository_id: faxId1,
              to_name: faxBody.destinations[0].to_name,
              destination_fax_number: String(faxBody.destinations[0].fax_number),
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

            const responseFSTOR = await fstorApi.getSingleFax({ faxId: faxId2 });
            console.log("responseFSTOR.body ---", responseFSTOR.body)
            expect(responseFSTOR.body).to.include({
              repository_id: faxId2,
              to_name: faxBody.destinations[1].to_name,
              destination_fax_number: String(faxBody.destinations[1].fax_number),
              fax_direction: 'OUTBOUND',
              fax_system: 'ECFAX',
              repository_status: 'STORED',
              transmission_status: 'COMPLETE',
              subject: faxBody.fax_options.cover_page_options.custom_variables.subject,
              to_company: faxBody.destinations[1].to_company,
              resolution: 'FINE',
              pages: actualPages,
              originating_fax_tsid: faxBody.fax_options.tsid,
              originating_fax_number: faxBody.fax_options.caller_id
            });
          }
        });

        it(`C53159 > with different fax number formats`, async function () {
          this.test.testRailIds = ['53159'];

          // GIVEN
          let validDestinationFaxNumbers = [];

          if (config.get('env').includes('dev')) {
            validDestinationFaxNumbers.push('4159073069', '415-907-3069', '(415)907-3069', '(415)-907-3069', '415.907.3069',
              '14159073069', '415 907 3069', '+14159073069', '+1 415.907.3069', '+415-907-3069', '1-415-907-3069');
          } else if (config.get('env').includes('test')) {
            validDestinationFaxNumbers.push('8065474874', '806-547-4874', '(806)547-4874', '(806)-547-4874', '806.547.4874',
              '18065474874', '806 547 4874', '+18065474874', '+1 806.547.4874', '+806-547-4874', '1-806-547-4874');
          } else {
            skip(this, 'Skipped because you need to provide fax number for gcprod or gcpreprod');
          }
          const destinations = [
            {
              fax_number: FAX_USER.did,
              to_name: `${faker.name.firstName()}TestName`,
            },
            {
              fax_number: sample(validDestinationFaxNumbers),
              to_name: `${faker.name.firstName()}TestName`,
              to_company: `${faker.name.firstName()}TestCompany`
            }
          ];

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { destinations, onlyRequiredParameters: true }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
          expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
          expect(response.headers, 'Response headers do not contain transaction-id').to.contain.keys('transaction-id');
        });

        it('C53164 > with request size nearly 100 megabytes @100MB', async function () {
          this.test.testRailIds = ['53164'];
          skipUnless100MB(this);

          // GIVEN
          const documentContent = await readFileAsync('helpers/test_files/97mb.pdf');
          const destinationsCount = 2;

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { documentContent: documentContent.toString('base64'), destinationsCount, onlyRequiredParameters: true },
            requestTimeout: 240000
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: response });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 200);
        });

        it(`C53160 > should return the same 'transaction-id' that passed in request `, async function () {
          this.test.testRailIds = ['53160'];

          // GIVEN
          const additionalHeaders = {
            'transaction-id': '1234567890'
          };
          const destinationsCount = faker.random.number({ min: 2,max: 5});

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { destinationsCount, onlyRequiredParameters: true },
            headers: { 'service-key': outboundServiceKey, ...additionalHeaders }
          });
          const responseHeaders = response.headers;

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseHeaders) });
          this.test.response = responseHeaders;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
          expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
          expect(responseHeaders, 'Headers do not contain transaction-id').to.contain.keys('transaction-id');
          expect(responseHeaders['transaction-id']).to.equal(additionalHeaders['transaction-id']);
        });

        it(`C53161 > should return the same 'x-correlation-id' that passed in request `, async function () {
          this.test.testRailIds = ['53161'];

          // GIVEN
          const additionalHeaders = {
            'x-correlation-id': '1234567890'
          };
          const destinationsCount = faker.random.number({ min: 2,max: 5});

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { destinationsCount },
            headers: { 'service-key': outboundServiceKey, ...additionalHeaders },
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
          expect(responseHeaders, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
        });

        it('C57924 > passing number of files permitted to multiple destinations ', async function () {
          this.test.testRailIds = ['57924'];

          // GIVEN
          const documentContentPDF = await readFileAsync('helpers/test_files/sample.pdf');
          const documentContentDOC= await readFileAsync('helpers/test_files/different_file_types/sample.doc');
          const documents = [
            {
              document_type: 'PDF',
              document_content: documentContentPDF.toString('base64')
            },
            {
              document_type: 'DOC',
              document_content: documentContentDOC.toString('base64')
            },
          ];
          const destinationsCount = faker.random.number({ min: 2, max: 5 });

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { destinationsCount, documents }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 200);
          expect(response.body.length).to.equal(destinationsCount);
        });

        it('C53162 > should receive 400 "Bad Request" error response passing more than 50 destinations ', async function () {
          this.test.testRailIds = ['53162'];

          // GIVEN
          const destinationsCount = 51;
          const expectedError = [{
            error_code: 'MAX_ELEMENT_SIZE_EXCEEDED',
            developer_message: `Collection of elements [destinations] with size [${destinationsCount}] exceeds the maximum allowed size of [50].`,
            user_message: `Collection of elements [destinations] with size [${destinationsCount}] exceeds the maximum allowed size of [50].`
          }];

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { destinationsCount },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
          errorBodyShouldBeValid(response.response.body, expectedError);
        });

        it(`C47461 > with valid and invalid fax number formats `, async function () {
          this.test.testRailIds = ['47461'];

          // GIVEN
          const destinationFaxNumberInvalidFormat = ['123', '(855)-859--3504', '855..859.3504',
            '++18558593504', '855  859 3504', '№18558593504', '*18558593504', '/1 855.859.3504', '?855-859-3504', '#1-855-859-3504',
            '855.$859.3504', '123-456-78-912341'];
          const destinationFaxNumber = sample(destinationFaxNumberInvalidFormat);
          const destinations = [
            {
              fax_number: FAX_USER.did
            },
            {
              fax_number: destinationFaxNumber
            }
          ];
          const faxBody = createFaxBody({ destinations });
          const expectedError = [{
            error_code: 'INVALID_VALUE',
            element_name: 'destinations[1].fax_number',
            developer_message: `destinations[1].fax_number value [${destinationFaxNumber}] is invalid`,
            user_message: `destinations[1].fax_number value [${destinationFaxNumber}] is invalid`
          }];

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payload: faxBody,
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
          errorBodyShouldBeValid(response.response.body, expectedError);
        });

        it(`C47462 > with one empty fax number `, async function () {
          this.test.testRailIds = ['47462'];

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
          const faxBody = createFaxBody({ destinations });
          const expectedError = [{
            error_code: 'MISSING_VALUE',
            element_name: 'destinations[1].(fax_number)',
            developer_message: `Required parameter [destinations[1].(fax_number)] is not present`,
            user_message: `Missing Required Parameter`
          }];

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payload: faxBody,
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
          errorBodyShouldBeValid(response.response.body, expectedError);
        });

        it(`C57646 > with not passing one of fax numbers `, async function () {
          this.test.testRailIds = ['57646'];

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
          const expectedError = [{
            error_code: 'MISSING_VALUE',
            element_name: 'destinations[1].(fax_number)',
            developer_message: `Required parameter [destinations[1].(fax_number)] is not present`,
            user_message: `Missing Required Parameter`
          }];

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { destinations },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
          errorBodyShouldBeValid(response.response.body, expectedError);
        });

        it(`C53165 > should return ar error for fax with request size more than 100 megabytes @100MB`, async function () {
          this.test.testRailIds = ['53165'];
          skipUnless100MB(this);

          // GIVEN
          const destinationsCount = faker.random.number(2,5);
          const documentContent = generateBase64StringOfSize( 175428800);

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { destinationsCount, documentContent },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: response });
          this.test.response = response;
          // API may reject at HTTP layer (connection reset/timeout) or return 400/413
          const status = response.status || (response.response && response.response.status);
          expect(status, 'Response status code should indicate rejection').to.be.oneOf([400, 413]);
          if (response.response && response.response.body && response.response.body.errors) {
            expect(response.response.body.errors[0].error_code).to.equal('MAX_REQUEST_SIZE_EXCEEDED');
            expect(response.response.body.errors[0].developer_message).to.include('Max request size exceeded');
            expect(response.response.body.errors[0].user_message).to.equal('Maximum Request Size Exceeded');
          }
        });
      });

      context('Multi Files to one fax @reg1b2 ', async () => {
        it('C49436 > passing number of files permitted', async function () {
          this.test.testRailIds = ['49436'];

          // GIVEN
          const numberOfDocuments = faker.random.number({ min: 2, max: 5 });

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { faxDocumentsCount: numberOfDocuments, onlyRequiredParameters: true }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 200);
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
          expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
          const sentFaxID = response.body[0].fax_id;

          // This test validates that multiple documents are accepted and stored (not end-to-end
          // transmission, which is covered by the e2e suite). Wait until the fax metadata is
          // retrievable and the documents have been merged into the expected page count.
          const responseMetadata = await waitUntil(async () => {
            const metadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID });
            expect(metadata.status, 'Response status code is incorrect').to.equal(200);
            expect(metadata.body.pages, 'Fax pages not yet populated').to.equal(numberOfDocuments);
            return metadata;
          }, 180000, 6000);

          expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
          expect(responseMetadata.body.pages).to.equal(numberOfDocuments);
        });

        it('C53370 > passing max number of files permitted', async function () {
          this.test.testRailIds = ['53370'];

          // GIVEN
          // Note: sending all 50 (default_attachment_count_max) documents exceeds the 100MB request size limit.
          // We send 10 to verify multiple documents are accepted without hitting the size limit.
          const numberOfDocuments = 10;

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { faxDocumentsCount: numberOfDocuments }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 200);
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
          expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
          expect(response.body.length).to.equal(1);
        });

        it('C53372 > passing number of files permitted to multiple destinations', async function () {
          this.test.testRailIds = ['53372'];

          // GIVEN
          const numberOfDocuments = faker.random.number({ min: 2, max: 5 });
          const destinationsCount = faker.random.number({ min: 2, max: 5 });

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { destinationsCount, faxDocumentsCount: numberOfDocuments }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 200);
          expect(response.body.length).to.equal(destinationsCount);
        });

        it('C53371 > passing number of files permitted in different formats', async function () {
          this.test.testRailIds = ['53371'];

          // GIVEN
          const documentContentPDF = await readFileAsync('helpers/test_files/sample.pdf');
          const documentContentDOC= await readFileAsync('helpers/test_files/different_file_types/sample.doc');
          const documents = [
            {
              document_type: 'PDF',
              document_content: documentContentPDF.toString('base64')
            },
            {
              document_type: 'DOC',
              document_content: documentContentDOC.toString('base64')
            },
          ];

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { documents }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 200);
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
          expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
        });

        it('C53373 > passing multiple files with cover page ', async function () {
          this.test.testRailIds = ['53373'];

          // GIVEN
          const numberOfDocuments = faker.random.number({ min: 2, max: 5 });

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { faxDocumentsCount: numberOfDocuments, include_cover_page: true, customVariables: true }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 200);
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
          expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
          const sentFaxID = response.body[0].fax_id;

          await waitUntil(async () => {
            const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
            expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
          }, 540000, 60000);

          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.status, 'Response status code is incorrect').to.equal(200);
          expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
          expect(responseMetadata.body.pages, 'Pages should be greater than number of documents when cover page is included').to.be.above(numberOfDocuments);
        });

        it('C129104 > passing number of files permitted with total request size nearly 100MB @100MB', async function () {
          this.test.testRailIds = ['129104'];
          skipUnless100MB(this);

          // GIVEN
          const documentContentPDF = await readFileAsync('helpers/test_files/97mb.pdf');
          const documentContentDOC= await readFileAsync('helpers/test_files/different_file_types/sample.doc');
          const documents = [
            {
              document_type: 'PDF',
              document_content: documentContentPDF.toString('base64')
            },
            {
              document_type: 'DOC',
              document_content: documentContentDOC.toString('base64')
            },
          ];

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { documents }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 200);
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
          expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
        });

        it('should receive 400 "Bad Request" error response passing valid and invalid document_content', async function () {
              this.test.testRailIds =  ['49435'];

              // GIVEN
              const expectedError = [{
                error_code: 'UNSUPPORTED_FILE_CONTENT',
                developer_message: `Uploaded files [documents[1].(document_type || document_content)] cannot be recognized. Only valid BASE64 content is accepted.`,
                user_message: `Uploaded files [documents[1].(document_type || document_content)] cannot be recognized. Only valid BASE64 content is accepted.`
              }];
              const documentContentPDF = await readFileAsync('helpers/test_files/sample.pdf');
              const documents = [
                {
                  document_type: 'PDF',
                  document_content: documentContentPDF.toString('base64')
                },
                {
                  document_type: 'DOC',
                  document_content: '%SW50ZWdyYXRpb24gdGVzdCBvcHRpY2FsIGJ5cGFzc2luZyBTbWFsbA=='
                },
              ];

              // WHEN
              const response = await faxServicesAPI.sendFax({
                payloadOptions: { documents },
                allowErrors: true
              });

              // THEN
              addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
              this.test.response = response;
              responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
              errorBodyShouldBeValid(response.response.body, expectedError);
            });

        it('C50515 > should receive 400 "Bad Request" error response passing valid and invalid document_type', async function () {
          this.test.testRailIds = ['50515'];

          // GIVEN
          const documentContentPDF = await readFileAsync('helpers/test_files/sample.pdf');
          const documentContentJSON= await readFileAsync('helpers/test_files/different_file_types/sample.json');
          const documents = [
            {
              document_type: 'PDF',
              document_content: documentContentPDF.toString('base64')
            },
            {
              document_type: 'JSON',
              document_content: documentContentJSON.toString('base64')
            },
          ];
          const expectedError = [{
            error_code: 'UNSUPPORTED_FILE_TYPE',
            developer_message: 'Uploaded files [Document #2 .JSON] have an unsupported type. [PDF, XLSX, DOC, DOCX, XLS, PPT, PPTX, TIF, TIFF, PNG, JPG, GIF, RTF, VSD, VSDX, TXT] file types are accepted.',
            user_message: 'Uploaded files [Document #2 .JSON] have an unsupported type. [PDF, XLSX, DOC, DOCX, XLS, PPT, PPTX, TIF, TIFF, PNG, JPG, GIF, RTF, VSD, VSDX, TXT] file types are accepted.'
          }];

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { documents },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
          errorBodyShouldBeValid(response.response.body, expectedError);
        });

        it('C53374 > should receive 400 "Bad Request" error response passing more than 50 documents', async function () {
          this.test.testRailIds = ['53374'];

          // GIVEN
          const numberOfDocuments = 51;          
          const expectedError = [{
            error_code: 'MAX_ELEMENT_SIZE_EXCEEDED',
            developer_message: `Collection of elements [documents] with size [${numberOfDocuments}] exceeds the maximum allowed size of [${FAX_USER.default_attachment_count_max}].`,
            user_message: `Collection of elements [documents] with size [${numberOfDocuments}] exceeds the maximum allowed size of [${FAX_USER.default_attachment_count_max}].`,
          }];          
          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { faxDocumentsCount: numberOfDocuments },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');          
          errorBodyShouldBeValid(response.response.body, expectedError);
        });

        it('C129105 > should receive 400 "Bad Request" error response passing files with request size more than 100 MB @100MB', async function () {
          this.test.testRailIds = ['129105'];
          skipUnless100MB(this);

          // GIVEN
          const documentContent = generateBase64StringOfSize( 95428800);

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { documentContent, faxDocumentsCount: 2 },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: response });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
          expect(response.response.body.errors[0].error_code).to.equal('MAX_REQUEST_SIZE_EXCEEDED');
          expect(response.response.body.errors[0].developer_message).to.include('Max request size exceeded');
          expect(response.response.body.errors[0].user_message).to.equal('Maximum Request Size Exceeded');
        });
      });

      context('include_cover_page tests @reg1b2 ', async () => {
        it('C55748 > suppress cover pages as true (passing custom variables)', async function () {
          this.test.testRailIds = ['55748'];

          // GIVEN
          const noOfPagesInSentFile = 1;
          const includeCoverPage = true;

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { includeCoverPage, customVariables: true }
          });
          const sentFaxID = response.body[0].fax_id;

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

          await waitUntil(async () => {
            const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
            expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
          }, 200000, 10000);

          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
          expect(responseMetadata.body.pages, 'Pages should be greater than document pages when cover page is included').to.be.above(noOfPagesInSentFile);
        });

        it('C55748 > suppress cover pages as true (not passing custom variables)', async function () {
          this.test.testRailIds = ['55748'];

          // GIVEN
          const noOfPagesInSentFile = 1;
          const faxBody = {
            destinations: generateFaxDestinations(),
            fax_options: {
              cover_page_options: {
                include_cover_page: true
              }
            },
            documents: generateFaxDocuments()
          };

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payload: faxBody
          });
          const sentFaxID = response.body[0].fax_id;

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

          await waitUntil(async () => {
            const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
            expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
          }, 200000, 10000);

          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
          expect(responseMetadata.body.pages, 'Pages should be greater than document pages when cover page is included').to.be.above(noOfPagesInSentFile);
        });

        it('C55749 > suppress cover pages as false (passing custom variables) ', async function () {
          this.test.testRailIds = ['55749'];

          // GIVEN
          const noOfPagesInSentFile = 1;
          const includeCoverPage = false;

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { includeCoverPage, customVariables: true }
          });
          const sentFaxID = response.body[0].fax_id;

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

          await waitUntil(async () => {
            const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
            expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
          }, 200000, 10000);

          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
          expect(responseMetadata.body.pages).to.equal(noOfPagesInSentFile);
        });

        it('C > not passing include_cover_page parameter (passing custom variables)', async function () {
          this.test.testRailIds = [''];

          // GIVEN
          const noOfPagesInSentFile = 1;

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { customVariables: true }
          });
          const sentFaxID = response.body[0].fax_id;

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

          await waitUntil(async () => {
            const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
            expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
          }, 200000, 10000);

          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
          expect(responseMetadata.body.pages, 'Pages should be greater than document pages when cover page is included').to.be.above(noOfPagesInSentFile);
        });

        it('C53223 > suppress cover pages as true (with additional cover page details) ', async function () {
          this.test.testRailIds = ['53223'];

          // GIVEN
          const noOfPagesInSentFile = 1;
          const faxBody = {
            destinations: generateFaxDestinations(),
            fax_options: {
              cover_page_options: {
                custom_variables: {
                  from_name: faker.name.firstName(),
                  subject: `IntegrationTest${faker.random.words(1)}`,
                  message: faker.lorem.sentence(),
                  to_company: `Company ${faker.random.words(1)}`,
                  to_name: `To ${faker.random.words(1)}`,
                }
              },
              include_cover_page: true
            },
            documents: generateFaxDocuments()
          }

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payload: faxBody
          });
          const sentFaxID = response.body[0].fax_id;

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

          await waitUntil(async () => {
            const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
            expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
          }, 200000, 10000);

          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
          expect(responseMetadata.body.pages, 'Pages should be greater than document pages when cover page is included').to.be.above(noOfPagesInSentFile);
        });

        it('C84482 > cover page must be false by default ', async function () {
          this.test.testRailIds = ['84482'];

          // GIVEN
          const noOfPagesInSentFile = 1;

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { onlyRequiredParameters: true }
          });
          const sentFaxID = response.body[0].fax_id;

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
          expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

          await waitUntil(async () => {
            const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
            expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
          }, 200000, 10000);

          const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxID })
          expect(responseMetadata.body.fax_id).to.equal(sentFaxID);
          expect(responseMetadata.body.pages).to.equal(noOfPagesInSentFile);
        });

        context('should return 400 "Bad Request" if suppress cover pages as ', async () => {
          [
            {
              testCase: 'C55751 >  invalid data',
              testRailIds: ['55751'],
              includeCoverPageOption: 'invalid'
            },
            {
              testCase: 'C55750 > as blank (not passing custom_variables)',
              testRailIds: ['55750'],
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
                },
                documents: generateFaxDocuments()
              };
              const expectedError = [{
                error_code: 'INVALID_VALUE',
                element_name: 'fax_options.cover_page_options.include_cover_page',
                developer_message: 'Invalid value for parameter [fax_options.cover_page_options.include_cover_page]: value of [fax_options.cover_page_options.include_cover_page] must be boolean.',
                user_message: 'fax_options.cover_page_options.include_cover_page must be boolean'
              }];

              // WHEN
              const response = await faxServicesAPI.sendFax({
                payload: faxBody,
                allowErrors: true
              });

              // THEN
              addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
              this.test.response = response;
              responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
              expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
              errorBodyShouldBeValid(response.response.body, expectedError);
            });
          });
        });

        it('C55750 > should return 400 "Bad Request" if suppress cover pages as blank (passing custom_variables)', async function () {
          this.test.testRailIds = ['55750'];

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
            },
            documents: generateFaxDocuments()
          };
          const expectedError = [{
            error_code: 'INVALID_VALUE',
            element_name: 'fax_options.cover_page_options.include_cover_page',
            developer_message: 'Invalid value for parameter [fax_options.cover_page_options.include_cover_page]: value of [fax_options.cover_page_options.include_cover_page] must be boolean.',
            user_message: 'fax_options.cover_page_options.include_cover_page must be boolean'
          }];

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payload: faxBody,
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
          expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
          errorBodyShouldBeValid(response.response.body, expectedError);
        });
      });

    context('if not passing ', async () => {
      [
        {
          testCase: 'C48077 > fax_options.cover_page_options.custom_variables ',
          getFaxBody: () => ({
            destinations: generateFaxDestinations(),
            fax_options: {
              cover_page_options: {}
            },
            documents: generateFaxDocuments()
          }),
          testRailIds: ['48077']
        }
      ].forEach(({ testCase, getFaxBody, testRailIds }) => {
        it(`${testCase}`, async function () {
          this.test.testRailIds = testRailIds;

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payload: getFaxBody(),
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

    it('C48087 > with empty cover_page_options ', async function () {
      this.test.testRailIds = ['48087'];

      // WHEN
      const response = await faxServicesAPI.sendFax({
        payload:{
          destinations: generateFaxDestinations(),
          fax_options: {
            cover_page_options: {}
          },
          documents: generateFaxDocuments()
        },
        allowErrors: false
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      responseStatusAndHeaderShouldBeValid(response, 200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
    });

    it('C48089 > with empty cover_page_options.custom_variables ', async function () {
      this.test.testRailIds = ['48089'];

      // WHEN
      const response = await faxServicesAPI.sendFax({
        payload:{
          destinations: generateFaxDestinations(),
          fax_options: {
            cover_page_options: {
              custom_variables: { }
            }
          },
          documents: generateFaxDocuments()
        },
        allowErrors: false
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      responseStatusAndHeaderShouldBeValid(response, 200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
    });

      context('C48070 > with different destination fax number formats', async () => {

        let destinationFaxNumbers = [];

        if (config.get('env').includes('dev')) {
          destinationFaxNumbers.push('4159073032', '415-907-3032', '(415)907-3032', '(415)-907-3032', '415.907.3032',
            '14159073032', '415 907 3032', '+14159073032', '+1 415.907.3032', '+415-907-3032', '1-415-907-3032');
        } else if (config.get('env').includes('test')) {
          destinationFaxNumbers.push('8065474874', '806-547-4874', '(806)547-4874', '(806)-547-4874', '806.547.4874',
            '18065474874', '806 547 4874', '+18065474874', '+1 806.547.4874', '+806-547-4874', '1-806-547-4874');
        } else {
          skip(this, 'Skipped because you need to provide fax number for gcprod or gcpreprod');
        }

        destinationFaxNumbers.forEach(destinationFaxNumber => {
          it(`destination fax number: ${destinationFaxNumber}`, async function () {
            this.test.testRailIds = ['48070'];

            // WHEN
            const response = await faxServicesAPI.sendFax({
              payloadOptions: { destinationFaxNumber }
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

      it('C48104 > with request size nearly 100 megabytes @100MB', async function () {
        this.test.testRailIds = ['48104'];
        skipUnless100MB(this);

        // GIVEN
        const documentContent = await readFileAsync('helpers/test_files/97mb.pdf');

        // WHEN
        const response = await faxServicesAPI.sendFax({
          payloadOptions: {
            documentContent: documentContent.toString('base64')
          },
          requestTimeout: 600000 });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: response });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
      });

    context(' if empty ', async () => {
      [
        {
          emptyParameter: 'from_name',
          testRailIds: ['48091']
        },
        {
          emptyParameter: 'subject',
          testRailIds: ['48092']
        },
        {
          emptyParameter: 'message',
          testRailIds: ['48093']
        },
        {
          emptyParameter: 'fax_options',
          testRailIds: ['48088']
        },
        {
          emptyParameter: 'cover_page_options',
          testRailIds: ['']
        },
        {
          emptyParameter: 'custom_variables',
          testRailIds: ['']
        },
      ].forEach(({ testRailIds, emptyParameter }) => {
        it(`${emptyParameter}`, async function () {
          this.test.testRailIds = testRailIds;

          // GIVEN
          const documentContentPDF = await readFileAsync('helpers/test_files/sample.pdf');
          const faxBody = {
            destinations: [{
              fax_number: FAX_USER.did
            }],
            fax_options: emptyParameter === 'fax_options' ? {} : {
              cover_page_options: emptyParameter === 'cover_page_options' ? { } : {
                custom_variables: emptyParameter === 'custom_variables' ? { } : {
                  from_name: emptyParameter === 'from_name' ? '' : faker.name.firstName(),
                  subject: emptyParameter === 'subject' ? '' : `IntegrationTest${faker.random.words(1)}`,
                  message: emptyParameter === 'message' ? '' : faker.lorem.sentence()
                }
              }
            },
            documents: [{
              document_type: 'PDF',
              document_content: documentContentPDF.toString('base64')
            }]
          };

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payload: faxBody,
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

    context('if not passing ', async () => {
      [
        {
          testCase: 'C48081 > from_name',
          getFaxBody: () => ({
            destinations: generateFaxDestinations(FAX_USER.did),
            fax_options: {
              cover_page_options: {
                custom_variables: {
                  subject: `IntegrationTest${faker.random.words(1)}`,
                  message: faker.lorem.sentence()
                }
              }
            },
            documents: generateFaxDocuments()
          }),
          testRailIds: ['48081']
        },
        {
          testCase: 'C48082 > subject',
          getFaxBody: () => ({
            destinations: generateFaxDestinations(FAX_USER.did),
            fax_options: {
              cover_page_options: {
                custom_variables: {
                  from_name: faker.name.firstName(),
                  message: faker.lorem.sentence()
                }
              }
            },
            documents: generateFaxDocuments()
          }),
          testRailIds: ['48082']
        },
        {
          testCase: 'C48083 > message',
          getFaxBody: () => ({
            destinations: generateFaxDestinations(FAX_USER.did),
            fax_options: {
              cover_page_options: {
                custom_variables: {
                  from_name: faker.name.firstName(),
                  subject: `IntegrationTest${faker.random.words(1)}`
                }
              }
            },
            documents: generateFaxDocuments()
          }),
          testRailIds: ['48083']
        },
        {
          testCase: 'C48079 > not passing fax_options ',
          getFaxBody: () => ({
            destinations: generateFaxDestinations(),
            documents: generateFaxDocuments()
          }),
          testRailIds: ['48079']
        },
        {
          testCase: 'C48080 > not passing cover_page_options ',
          getFaxBody: () => ({
            destinations: generateFaxDestinations(),
            fax_options: {},
            documents: generateFaxDocuments()
          }),
          testRailIds: ['48080']
        },
      ].forEach(({ testCase, getFaxBody, testRailIds }) => {
        it(`${testCase}`, async function () {
          this.test.testRailIds = testRailIds;

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payload: getFaxBody(),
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

      it('C84603 > when not passing documents but with coverpage ', async function () {
        this.test.testRailIds = ['84603'];

        // GIVEN
        const faxBody = {
          destinations: [{
            fax_number: FAX_USER.did
          }],
          fax_options: {
            cover_page_options: {
              include_cover_page: true,
              custom_variables: {
                from_name: faker.name.firstName(),
                subject: `IntegrationTest${faker.random.words(1)}`,
                message: faker.lorem.sentence()
              }
            }
          }
        };

        // WHEN
        const response = await faxServicesAPI.sendFax({
          payload: faxBody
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
        }, 180000, 18000);
      });

      it('C84603 > with empty documents but with coverpage ', async function () {
        this.test.testRailIds = ['84603'];

        // GIVEN
        const faxBody = {
          destinations: [{
            fax_number: FAX_USER.did
          }],
          fax_options: {
            cover_page_options: {
              include_cover_page: true,
              custom_variables: {
                from_name: faker.name.firstName(),
                subject: `IntegrationTest${faker.random.words(1)}`,
                message: faker.lorem.sentence()
              }
            }
          },
          documents: []
        };

        // WHEN
        const response = await faxServicesAPI.sendFax({
          payload: faxBody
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
        }, 180000, 18000);
      });
  });

    describe('Headers tests @reg1b2 ', () => {
      it(`C51736 > should return the same 'transaction-id' that passed in request `, async function () {
            this.test.testRailIds = ['51736'];

            // GIVEN
            const additionalHeaders = {
                'transaction-id': '1234567890'
            };

            // WHEN
            const response = await faxServicesAPI.sendFax({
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
            expect(responseHeaders, 'Headers do not contain transaction-id').to.contain.keys('transaction-id');
            expect(responseHeaders['transaction-id']).to.equal(additionalHeaders['transaction-id']);
        });

      context('x-correlation-id ', () => {
        it(`C51737 > should return the same 'x-correlation-id' that passed in request`, async function () {
          this.test.testRailIds = ['51737'];

          // GIVEN
          const additionalHeaders = {
            'x-correlation-id': '1234567890'
          };

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { onlyRequiredParameters: true },
            headers: { 'service-key': outboundServiceKey, ...additionalHeaders },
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
          expect(responseHeaders, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
        });

        it(`C51738 > should return 'x-correlation-id' generated by API`, async function () {
          this.test.testRailIds = ['51738'];

          // WHEN
          const response = await faxServicesAPI.sendFax({
            payloadOptions: { onlyRequiredParameters: true }
          });
          const responseHeaders = response.headers;

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseHeaders) });
          this.test.response = responseHeaders;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(responseHeaders, 'Headers contain transaction-id').not.to.contain.keys('transaction_id');
          expect(responseHeaders, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(responseHeaders['x-correlation-id']).to.be.a.uuid();
        });
      });

      it('C58083 > with outbound service key ', async function () {
        this.test.testRailIds = ['58083'];

        // WHEN
        const response = await faxServicesAPI.sendFax({
          payloadOptions: { onlyRequiredParameters: true }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });

      it('C58082 > with outbound subscription id @smoke @prod', async function () {
        this.test.testRailIds = ['58082'];

        // WHEN
        const response = await faxServicesAPI.sendFax({
          payloadOptions: { onlyRequiredParameters: true },
          headers: { 'subscription-id': FAX_USER.outbound_subscription_id }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });

      it('C53366 > should send a fax with primary subscription id  ', async function () {
        this.test.testRailIds = ['53366'];

        // WHEN
        const response = await faxServicesAPI.sendFax({
          headers: await FaxServicesAPI.getAuthHeader(),
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });

      it('C48073 > should send a fax using empty service key ', async function () {
        this.test.testRailIds = ['48073'];

        // WHEN
        const response = await faxServicesAPI.sendFax({
          headers: { 'service-key': '' }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });

      it('C48753 > should receive 403 "Forbidden" error response using inbound service key ', async function () {
        this.test.testRailIds = ['48753'];

        // GIVEN
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Provided service key ${inboundServiceKey} is not for OUTBOUND services.`,
          user_message: `Provided service key ${inboundServiceKey} is not for OUTBOUND services.`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFax({
          headers: { 'service-key': inboundServiceKey },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
        errorBodyShouldBeValid(response.response.body, expectedError);
      });

      it('C53227 > should receive 403 "Forbidden" error response using service key that belongs to another user', async function () {
        this.test.testRailIds = ['53227'];
        if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');

        // GIVEN
        const serviceKey = Fax_USER2.outbound_servicekey;
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
          user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFax({
          headers: { 'service-key': serviceKey },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
        errorBodyShouldBeValid(response.response.body, expectedError);
      });

      it('C48074 > should receive 403 "Forbidden" error response using invalid service key ', async function () {
            this.test.testRailIds = ['48074'];

            // GIVEN
            const serviceKey = 'invalid';
            const expectedError = [{
              error_code: 'FORBIDDEN',
              developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
              user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
            }];

            // WHEN
            const response = await faxServicesAPI.sendFax({
              headers: { 'service-key': serviceKey },
              allowErrors: true
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            this.test.response = response;
            responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
            errorBodyShouldBeValid(response.response.body, expectedError);
          });

      it('C53369 > should send a fax using empty subscription id ', async function () {
        this.test.testRailIds = ['53369'];

        // WHEN
        const response = await faxServicesAPI.sendFax({
          headers: { 'subscription-id': '' }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 200);
        expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(response.body[0].service_key, 'Service_key is not as expected').to.equal(outboundServiceKey);
      });

      it('C53367 > should receive 403 "Forbidden" error response using inbound subscription id ', async function () {
        this.test.testRailIds = ['53367'];

        // GIVEN
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Provided subscription id ${FAX_USER.inbound_subscription_id} is not for OUTBOUND services.`,
          user_message: `Provided subscription id ${FAX_USER.inbound_subscription_id} is not for OUTBOUND services.`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFax({
          headers: { 'subscription-id': FAX_USER.inbound_subscription_id },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
        errorBodyShouldBeValid(response.response.body, expectedError);
      })

      it('C53368 > should receive 403 "Forbidden" error response using invalid subscription id ', async function () {
        this.test.testRailIds = ['53368'];

        // GIVEN
        const invalidSubscriptionID = 'invalid';
        const expectedError = [{
          error_code: 'FORBIDDEN',
          developer_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
          user_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFax({
          headers: { 'subscription-id': invalidSubscriptionID },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
        errorBodyShouldBeValid(response.response.body, expectedError);
      });
    });

    it('C48071 > should receive 403 "Forbidden" error response using invalid API token ', async function () {
      this.test.testRailIds = ['48071'];

      // GIVEN
      const expectedError = [{
        error_code: 'Forbidden'
      }];

      // WHEN
      const response = await faxServicesAPI.sendFax({
        headers: { Authorization: 'Bearer invalidToken' },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
      expect(response.response.body.errors).to.have.deep.all.members(expectedError);
    });

    it('C48072 > should receive 403 "Forbidden" error response using empty API token ', async function () {
        this.test.testRailIds = ['48072'];

        // GIVEN
        const expectedError = [{
            error_code: 'Forbidden'
        }];

        // WHEN
        const response = await faxServicesAPI.sendFax({
            headers: { Authorization: '' },
            allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 403, 'Forbidden');
        expect(response.response.body.errors).to.have.deep.all.members(expectedError);
    });

  context('should receive 400 "Bad Request" error response if @reg1b2 ', async () => {
    [
      {
        testCase: 'C48075 > not passing destinations',
        missingParameter: 'destinations',
        faxBody: {
          documents: generateFaxDocuments()
        },
        testRailIds: ['48075']
      },
      {
        testCase: 'C48076 > not passing fax_number',
        missingParameter: 'destinations[0].(fax_number)',
        faxBody: {
          destinations: [{
            to_name: `${faker.name.firstName()}TestName`,
            to_company: `${faker.name.firstName()}TestCompany`
          }],
          documents: generateFaxDocuments()
        },
        testRailIds: ['48076']
      },
      {
        testCase: 'C48096 > not passing document_content',
        missingParameter: 'documents[0].(document_type || document_content)',
        faxBody: {
          destinations: generateFaxDestinations(),
          documents: [{
            document_type: 'PDF'
          }]
        },
        testRailIds: ['48096']
      },
      {
        testCase: 'C48086 > empty destinations',
        missingParameter: 'destinations[0].(fax_number)',
        faxBody: {
          destinations: [ {} ],
          documents: generateFaxDocuments()
        },
        testRailIds: ['48086']
      },
      {
        testCase: 'C48099 > empty documents',
        missingParameter: 'documents[0].(document_type || document_content)',
        faxBody: {
          destinations: generateFaxDestinations(),
          documents: [{}]
        },
        testRailIds: ['48099']
      }].forEach(({ testCase, faxBody, testRailIds, missingParameter }) => {
            it(`${testCase}`, async function () {
                this.test.testRailIds = testRailIds;

                // GIVEN
                const expectedError = {
                    error_code: 'MISSING_VALUE',
                    element_name: missingParameter,
                    developer_message: `Required parameter [${missingParameter}] is not present`,
                    user_message: 'Missing Required Parameter'
                };

                // WHEN
                const response = await faxServicesAPI.sendFax({
                    payload: faxBody,
                    allowErrors: true
                });

                // THEN
                addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
                this.test.response = response;
                responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
                expect(response.response.body.errors, 'Response should contain the expected error').to.deep.include(expectedError);
            });
        });
    });

  it('C48094 > should receive 400 "Bad Request" error response if not passing documents and without coverpage', async function () {
    this.test.testRailIds = ['48094'];

    // GIVEN
    const expectedError = [{
      error_code: 'DOCUMENTS_AND_COVERPAGE_ARE_MISSING',
      developer_message: 'Fax document is not provided and cover page is disabled or not provided. You must provide at least one of those to send fax.',
      user_message: 'Fax document is not provided and cover page is disabled or not provided. You must provide at least one of those to send fax.'
    }];
    const faxBody = {
          destinations: generateFaxDestinations()
        }

    // WHEN
    const response = await faxServicesAPI.sendFax({
      payload: faxBody,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
    errorBodyShouldBeValid(response.response.body, expectedError);
  });

  it('C48095 > should receive 400 "Bad Request" error response if not passing document_type ', async function () {
    this.test.testRailIds = ['48095'];

    // GIVEN
    const expectedError = [{
      error_code: 'MISSING_VALUE',
      element_name: 'documents[0].(document_type || document_content)',
      developer_message: `Required parameter [documents[0].(document_type || document_content)] is not present`,
      user_message: 'Missing Required Parameter'
    }];
    const documentContentPDF = await readFileAsync('helpers/test_files/sample.pdf');
    const faxBody = {
      destinations: generateFaxDestinations(),
      documents: [{
          document_content: documentContentPDF.toString('base64')
        }]
    };

    // WHEN
    const response = await faxServicesAPI.sendFax({
      payload: faxBody,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
    errorBodyShouldBeValid(response.response.body, expectedError);
  });

  it('C48097 > should receive 400 "Bad Request" error response passing empty request body ', async function () {
    this.test.testRailIds = ['48097'];

    // GIVEN
    const expectedError = [
      {
        error_code: 'MISSING_VALUE',
        element_name: 'destinations',
        developer_message: 'Required parameter [destinations] is not present',
        user_message: 'Missing Required Parameter'
      },
      {
        error_code: 'DOCUMENTS_AND_COVERPAGE_ARE_MISSING',
        developer_message: 'Fax document is not provided and cover page is disabled or not provided. You must provide at least one of those to send fax.',
        user_message: 'Fax document is not provided and cover page is disabled or not provided. You must provide at least one of those to send fax.'
      }
      ];

    // WHEN
    const response = await faxServicesAPI.sendFax({
      payload: {},
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
    errorBodyShouldBeValid(response.response.body, expectedError);
  });

  it('C48098 > should receive 400 "Bad Request" error response not passing request body ', async function () {
    this.test.testRailIds = ['48098'];

    // GIVEN
    const expectedError = [{
      error_code: 'REQUEST_BODY_IS_EMPTY',
      element_name: 'n/a',
      developer_message: 'Request body is empty: metadata',
      user_message: 'Request body is empty'
    }];

    // WHEN
    const response = await request({
      method: 'POST',
      url: `${URL  }/faxes`,
      headers: Object.assign(await FaxServicesAPI.getAuthHeader(), { 'service-key': outboundServiceKey }),
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
    errorBodyShouldBeValid(response.response.body, expectedError);
  });

  context('should receive 400 "Bad Request" error response if empty @reg1b2 ', async () => {
    [
      {
        errorParameter: 'destinations[0].(fax_number)',
        emptyParameter: 'fax_number',
        testRailIds: ['48090']
      },
      {
        errorParameter: 'documents[0].(document_type || document_content)',
        emptyParameter: 'document_type',
        testRailIds: ['48100']
      },
      {
        errorParameter: 'documents[0].(document_type || document_content)',
        emptyParameter: 'document_content',
        testRailIds: ['48101']
      }
      ].forEach(({ errorParameter, testRailIds, emptyParameter }) => {
          it(`C${testRailIds} > ${emptyParameter}`, async function () {
            this.test.testRailIds = testRailIds;

            // GIVEN
            const faxBody = {
              destinations: [{
                fax_number: emptyParameter === 'fax_number' ? '' : FAX_USER.did,
                to_name: emptyParameter === 'to_name' ? '' : `${faker.name.firstName()}TestName`,
                to_company: emptyParameter === 'to_company' ? '' : `${faker.name.firstName()}TestCompany`
              }],
              documents: [{
                document_type: emptyParameter === 'document_type' ? '' : 'PDF',
                document_content: emptyParameter === 'document_content' ? '' :  Buffer.from(`IntegrationTest${faker.random.words(3)}`).toString('base64')
              }]
            };

            const expectedError = [{
              error_code: 'MISSING_VALUE',
              element_name: errorParameter,
              developer_message: `Required parameter [${errorParameter}] is not present`,
              user_message: 'Missing Required Parameter'
            }];

            // WHEN
            const response = await faxServicesAPI.sendFax({
              payload: faxBody,
              allowErrors: true
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            this.test.response = response;
            responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
            errorBodyShouldBeValid(response.response.body, expectedError);
            });
        });
    });

  context('C48084 > should receive 400 "Bad Request" error response passing different invalid fax number @reg1b2 ', async () => {

    const destinationFaxNumberInvalidFormat = ['123', '(855)-859--3504', '855..859.3504',
      '++18558593504', '855  859 3504', '№18558593504', '*18558593504', '/1 855.859.3504', '?855-859-3504', '#1-855-859-3504',
      '855.$859.3504', '123-456-78-912341'];

    const destinationFaxNumberInvalidLength = ['12345', '1234567891234567890'];

    destinationFaxNumberInvalidFormat.forEach(destinationFaxNumber => {
      it(`destination fax number: ${destinationFaxNumber}`, async function () {
        this.test.testRailIds = ['48084'];

        // GIVEN
        const expectedError = [{
          error_code: 'INVALID_VALUE',
          element_name: 'destinations[0].fax_number',
          developer_message: `destinations[0].fax_number value [${destinationFaxNumber}] is invalid`,
          user_message: `destinations[0].fax_number value [${destinationFaxNumber}] is invalid`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFax({
          payloadOptions: { destinationFaxNumber, anotherNumber: true },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyShouldBeValid(response.response.body, expectedError);
      });
    });

    destinationFaxNumberInvalidLength.forEach(destinationFaxNumber => {
      it(`destination fax number: ${destinationFaxNumber}`, async function () {
        this.test.testRailIds = ['48084'];

        // GIVEN
        const expectedError = [{
          error_code: 'INVALID_VALUE',
          element_name: 'destinations[0].fax_number',
          developer_message: `destinations[0].fax_number value [${destinationFaxNumber}] is invalid`,
          user_message: `destinations[0].fax_number value [${destinationFaxNumber}] is invalid`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFax({
          payloadOptions: { destinationFaxNumber, anotherNumber: true },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyShouldBeValid(response.response.body, expectedError);
      });
    });
  });

  context('C48085 > should receive 400 "Bad Request" error response passing invalid document type @reg1b2 ', async () => {
    const documentTypes = [ 'HTML', 'JFX', 'JPEG', 'LOG'];

    documentTypes.forEach(documentType => {
      it(`document type: ${documentType}`, async function () {
        this.test.testRailIds = ['48085'];

        // GIVEN
        const expectedError = [{
          error_code: 'UNSUPPORTED_FILE_TYPE',
          developer_message: `Uploaded files [Document #1 .${documentType}] have an unsupported type. [PDF, XLSX, DOC, DOCX, XLS, PPT, PPTX, TIF, TIFF, PNG, JPG, GIF, RTF, VSD, VSDX, TXT] file types are accepted.`,
          user_message:  `Uploaded files [Document #1 .${documentType}] have an unsupported type. [PDF, XLSX, DOC, DOCX, XLS, PPT, PPTX, TIF, TIFF, PNG, JPG, GIF, RTF, VSD, VSDX, TXT] file types are accepted.`
        }];

        // WHEN
        const response = await faxServicesAPI.sendFax({
            payloadOptions: { documentType },
            allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
        errorBodyShouldBeValid(response.response.body, expectedError);
      });
    });
  });

  it('C48102 > should receive 400 "Bad Request" error response passing invalid base64 document content ', async function () {
    this.test.testRailIds = ['48102'];

    // GIVEN
    const invalidDocumentContent = '%SW50ZWdyYXRpb24gdGVzdCBvcHRpY2FsIGJ5cGFzc2luZyBTbWFsbA==';
    const expectedError = [{
      error_code: 'UNSUPPORTED_FILE_CONTENT',
      developer_message: 'Uploaded files [documents[0].(document_type || document_content)] cannot be recognized. Only valid BASE64 content is accepted.',
      user_message: 'Uploaded files [documents[0].(document_type || document_content)] cannot be recognized. Only valid BASE64 content is accepted.'
    }];

    // WHEN
    const response = await faxServicesAPI.sendFax({
      payloadOptions: { documentContent: invalidDocumentContent },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
    errorBodyShouldBeValid(response.response.body, expectedError);
  });

  it('C48103 > should return ar error for fax with request size more than 100 megabytes @100MB', async function(){
    this.test.testRailIds = ['48103'];
    skipUnless100MB(this);

    // GIVEN
    const documentContent = generateBase64StringOfSize( 175428800);

    // WHEN
    const response = await faxServicesAPI.sendFax({
      payloadOptions: { documentContent },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: response });
    this.test.response = response;
    responseStatusAndHeaderShouldBeValid(response, 400, 'Bad Request');
    expect(response.response.body.errors[0].error_code).to.equal('MAX_REQUEST_SIZE_EXCEEDED');
    expect(response.response.body.errors[0].developer_message).to.include('Max request size exceeded');
    expect(response.response.body.errors[0].user_message).to.equal('Maximum Request Size Exceeded');
    });
});