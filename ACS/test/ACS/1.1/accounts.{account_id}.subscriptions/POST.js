const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const dataGenerator = require('../../../../helpers/apis/ACS/1.1/datasource/payloadGenerator');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const postInboundSubscriptionResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions/POST_INBOUND');
const postOutboundSubscriptionResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/subscriptions/POST_OUTBOUND');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

let inboundServiceId
let outboundServiceId

describe('Create a new subscription', () => {
  const endpoint = 'POST /accounts/{account_id}/subscriptions';

  before('set latest data from config file', async () => {
    outboundServiceId = config.get('account_details.outbound_service_id');
    inboundServiceId = config.get('account_details.inbound_service_id');
  });

  after('delete created test data', async () => {
    // Delete subscriptions via API first (cascades faxnumber cleanup and principal_subscription removal)
    for (const subscriptionId of acsAPI.created_subscription_ids) {
      // eslint-disable-next-line no-await-in-loop
      try { await acsAPI.deleteSubscription({ subscriptionId, allowErrors: true }); } catch (e) { /* already deleted */ }
    }
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
    // Reset all fax numbers used by subscriptions during this run back to AVAILABLE
    await acsAPI.resetUsedFaxnumbers();
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      xit('C58137: Should create INBOUND subscription with default attribute values (@smoke, @regression,  )', async function () {
        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        let faxNumber;
        try {
          const getFaxnumbersByTenantIdResponse = await acsAPI.getFaxnumbersByTenantId({ status: 'AVAILABLE' });
          faxNumber = getFaxnumbersByTenantIdResponse.body.fax_numbers[0].did_number;
        } catch (e) {
          faxNumber = await acsAPI.getFaxNumber({ status: 'AVAILABLE' });
        }
        const payload = dataGenerator.postSubscriptionPayload({
          serviceId: inboundServiceId,
          faxNumber
        });
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postInboundSubscriptionResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          account_id: accountId,
          status: 'SUSPENDED',
          service_id: inboundServiceId,
          service_type: 'FAX_INBOUND'
        });
        expect(response.body.attributes, 'Response.body.attributes issue').to.containSubset({
          brand: 'ECFAX',
          email_notifications_enabled: true,
          external_email_addresses: [],
          webhook_notifications_enabled: false,
          webhook_data: [],
          // TODO: uncomment when the bug FRACS-1265 is fixed
          // csid: faxNumber.toString(),
          perform_ocr: false,
          ocr_output_format: 'TEXT',
          artifact_retention_days: 30,
          artifact_storage_enabled: true,
          metadata_retention_days: 9999,
          ocr_retention_days: 30
        });

        // WHEN
        const getFaxnumberByDidResponse = await acsAPI.getFaxnumberByDid({
          didNumber: faxNumber
        });
        // THEN
        expect(getFaxnumberByDidResponse.body.status, 'getFaxnumberByDidResponse.body.status issue').to.equal('ASSIGNED');

        // WHEN
        const getSubscriptionResponse = await acsAPI.getSubscription({
          subscriptionId: response.body.subscription_id
        });

        // THEN
        expect(getSubscriptionResponse.body, 'getSubscriptionResponse.body issue').to.include({
          fax_number: parseInt(faxNumber)
        });
      });

      it('C58139: Should create INBOUND subscription with provided attribute values (@regression, )', async function () {
        this.test.testRailIds = ['58139'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const attributes = {
          email_notifications_enabled: false,
          external_email_addresses: ['ext.email.1@gmail.com', 'ext.email.2@gmail.com'],
          webhook_notifications_enabled: true,
          webhook_data: [{
            url: 'http://somecompany.com/mywebhook',
            hmac_algorithm: 'FOOBAR',
            hmac_key: '11111111-1111-1111-1111-111111111111'
          }],
          csid: 'custom csid',
          perform_ocr: true,
          ocr_output_format: 'DOC',
          artifact_retention_days: 8,
          artifact_storage_enabled: false,
          metadata_retention_days: 9,
          ocr_retention_days: 10
        };
        const payload = dataGenerator.postSubscriptionPayload({
          serviceId: inboundServiceId,
          attributes
        });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postInboundSubscriptionResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          account_id: accountId,
          status: 'SUSPENDED',
          service_id: inboundServiceId,
          service_type: 'FAX_INBOUND',
          attributes
        });
      });

      xit('C58146: Should create OUTBOUND subscription with default attribute values (@smoke, @regression,  )', async function () {
        this.test.testRailIds = ['58146'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const payload = dataGenerator.postSubscriptionPayload({
          serviceId: outboundServiceId
        });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postOutboundSubscriptionResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          ...payload,
          account_id: accountId,
          status: 'SUSPENDED',
          service_type: 'FAX_OUTBOUND'
        });
        expect(response.body.attributes, 'Response.body.attributes issue').to.containSubset({
          brand: 'ECFAX',
          email_notifications_enabled: true,
          external_email_addresses: [],
          webhook_notifications_enabled: false,
          webhook_data: [],
          // allow_send_operations: true,
          message_priority: 1,
          max_retrycount_connect: 3,
          max_retrycount_noconnect: 2,
          max_retrycount_total: 5,
          // TODO
          // tsid: "ConsensusDev",
          artifact_retention_days: 30,
          artifact_storage_enabled: true,
          metadata_retention_days: 9999
        });
      });

      it('C58147: Should create OUTBOUND subscription with provided attribute values (@regression,@smoke )', async function () {
        this.test.testRailIds = ['58147'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const payload = dataGenerator.postSubscriptionPayload({
          serviceId: outboundServiceId,
          attributes: {
            email_notifications_enabled: false,
            external_email_addresses: ['ext.email.1@gmail.com', 'ext.email.2@gmail.com'],
            webhook_notifications_enabled: true,
            webhook_data: [{
              url: 'https://somecompany.com/my-webhook-url-for-posting-notifications',
              hmac_algorithm: 'FOOBAR',
              hmac_key: '11111111-1111-1111-1111-111111111111'
            }],
            // allow_send_operations: false,
            message_priority: 2,
            max_retrycount_connect: 4,
            max_retrycount_noconnect: 3,
            max_retrycount_total: 4,
            tsid: 'custom tsid',
            artifact_retention_days: 1,
            artifact_storage_enabled: true,
            metadata_retention_days: 6
          }
        });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postOutboundSubscriptionResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset(payload);
      });

      it('C58150: Should assign principal as part of INBOUND subscription creation process (@regression, )', async function () {
        this.test.testRailIds = ['58150'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        // Add a couple of principals to {accountId} and note their {principal_id}s
        const { body: { principal_id: principalId1 } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { principal_id: principalId2 } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({ accountId, principalId: principalId1, roles: ['USER'] });
        await acsAPI.postAccountPrincipal({ accountId, principalId: principalId2, roles: ['USER'] });
        const subscribers = [
          {
            principal_id: principalId1,
            entitlements: 'READ,CREATE'
          },
          {
            principal_id: principalId2,
            entitlements: 'READ'
          }
        ];
        const payload = dataGenerator.postSubscriptionPayload({
          serviceId: inboundServiceId,
          subscribers
        });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postInboundSubscriptionResponseSchema);

        // WHEN
        const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({
          subscriptionId: response.body.subscription_id
        });

        // THEN
        this.test.response = response;
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse body not include principals').to.containSubset([
          ...subscribers.map(subscriber => ({
            principal_id: subscriber.principal_id,
            entitlements: subscriber.entitlements.split(','),
          }))
        ]);
      });

      it('C58148: Should assign principal as part of OUTBOUND subscription creation process (@regression, )', async function () {
        this.test.testRailIds = ['58148'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        // Add a couple of principals to {accountId} and note their {principal_id}s
        const { body: { principal_id: principalId1 } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { principal_id: principalId2 } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({ accountId, principalId: principalId1, roles: ['USER'] });
        await acsAPI.postAccountPrincipal({ accountId, principalId: principalId2, roles: ['USER'] });
        const subscribers = [
          {
            principal_id: principalId1,
            entitlements: 'READ,CREATE'
          },
          {
            principal_id: principalId2,
            entitlements: 'READ'
          }
        ];
        const payload = dataGenerator.postSubscriptionPayload({
          serviceId: outboundServiceId,
          subscribers
        });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postOutboundSubscriptionResponseSchema);

        // WHEN
        const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({
          subscriptionId: response.body.subscription_id
        });

        // THEN
        this.test.response = response;
        expect(getSubscriptionPrincipalsResponse.body, 'getSubscriptionPrincipalsResponse body not include principals').to.containSubset([
          ...subscribers.map(subscriber => ({
            principal_id: subscriber.principal_id,
            entitlements: subscriber.entitlements.split(','),
          }))
        ]);
      });

      it('C58149: Should pick first available fax_number if it is not provided in the request body (@regression,  )', async function () {
        this.test.testRailIds = ['58149'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const payload = dataGenerator.postSubscriptionPayload({
          serviceId: inboundServiceId,
        });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postInboundSubscriptionResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          ...payload,
          service_type: 'FAX_INBOUND'
        });

        // WHEN
        const getFaxnumberResponse = await acsAPI.getFaxnumberByDid({ didNumber: response.body.attributes.fax_number, allowErrors: true });

        // THEN
        expect(getFaxnumberResponse.body, 'Cannot find fax_number that was assigned to the subscription').to.have.property('faxnumber_id');
      });

      it('C67457: Should also set "primary_inbound_subscription" attribute value for provided principal (@regression, )', async function () {
        this.test.testRailIds = ['67457'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        // Create a principal and add it to {accountId}
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId,
          subscribers: [{
            principal_id: principalId,
            entitlements: 'READ,CREATE'
          }]
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(201);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(postInboundSubscriptionResponseSchema);

        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({
          principalId
        });
        addContext(this, { title: `"getPrincipalById" response`, value: obfuscateSensitiveData(getPrincipalByIdResponse) });
        this.test.capturedDataObjects.push({
          name: `"getPrincipalById" response`,
          value: getPrincipalByIdResponse
        });

        // THEN
        expect(getPrincipalByIdResponse.body.attributes, 'getPrincipalByIdResponse body "attributes" issue').to.include({
          primary_inbound_subscription: response.body.subscription_id
        });
      });

      it('C67458: should also set "primary_inbound_subscription" attribute value for every provided principal (@regression, )', async function () {
        this.test.testRailIds = ['67458'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        // Create a few principals and add them to the {accountId}
        const { body: { principal_id: principalId1 } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { principal_id: principalId2 } } = await acsAPI.putPrincipalShallowcopy();
        await acsAPI.postAccountPrincipal({ accountId, principalId: principalId1, roles: ['USER'] });
        await acsAPI.postAccountPrincipal({ accountId, principalId: principalId2, roles: ['USER'] });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId,
          subscribers: [
            { principal_id: principalId1, entitlements: 'READ,CREATE' },
            { principal_id: principalId2, entitlements: 'READ,CREATE' }
          ]
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(201);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(postInboundSubscriptionResponseSchema);

        // WHEN
        for (const [i, principalId] of [principalId1, principalId2].entries()) {
          // eslint-disable-next-line no-await-in-loop
          const getPrincipalByIdResponse = await acsAPI.getPrincipalById({
            principalId
          });
          addContext(this, { title: `"getPrincipal${i + 1}ById" response`, value: obfuscateSensitiveData(getPrincipalByIdResponse) });
          this.test.capturedDataObjects.push({
            name: `"getPrincipal${i + 1}ById" response`,
            value: getPrincipalByIdResponse
          });

          // THEN
          expect(getPrincipalByIdResponse.body.attributes, `getPrincipal${i + 1}ByIdResponse body "attributes" issue`).to.include({
            primary_inbound_subscription: response.body.subscription_id
          });
        }
      });
    });

    describe('Validate Error', () => {
      it('C58151: if fax_number is not AVAILABLE (@smoke, @regression,  )', async function () {
        this.test.testRailIds = ['58151'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        let assignedFaxNumber;
        try {
          const getFaxnumbersByTenantIdResponse = await acsAPI.getFaxnumbersByTenantId({ status: 'ASSIGNED' });
          assignedFaxNumber = getFaxnumbersByTenantIdResponse.body.fax_numbers[0].did_number;
        } catch (e) {
          assignedFaxNumber = await acsAPI.getFaxNumber({ status: 'ASSIGNED' });
        }
        const payload = dataGenerator.postSubscriptionPayload({
          serviceId: inboundServiceId,
          faxNumber: assignedFaxNumber.did_number || assignedFaxNumber
        });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload,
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

      it('C58152: if fax_number does not exist (@regression)', async function () {
        this.test.testRailIds = ['58152'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const faxNumber = '11111111111';
        const payload = dataGenerator.postSubscriptionPayload({
          serviceId: inboundServiceId,
          faxNumber
        });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload,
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

      it('C58153: if account_id does not exist (@regression, )', async function () {
        this.test.testRailIds = ['58153'];

        // GIVEN
        const accountId = '11111111-1111-1111-1111-111111111111';
        const payload = dataGenerator.postSubscriptionPayload({
          serviceId: outboundServiceId
        });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload,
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

      it('C58154: if service_id does not exist (@regression, )', async function () {
        this.test.testRailIds = ['58154'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const serviceId = '11111111-1111-1111-1111-111111111111';
        const payload = dataGenerator.postSubscriptionPayload({
          serviceId
        });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload,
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

      it('C58158: if service_id is not provided (@regression, )', async function () {
        this.test.testRailIds = ['58158'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const payload = dataGenerator.postSubscriptionPayload();

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload,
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

      it('C58159: if principal not added to account (@regression, )', async function () {
        this.test.testRailIds = ['58159'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        // Create a couple of principals and note their {principal_id}s (DON'T ADD principals to the account)
        const { body: { principal_id: principalId1 } } = await acsAPI.putPrincipalShallowcopy();
        const { body: { principal_id: principalId2 } } = await acsAPI.putPrincipalShallowcopy();
        const subscribers = [
          {
            principal_id: principalId1,
            entitlements: 'READ,CREATE'
          },
          {
            principal_id: principalId2,
            entitlements: 'READ'
          }
        ];
        const payload = dataGenerator.postSubscriptionPayload({
          serviceId: outboundServiceId,
          subscribers
        });

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          payload,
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

      // TODO: Enabled once PSRV-1620 is implemented
      it('C67942: if provided CSID value is more than 20 chars long (@regression, )', async function () {
        this.test.testRailIds = ['67942'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const csidMaxLength = 20;

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId,
          attributes: {
            csid: faker.string.alphanumeric(csidMaxLength + 1)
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

      // TODO: Enabled once PSRV-1620 is implemented
      it('C67943: if provided TSID value is more than 20 chars long (@regression, )', async function () {
        this.test.testRailIds = ['67943'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const tsidMaxLength = 20;

        // WHEN
        const response = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId,
          attributes: {
            tsid: faker.string.alphanumeric(tsidMaxLength + 1)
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
