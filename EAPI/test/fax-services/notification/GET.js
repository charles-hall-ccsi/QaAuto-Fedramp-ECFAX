// utils:
const { expect, addContext, moment, lodash: { sample, sampleSize }, config, faker } = require('../../../helpers/common_libs');
const { randomInt, randomCase, obfuscateSensitiveData, skip } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');

const faxServicesAPI = new FaxServicesAPI();

// validation schemas:
const errorsSchema = require('../../../schemas/errors');
const notificationsSchema = require('../../../schemas/notifications');

// config constants:
const ENV = config.get('env');
const FAX_USER = config.get('account_details');
const FAX_USER2 = config.get('account_details_other_tenant');

describe('GET /notify/notifications @regression @reg3 ', async () => {
  const endpoint = 'GET /notify/notifications';
  let OUTBOUND_SERVICE_KEY;
  let INBOUND_SERVICE_KEY;

  before( async() => {
    OUTBOUND_SERVICE_KEY = FAX_USER.outbound_servicekey;
    INBOUND_SERVICE_KEY = FAX_USER.inbound_servicekey;
  })

  context('Positive Scenarios ', async () => {
    context('C50556 > should retrieve notifications successfully passing service key @smoke @prod', async () => {
      [
        {
          testCase: 'for inbound faxes',
          direction: 'INBOUND'
        },
        {
          testCase: 'for outbound faxes',
          direction: 'OUTBOUND'
        }
      ].forEach(({ testCase, direction }) => {
        it(`${testCase}`, async function () {
          this.test.testRailIds = ['50556'];

          const serviceKey = (direction === 'OUTBOUND') ? OUTBOUND_SERVICE_KEY : INBOUND_SERVICE_KEY;

          // WHEN
          const response = await faxServicesAPI.getNotifications({ headers: {
              'service-key': serviceKey
            }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
          expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty').to.be.a.uuid();
          expect(response.headers['x-correlation-id']).to.be.a.uuid();
          expect(response.body).to.be.jsonSchema(notificationsSchema);
          response.body.items.forEach(item => {
            expect(item.fax_direction).to.equal(direction);
          });
        });
      });
    });

    context('C60802 > should retrieve notifications successfully passing subscription-id @smoke @prod', async () => {
      [
        {
          testCase: 'for inbound faxes',
          direction: 'INBOUND'
        },
        {
          testCase: 'for outbound faxes',
          direction: 'OUTBOUND'
        }
      ].forEach(({ testCase, direction }) => {
        it(`${testCase}`, async function () {
          this.test.testRailIds = ['60802'];

          const subscriptionID = (direction === 'OUTBOUND') ? FAX_USER.outbound_subscription_id : FAX_USER.inbound_subscription_id;

          // WHEN
          const response = await faxServicesAPI.getNotifications({
            headers: {
              'subscription-id': subscriptionID
            }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, 'Response headers contain transaction-id').not.to.contain.keys('transaction_id');
          expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty').to.be.a.uuid();
          expect(response.headers['x-correlation-id']).to.be.a.uuid();
          expect(response.body).to.be.jsonSchema(notificationsSchema);
          response.body.items.forEach(item => {
            expect(item.fax_direction).to.equal(direction);
          });
        });
      });
    });

    context('Search Criteria tests', async () => {
      context('C50774 > should return only notifications with certain "sent_status"', async () => {
        [
          { sentStatus: 'QUEUED' },
          { sentStatus: 'FAILED' },
          { sentStatus: 'NOT_SENT' },
          { sentStatus: 'SENT' }
        ].forEach(({ sentStatus }) => {
          it(`${sentStatus}`, async function () {
            this.test.testRailIds = ['50774'];
            // GIVEN
            const parameters = {
              sent_status: randomCase(sentStatus),
              after: moment().subtract(10, 'days').format('YYYY-MM-DDThh:mm:ss[.123+0000]')
            };

            // WHEN
            const { body: notifications } = await faxServicesAPI.getNotifications({ parameters });

            // THEN
            if (['FAILED', 'QUEUED', 'NOT_SENT'].includes(sentStatus) && !notifications.items.length) this.skip(); // we might not have failed notifications
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(notifications) });
            this.test.response = notifications;
            expect(notifications.items, `Notifications endpoint didn't return any notifications`).to.have.lengthOf.at.least(1);
            notifications.items.forEach(notification => {
              expect(notification).to.include({ sent_status: sentStatus });
            });
          });
        });
      });

      it(`C50776 > should return only notifications completed after 'fax_completed_timestamp'`, async function () {
        this.test.testRailIds = ['50776'];

        // GIVEN - pick the oldest notification to ensure there are results after it
        const allNotifications = await faxServicesAPI.getNotifications().then(res => res.body.items);
        const sortedNotifications = allNotifications.sort((a, b) => Date.parse(a.fax_completed_timestamp) - Date.parse(b.fax_completed_timestamp));
        const sampleCompletedTimestamp = sortedNotifications[0].fax_completed_timestamp;
        const requestParams = {
          after: sampleCompletedTimestamp
        };

        // WHEN
        const { body: notifications } = await faxServicesAPI.getNotifications({ parameters: requestParams });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(notifications) });
        this.test.response = notifications;
        expect(notifications.items, `Notifications endpoint didn't return any notifications`).to.have.lengthOf.at.least(1);
        notifications.items.forEach(notification => {
          expect(Date.parse(notification.fax_completed_timestamp)).to.be.at.least(Date.parse(requestParams.after));
        });
      });

      it(`C50778 > should return only notifications completed before 'fax_completed_timestamp'`, async function () {
        this.test.testRailIds = ['50778'];

        // GIVEN
        const sampleCompletedTimestamp = await faxServicesAPI.getNotifications().then(res => sample(res.body.items).fax_completed_timestamp);
        const requestParams = {
          before: sampleCompletedTimestamp
        };

        // WHEN
        const { body: notifications } = await faxServicesAPI.getNotifications({ parameters: requestParams });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(notifications) });
        this.test.response = notifications;
        expect(notifications.items, `Notifications endpoint didn't return any notifications`).to.have.lengthOf.at.least(1);
        notifications.items.forEach(notification => {
          expect(Date.parse(notification.fax_completed_timestamp)).to.be.below(Date.parse(requestParams.before) + 1);
        });
      });
    });

    it('C50560 > should return notifications passing x-correlation-id header', async function () {
      this.test.testRailIds = ['50560'];

      // GIVEN
      const xCorrelationId = faker.random.uuid();

      // WHEN
      const notifications = await faxServicesAPI.getNotifications( { headers: {
        'x-correlation-id': xCorrelationId,
        'service-key': INBOUND_SERVICE_KEY
      }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: notifications });
      this.test.response = notifications;
      expect(notifications.status, 'Response status code is incorrect').to.equal(200);
      expect(notifications.headers, 'Response headers do not contain X-correlation-id').to.contain.keys('x-correlation-id');
      expect(notifications.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
      expect(notifications.headers['x-correlation-id']).to.equal(xCorrelationId);
      expect(notifications.body, 'Response body is incorrect').to.be.jsonSchema(notificationsSchema);
    });

    context('timestamp format', async () => {
      const amountOfDaysLookUp = 10;
      const amountOfNotificationsToCheck = 5;

      it(`C50804 > should return notifications timestamp with 'Z' offset if 'before' and 'after' request parameters have different offset format`, async function () {
          this.test.testRailIds = ['50804'];

          // GIVEN
          const parameters = {
            after: moment().subtract(amountOfDaysLookUp, 'days').format('YYYY-MM-DDThh:mm:ss[.123+0000]'),
            before: moment().format('YYYY-MM-DDThh:mm:ss[.123Z]')
          };

          // WHEN
          const { body: notifications } = await faxServicesAPI.getNotifications({ parameters });

          // THEN
          sampleSize(notifications.items, amountOfNotificationsToCheck).forEach(notification => {
            expect(notification).to.have.property('fax_completed_timestamp');
            expect(moment(notification.fax_completed_timestamp, moment.ISO_8601, true).isValid(), 'timestamp is not in ISO_8601 format').to.equal(true);
            expect(notification.fax_completed_timestamp).to.match(/Z$/);
          });

        addContext(this, { title: `${endpoint} response`, value: notifications });
        this.test.response = notifications;
        });
    });

    context('pagination and limit', async () => {
      it('C50785 > should return only N notifications if ‘pagination-limit’ http header is passed', async function () {
        this.test.testRailIds = ['50785'];

        // GIVEN
        const paginationLimit = randomInt(1, 10);
        const headers = {
          'service-key': OUTBOUND_SERVICE_KEY,
          'pagination-limit': paginationLimit
        };

        // WHEN
        const { body: notifications } = await faxServicesAPI.getNotifications({ headers });

        // THEN
        expect(notifications.items).to.have.lengthOf(paginationLimit);
        expect(notifications).to.be.jsonSchema(notificationsSchema);

        addContext(this, { title: `${endpoint} response`, value: notifications });
        this.test.response = notifications;
      });
    });
  });

  context('Negative Scenarios', async () => {
    context('should receive 400 Bad Request error response ', async () => {
      it('C50775 > sending invalid "sent_status" parameter', async function () {
        this.test.testRailIds = ['50775'];

        // GIVEN
        const expectedError = [{
          error_code: 'INVALID_VALUE',
          element_name: 'sent_status',
          developer_message: `Invalid 'sent_status' value, accepted: [SENT, QUEUED, SUCCESSFUL, FAILED, NOT_SENT].`,
          user_message: `Invalid 'sent_status' value, accepted: [SENT, QUEUED, SUCCESSFUL, FAILED, NOT_SENT].`
        }];
        const parameters = {
          sent_status: 'invalid'
        };

        // WHEN
        const { status, message, response } = await faxServicesAPI.getNotifications({
          parameters,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(400);
        expect(message).to.equal('Bad Request');
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      it('C50782 > sending empty "sent_status" parameter', async function () {
        this.test.testRailIds = ['50782'];

        // GIVEN
        const expectedError = [{
          error_code: 'EMPTY_VALUE',
          element_name: 'sent_status',
          developer_message: 'Parameter [sent_status] is empty.',
          user_message: 'Parameter is empty.'
        }];
        const parameters = {
          sent_status: ''
        };

        // WHEN
        const { status, message, response } = await faxServicesAPI.getNotifications({
          parameters,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(400);
        expect(message).to.equal('Bad Request');
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      it('C50779 > sending invalid "before" parameter', async function () {
        this.test.testRailIds = ['50779'];
        // GIVEN
        const expectedError = [{
          error_code: 'INVALID_VALUE',
          element_name: 'before',
          developer_message: `Invalid 'before' date format.`,
          user_message: `Invalid 'before' date format.`
        }];
        const parameters = {
          before: 'invalid'
        };

        // WHEN
        const { status, message, response } = await faxServicesAPI.getNotifications({
          parameters,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(400);
        expect(message).to.equal('Bad Request');
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      it('C50777 > sending invalid "after" parameter', async function () {
        this.test.testRailIds = ['50777'];

        // GIVEN
        const expectedError = [{
          error_code: 'INVALID_VALUE',
          element_name: 'after',
          developer_message: `Invalid 'after' date format.`,
          user_message: `Invalid 'after' date format.`
        }];
        const parameters = {
          after: 'invalid'
        };

        // WHEN
        const { status, message, response } = await faxServicesAPI.getNotifications({
          parameters,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(400);
        expect(message).to.equal('Bad Request');
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });

      it(`C50805 > sending invalid 'pagination-limit' header`, async function () {
          this.test.testRailIds = ['50805'];

          // GIVEN
          const expectedError = [{
            error_code: 'INVALID_VALUE',
            element_name: 'pagination-limit',
            developer_message: `Invalid value passed in 'pagination-limit' header.`,
            user_message: `Invalid value passed in 'pagination-limit' header.`
          }];

          // WHEN
          const { status, message, response } = await faxServicesAPI.getNotifications({
            headers: {
              'pagination-limit': 'invalid',
              'service-key': OUTBOUND_SERVICE_KEY
            },
            allowErrors: true
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          this.test.response = response;
          expect(status, 'Response status code is incorrect').to.equal(400);
          expect(message).to.equal('Bad Request');
          expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
          expect(response.body).to.be.jsonSchema(errorsSchema);
          expect(response.body.errors).to.deep.equal(expectedError);
        });

      it('C71180 > sending invalid query parameter', async function () {
        this.test.testRailIds = ['71180'];

        // GIVEN
        const expectedError = [{
          error_code: 'INVALID_VALUE',
          element_name: '[invalid]',
          developer_message: 'Parameter not supported',
          user_message: 'Parameter not supported'
        }];
        const parameters = {
          invalid: 'SENT'
        };

        // WHEN
        const { status, message, response } = await faxServicesAPI.getNotifications({
          parameters,
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(400);
        expect(message).to.equal('Bad Request');
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.body).to.be.jsonSchema(errorsSchema);
        expect(response.body.errors).to.deep.equal(expectedError);
      });
    });

    it('C50781 > should receive 403 "Forbidden" error response using invalid API token ', async function () {
      this.test.testRailIds = ['50781'];

      // GIVEN
      const expectedError = [{
          error_code: 'Forbidden'
        }];

        // WHEN
        const { status, message, response } = await faxServicesAPI.getNotifications({
          authorized: false,
          headers: {
            Authorization: 'Bearer invalidToken'
          },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        this.test.response = response;
        expect(status, 'Response status code is incorrect').to.equal(403);
        expect(message).to.equal('Forbidden');
        expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
        expect(response.body.errors).to.deep.equal(expectedError);
      });

    it('C50582 > should receive 403 "Forbidden" error response using empty API token ', async function () {
      this.test.testRailIds = ['50582'];

      // GIVEN
      const expectedError = [{
        error_code: 'Forbidden'
      }];

      // WHEN
      const { status, message, response } = await faxServicesAPI.getNotifications({
        authorized: false,
        headers: {
          Authorization: ''
        },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(message).to.equal('Forbidden');
      expect(response.headers, 'Headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in response headers is empty ').to.be.a.uuid();
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C50780 > should return an error using empty service key ', async function () {
      this.test.testRailIds = ['50780'];

      // GIVEN
      const expectedError = [{
        error_code: 'BAD_REQUEST',
        developer_message: 'One of [subscription-id, service-key] headers is required to perform the requested actions.',
        user_message: 'One of [subscription-id, service-key] headers is required to perform the requested actions.'
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getNotifications({
        headers: { 'service-key': '' },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(400);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    context('should receive 403 "Forbidden" error response using ', async () => {
      [
        {
          testCase: 'C50783 > invalid service key ',
          testRailIds: ['50783'],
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
          const { status, message, response } = await faxServicesAPI.getNotifications({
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
      });
    });

    it('C50584 should receive 403 "Forbidden" error response using a different service key (belonging to a different user)', async function () {
      this.test.testRailIds = ['50584'];
      if (ENV.includes('prod')) skip(this, 'Skipped because we don\'t have credentials for another users in production');

      // GIVEN
      const serviceKey = FAX_USER2.outbound_servicekey;
      const expectedError = [{
        error_code: 'FORBIDDEN',
        developer_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`,
        user_message: `Service key ${serviceKey} is not valid or the user is not authorized to perform the requested actions on the service key.`
      }];

      // WHEN
      const { status, message, response } = await faxServicesAPI.getNotifications({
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


    it('C60804 > should return an error using empty subscription-id ', async function () {
      this.test.testRailIds = ['60804'];

      // GIVEN
      const expectedError = [{
        error_code: 'BAD_REQUEST',
        developer_message: 'One of [subscription-id, service-key] headers is required to perform the requested actions.',
        user_message: 'One of [subscription-id, service-key] headers is required to perform the requested actions.'
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getNotifications({
        headers: { 'subscription-id': '' },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(400);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });

    it('C60803 > should return an error using invalid subscription-id ', async function () {
      this.test.testRailIds = ['60803'];

      // GIVEN
      const invalidSubscriptionID = 'invalid';
      const expectedError = [{
        error_code: 'FORBIDDEN',
        developer_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`,
        user_message: `Subscription id ${invalidSubscriptionID} is not valid or the user is not authorized to perform the requested actions on the subscription id.`
      }];

      // WHEN
      const { status, response } = await faxServicesAPI.getNotifications({
        headers: { 'subscription-id': invalidSubscriptionID },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(status, 'Response status code is incorrect').to.equal(403);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.body.errors).to.deep.equal(expectedError);
    });
  });
});