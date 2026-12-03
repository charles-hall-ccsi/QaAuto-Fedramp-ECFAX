const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const patchSubscriptionAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.attributes/PATCH');
const getSubscriptionAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.attributes/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let outboundServiceId
let inboundServiceId

describe(`Update a generic attribute of a subscription`, () => {
  const endpoint = 'PATCH /subscriptions/{subscription_id}/attributes';

  before('set latest data from config file', async () => {
    outboundServiceId = config.get('account_details.outbound_service_id');
    inboundServiceId = config.get('account_details.inbound_service_id');
  });

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    await acsDbCrudAPI.deleteFaxnumbersAndRelatedData(acsAPI.created_faxnumber_ids);

    // Reset all fax numbers used by subscriptions during this run back to AVAILABLE
    await acsAPI.resetUsedFaxnumbers();
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      context('INBOUND Subscription', () => {
        let accountId;
        let subscriptionId;

        before('create an account and a subscription', async () => {
          const postAccountResponse = await acsAPI.postAccount();
          accountId = postAccountResponse.body.account_id;
          const postSubscriptionResponse = await acsAPI.postSubscription({
            accountId,
            serviceId: inboundServiceId
          });
          subscriptionId = postSubscriptionResponse.body.subscription_id;
        });

        [
          {
            attributeType: "String",
            attributeName: 'csid',
            newValue: 'custom csid',
            testRailIds: '58193',
            tags: '(@smoke, @regression, )'
          },
          {
            attributeType: "Boolean",
            attributeName: 'email_notifications_enabled',
            newValue: false,
            testRailIds: '58203',
            tags: '(@regression, )'
          },
          {
            attributeType: "Boolean",
            attributeName: 'webhook_notifications_enabled',
            newValue: true,
            testRailIds: '58203',
            tags: '(@regression, )'
          },
          {
            attributeType: "Boolean",
            attributeName: 'perform_ocr',
            newValue: true,
            testRailIds: '58203',
            tags: '(@regression, )'
          },
          {
            attributeType: "Boolean",
            attributeName: 'artifact_storage_enabled',
            newValue: false,
            testRailIds: '58203',
            tags: '(@regression, )'
          },
          {
            attributeType: "StringList",
            attributeName: 'external_email_addresses',
            newValue: ['example1@gmail.com', 'example2@gmail.com'],
            testRailIds: '58204',
            tags: '(@regression, )'
          },
          {
            attributeType: "Object",
            attributeName: 'webhook_data',
            newValue: [
              {
                url: "http://somecompany.com/mywebhook",
                hmac_algorithm: "FOO",
                hmac_key: '11111111-1111-1111-1111-111111111111'
              },
              {
                url: "http://someothercompany.com/mywebhook",
                hmac_algorithm: "BAR",
                hmac_key: '22222222-2222-2222-2222-222222222222'
              }
            ],
            testRailIds: '58206',
            tags: '(@regression, )'
          },
          {
            attributeType: "Enum",
            attributeName: 'ocr_output_format',
            newValue: 'DOC',
            testRailIds: '58209',
            tags: '(@regression, )'
          },
          {
            attributeType: "Numeric",
            attributeName: 'artifact_retention_days',
            newValue: 5.0,
            testRailIds: '58210',
            tags: '(@regression, )'
          },
          {
            attributeType: "Numeric",
            attributeName: 'metadata_retention_days',
            newValue: 5.0,
            testRailIds: '58210',
            tags: '(@regression, )'
          },
          {
            attributeType: "Numeric",
            attributeName: 'ocr_retention_days',
            newValue: 5.0,
            testRailIds: '58210',
            tags: '(@regression, )'
          }
        ].forEach(({ attributeType, attributeName, newValue, testRailIds, tags }) => {
          it(`C${testRailIds}: "${attributeType}" attribute > Should update "${attributeName}" attribute ${tags}`, async function () {
            this.test.testRailIds = [testRailIds];

            // GIVEN
            const correlationId = faker.string.uuid();

            // WHEN
            const response = await acsAPI.patchSubscriptionAttribute({
              subscriptionId,
              payload: {
                attribute_name: attributeName,
                new_value: newValue
              },
              additionalHeaders: { 'X-Correlation-Id': correlationId }
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
            expect(response.body, 'Response.body not passed schema validation').to.be.jsonSchema(patchSubscriptionAttributesResponseSchema);
            expect(response.body.attributes[attributeName], `Response.body.attributes.${attributeName} issue`).to.deep.equal(newValue);

            // WHEN
            const getSubscriptionResponse = await acsAPI.getSubscription({ subscriptionId });
            // THEN
            expect(getSubscriptionResponse.body.attributes[attributeName], `Response.body.attributes.${attributeName} issue`).to.deep.equal(newValue);
          });
        });

        it(`C101585 attribute > Should update attribute with replace operation (@smoke,@regression)`, async function () {
          this.test.testRailIds = ["101585"];

          // GIVEN
          const correlationId = faker.string.uuid();

          // WHEN
          const response = await acsAPI.patchSubscriptionAttribute({
            subscriptionId,
            payload: [
              {
                op: 'replace',
                path: '/artifact_retention_days',
                value: 10
              },
              {
                op: 'replace',
                path: '/artifact_storage_enabled',
                value: false
              },
              {
                op: 'replace',
                path: '/csid',
                value: 'csid custom'
              },
              {
                op: 'replace',
                path: '/default_file_type',
                value: 'TIFF'
              },
              {
                op: 'replace',
                path: '/external_email_addresses',
                value: ['example1@ecfax.com', 'example2@ecfax.com']
              },
              {
                op: 'replace',
                path: '/ocr_output_format',
                value: 'TEXT'
              }
            ],
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, 'Response.body not passed schema validation').to.be.jsonSchema(getSubscriptionAttributesResponseSchema);
        });

        it(`C101586 attribute > Should update attribute with replace operation (@smoke,@regression)`, async function () {
          this.test.testRailIds = ["101586"];

          // GIVEN
          const correlationId = faker.string.uuid();

          // WHEN
          const response = await acsAPI.patchSubscriptionAttribute({
            subscriptionId,
            payload: [
              {
                op: 'remove',
                path: '/artifact_retention_days'
              },
              {
                op: 'remove',
                path: '/artifact_storage_enabled'
              },
              {
                op: 'remove',
                path: '/csid'
              },
              {
                op: 'remove',
                path: '/default_file_type'
              },
              {
                op: 'remove',
                path: '/external_email_addresses'
              },
              {
                op: 'remove',
                path: '/ocr_output_format'
              }
            ],
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, 'Response.body not passed schema validation').to.be.jsonSchema(getSubscriptionAttributesResponseSchema);
        });
      });

      context('OUTBOUND Subscription', () => {
        let accountId;
        let subscriptionId;

        before('create an account and a subscription', async () => {
          const postAccountResponse = await acsAPI.postAccount();
          accountId = postAccountResponse.body.account_id;
          const postSubscriptionResponse = await acsAPI.postSubscription({
            accountId,
            serviceId: outboundServiceId
          });
          subscriptionId = postSubscriptionResponse.body.subscription_id;
        });

        [
          {
            attributeType: "String",
            attributeName: 'tsid',
            newValue: 'custom tsid',
            testRailIds: '58214',
            tags: '(@smoke, @regression)'
          },
          {
            attributeType: "Boolean",
            attributeName: 'email_notifications_enabled',
            newValue: false,
            testRailIds: '58215',
            tags: '(@regression, )'
          },
          {
            attributeType: "Boolean",
            attributeName: 'webhook_notifications_enabled',
            newValue: true,
            testRailIds: '58215',
            tags: '(@regression, )'
          },
          {
            attributeType: "Boolean",
            attributeName: 'event_notifications_enabled',
            newValue: false,
            testRailIds: '58215',
            tags: '(@regression, )'
          },
          {
            attributeType: "Boolean",
            attributeName: 'artifact_storage_enabled',
            newValue: false,
            testRailIds: '58215',
            tags: '(@regression, )'
          },
          {
            attributeType: "StringList",
            attributeName: 'external_email_addresses',
            newValue: ['example1@gmail.com', 'example2@gmail.com'],
            testRailIds: '58217',
            tags: '(@regression, )'
          },
          {
            attributeType: "Object",
            attributeName: 'webhook_data',
            newValue: [
              {
                url: "http://somecompany.com/mywebhook",
                hmac_algorithm: "FOO",
                hmac_key: '11111111-1111-1111-1111-111111111111'
              },
              {
                url: "http://someothercompany.com/mywebhook",
                hmac_algorithm: "BAR",
                hmac_key: '22222222-2222-2222-2222-222222222222'
              }
            ],
            testRailIds: '58218',
            tags: '(@regression, )'
          },
          {
            attributeType: "Numeric",
            attributeName: 'message_priority',
            newValue: 2,
            testRailIds: '58219',
            tags: '(@regression, )'
          },
          {
            attributeType: "Numeric",
            attributeName: 'max_retrycount_connect',
            newValue: 4,
            testRailIds: '58219',
            tags: '(@regression, )'
          },
          {
            attributeType: "Numeric",
            attributeName: 'max_retrycount_noconnect',
            newValue: 3,
            testRailIds: '58219',
            tags: '(@regression, )'
          },
          {
            attributeType: "Numeric",
            attributeName: 'max_retrycount_total',
            newValue: 4,
            testRailIds: '58219',
            tags: '(@regression, )'
          },
          {
            attributeType: "Numeric",
            attributeName: 'artifact_retention_days',
            newValue: 1,
            testRailIds: '58219',
            tags: '(@regression, )'
          },
          {
            attributeType: "Numeric",
            attributeName: 'metadata_retention_days',
            newValue: 6,
            testRailIds: '58219',
            tags: '(@regression, )'
          },
          {
            attributeType: "Numeric",
            attributeName: 'attachment_size_max',
            newValue: 100,
            testRailIds: '119467',
            tags: '(@smoke, @regression)'
          }
        ].forEach(({ attributeType, attributeName, newValue, testRailIds, tags }) => {
          it(`C${testRailIds}: "${attributeType}" attribute > Should update "${attributeName}" attribute ${tags}`, async function () {
            this.test.testRailIds = [testRailIds];

            // WHEN
            const response = await acsAPI.patchSubscriptionAttribute({
              subscriptionId,
              payload: {
                attribute_name: attributeName,
                new_value: newValue
              }
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed schema validation').to.be.jsonSchema(patchSubscriptionAttributesResponseSchema);
            expect(response.body.attributes[attributeName], `Response.body.attributes.${attributeName} issue`).to.deep.equal(newValue);

            // WHEN
            const getSubscriptionResponse = await acsAPI.getSubscription({ subscriptionId });
            // THEN
            expect(getSubscriptionResponse.body.attributes[attributeName], `Response.body.attributes.${attributeName} issue`).to.deep.equal(newValue);
          });

          it(`C101511 attribute > Should update attribute with replace operation (@smoke,@regression)`, async function () {
            this.test.testRailIds = ["101511"];

            // GIVEN
            const correlationId = faker.string.uuid();

            // WHEN
            const response = await acsAPI.patchSubscriptionAttribute({
              subscriptionId,
              payload: [
                {
                  op: 'replace',
                  path: '/addressbook_page_size',
                  value: 10
                },
                {
                  op: 'replace',
                  path: '/artifact_storage_enabled',
                  value: false
                },
                {
                  op: 'replace',
                  path: '/caller_id',
                  value: '1234567890'
                },
                {
                  op: 'replace',
                  path: '/email_notifications_enabled',
                  value: false
                },
                {
                  op: 'replace',
                  path: '/external_email_addresses',
                  value: ['example1@ecfax.com', 'example2@ecfax.com']
                },
                {
                  op: 'replace',
                  path: '/tsid',
                  value: 'consensus TSID'
                }
              ],
              additionalHeaders: { 'X-Correlation-Id': correlationId }
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
            expect(response.body, 'Response.body not passed schema validation').to.be.jsonSchema(getSubscriptionAttributesResponseSchema);
          });

          it(`C101571 attribute > Should update attribute with remove operation (@smoke,@regression)`, async function () {
            this.test.testRailIds = ["101571"];

            // GIVEN
            const correlationId = faker.string.uuid();

            // WHEN
            const response = await acsAPI.patchSubscriptionAttribute({
              subscriptionId,
              payload: [
                {
                  op: 'remove',
                  path: '/addressbook_page_size'
                },
                {
                  op: 'remove',
                  path: '/artifact_storage_enabled'
                },
                {
                  op: 'remove',
                  path: '/caller_id'
                },
                {
                  op: 'remove',
                  path: '/email_notifications_enabled'
                },
                {
                  op: 'remove',
                  path: '/external_email_addresses'
                },
                {
                  op: 'remove',
                  path: '/tsid'
                }
              ],
              additionalHeaders: { 'X-Correlation-Id': correlationId }
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
            expect(response.body, 'Response.body not passed schema validation').to.be.jsonSchema(getSubscriptionAttributesResponseSchema);
          });
        });
      });
    });

    describe('Validate Error', () => {
      let outboundSubscriptionId;
      let inboundSubscriptionId;

      before('create an account and subscriptions', async () => {
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const postOutboundSubscriptionResponse = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        outboundSubscriptionId = postOutboundSubscriptionResponse.body.subscription_id;
        const postInboundSubscriptionResponse = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId
        });
        inboundSubscriptionId = postInboundSubscriptionResponse.body.subscription_id;
      });

      it(`C58211: on attempt to update "brand" attribute value (@regression, )`, async function () {
        this.test.testRailIds = ['58211'];

        // WHEN
        const response = await acsAPI.patchSubscriptionAttribute({
          subscriptionId: outboundSubscriptionId,
          payload: {
            attribute_name: 'brand',
            new_value: 'new brand'
          },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      [
        {
          attributeName: 'email_notifications_enabled',
          newValue: 'truthy'
        },
        {
          attributeName: 'external_email_addresses',
          newValue: true
        },
        {
          attributeName: 'webhook_data',
          newValue: 123
        }
      ].forEach(({ attributeName, newValue }) => {
        it(`C58227: if provided "${attributeName}" attribute value is "${newValue}" (@regression, )`, async function () {
          this.test.testRailIds = ['58227'];

          // WHEN
          const response = await acsAPI.patchSubscriptionAttribute({
            subscriptionId: outboundSubscriptionId,
            payload: {
              attribute_name: attributeName,
              new_value: newValue
            },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response, 'Response is not an Error').to.be.an('error');
          expect(response.status, 'Response status code is incorrect').to.equal(400);
          expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
        });
      });

      it(`C58228: if provided subscription_id does not exist (@regression, )`, async function () {
        this.test.testRailIds = ['58228'];

        // GIVEN
        const notExistingSubscriptionId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.patchSubscriptionAttribute({
          subscriptionId: notExistingSubscriptionId,
          payload: {
            attribute_name: 'email_notifications_enabled',
            new_value: false
          },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(404);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        // eslint-disable-next-line no-unused-expressions
        expect(response.response.body, 'Response.body issue').to.be.empty;
      });

      it(`C58229: if provided attribute_name does not exist (@regression, )`, async function () {
        this.test.testRailIds = ['58229'];

        // GIVEN
        const notExistingAttributeName = 'unknown_attrinute_name';

        // WHEN
        const response = await acsAPI.patchSubscriptionAttribute({
          subscriptionId: outboundSubscriptionId,
          payload: {
            attribute_name: notExistingAttributeName,
            new_value: true
          },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      // Disabled until PSRV-1620 is resolved
      it('C67029: if provided Inbound Subscription CSID value is more than 20 chars long (@regression, )', async function () {
        this.test.testRailIds = ['67029'];

        // GIVEN
        const csidMaxLength = 20;

        // WHEN
        const response = await acsAPI.patchSubscriptionAttribute({
          subscriptionId: inboundSubscriptionId,
          payload: {
            attribute_name: 'csid',
            new_value: faker.string.alphanumeric(csidMaxLength + 1)
          },
          allowErrors: true
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(400);
        expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(genericErrorResponseSchema);
      });

      // Disabled until PSRV-1620 is resolved
      it('C67026: if provided Outbound Subscription TSID value is more than 20 chars long (@regression, )', async function () {
        this.test.testRailIds = ['67026'];

        // GIVEN
        const tsidMaxLength = 20;

        // WHEN
        const response = await acsAPI.patchSubscriptionAttribute({
          subscriptionId: outboundSubscriptionId,
          payload: {
            attribute_name: 'tsid',
            new_value: faker.string.alphanumeric(tsidMaxLength + 1)
          },
          allowErrors: true
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(400);
        expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(genericErrorResponseSchema);
      });

      
      it('C120517: if provided attachment size value is more than 100 (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['120517'];

        // GIVEN
        const attachmentSize = 100;

        // WHEN
        const response = await acsAPI.patchSubscriptionAttribute({
          subscriptionId: outboundSubscriptionId,
          payload: {
            attribute_name: 'attachment_size_max',
            new_value: faker.string.alphanumeric(attachmentSize + 1)
          },
          allowErrors: true
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(400);
        expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
