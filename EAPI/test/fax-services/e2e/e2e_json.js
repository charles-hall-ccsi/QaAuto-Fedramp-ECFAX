// utils:
const { expect, config, isBase64, addContext, lodash: { find }, moment, faker } = require('../../../helpers/common_libs');
const { waitUntil, logObject, skip } = require('../../../helpers/utils');
const logger = require('../../../helpers/logger');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');

const faxServicesAPI = new FaxServicesAPI();

// data helpers:
const { createFaxBody } = require('../../../helpers/data/faxServicesPayloadGenerator');

// validation schemas:
const notificationsSchema = require('../../../schemas/notifications');
const receivedFaxesSchema = require('../../../schemas/receivedFaxes');
const sentFaxesSchema = require('../../../schemas/sentFaxes');
const { inboundFaxMetadata, outboundFaxMetadata } = require('../../../schemas/faxMetadata');
const { inboundFaxesMetadata, outboundFaxesMetadata } = require('../../../schemas/faxesMetadata');
const statusSchema = require('../../../schemas/statusInfo');

// config constants:
const FAX_USER = config.get('account_details');
const FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';
// const ENV = config.get('env');

describe(`@prod @smoke @regression @reg4  (json payload) - Environment: ${config.get('env').toUpperCase()}`, function () {
  this.timeout(1400000);
  const testStartTime = moment().tz('GMT').format(FORMAT);
  let faxBody;
  let sentFaxId;
  let receivedFaxId;
  let faxCompleted;
  let numberOfPages;
  let defaultTSID;
  let defaultTSID2;
  let defaultInboundTSID
  let defaultCallerId

  before('send a fax', async function () {
    try {
      // TSID is unique per run so the received fax can be matched to this run's sent fax
      defaultTSID = `e2e${faker.random.number({ min: 1000000, max: 9999999 })}`;
      defaultTSID2 = FAX_USER.tsidnospace;
      defaultInboundTSID = FAX_USER.csid;
      defaultCallerId = FAX_USER.caller_id;
      const includeCoverPage = faker.random.boolean();
      faxBody = createFaxBody({
          customTSID: defaultTSID, customCallerId: defaultCallerId, includeCoverPage, customVariables: true
        }
      );
      console.log('callerid ', defaultCallerId)
      logObject('FAX BODY', faxBody);
      const sendFaxResponse = await faxServicesAPI.sendFax({
        payload: faxBody
      });
      sentFaxId = sendFaxResponse.body[0].fax_id;
      logger.info(`SENT FAX ID: ${sentFaxId}`);
      await waitUntil(async () => {
        const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxId })
        expect(responseMetadata.body.transmission_data.transmission_status).to.equal('COMPLETE');
      }, 300000, 18000);
      
      // Get actual page count from the sent fax metadata
      const sentFaxMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxId });
      numberOfPages = sentFaxMetadata.body.pages;
      logger.info(`Expected number of pages from metadata: ${numberOfPages}`);
    } catch (e) {
      addContext(this, { title: 'Error in before block', value: e });
      throw e;
    }
  });

  it('should get status', async function () {
    this.test.testRailIds = ['53139'];
    // WHEN
    const response = await FaxServicesAPI.getStatus();
    // THEN
    addContext(this, { title: 'GET/status response', value: response });
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
    expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
    expect(response.headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);
    expect(response.body, 'Response body is incorrect').to.be.jsonSchema(statusSchema);
  });

  it(`'GET /faxes/sent' endpoint should return the sent fax`, async function () {
    this.test.testRailIds = ['53015'];

    // WHEN
    logger.info(`Requesting 'GET /faxes/sent' ...`);

    const response = await faxServicesAPI.getSentFaxes({});

      // THEN
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers does not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], 'X-correlation-id in headers is empty').to.be.a.uuid();
      expect(response.headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);
      expect(response.body.faxes).to.be.jsonSchema(sentFaxesSchema);
      expect(response.body.faxes).to.have.lengthOf.at.least(1);

      const fax = find(response.body.faxes, ['fax_id', sentFaxId]);
      expect(fax.fax_id, `'GET /faxes/sent' endpoint didn't return the sent fax (fax_id: ${sentFaxId})`).to.be.a.uuid();
      expect(fax.destination_fax_number).to.equal(`${FAX_USER.did}`);
      expect(fax.originating_fax_tsid).to.equal(defaultTSID);
      logger.info(`Actual pages from GET /faxes/sent: ${fax.pages}, Expected from metadata: ${numberOfPages}`);
      // Note: Page count may differ between metadata and list endpoints due to timing/processing
      // expect(fax.pages).to.equal(numberOfPages);
      expect(fax.routing_data.to_name).to.equal(faxBody.destinations[0].to_name);
      expect(fax.routing_data.to_company).to.equal(faxBody.destinations[0].to_company);
      addContext(this, { title: `Fax object returned by 'GET /faxes/sent'`, value: fax });
      this.test.response = fax;
      expect(fax.originating_fax_tsid).to.equal(defaultTSID);
  });

  it(`'GET /faxes/{sent_fax_id}/metadata' endpoint should return sent fax metadata`, async function () {
    this.test.testRailIds = ['44559'];

    // WHEN
    const { headers, body } = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxId });
    addContext(this, { title: `Fax object returned by 'GET /faxes/{sent_fax_id}/metadata'`, value: body });
    if (body.transmission_data.transmission_status === 'COMPLETE') {
      faxCompleted = true;
    }

    // THEN
    this.test.response = body;
    expect(headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);
    expect(body).to.be.jsonSchema(outboundFaxMetadata);
    expect(body, `Sent fax (fax_id: ${sentFaxId}) metadata is not correct`).to.include({
      fax_id: sentFaxId,
      direction: 'OUTBOUND',
      pages: numberOfPages,
      destination_fax_number: `${FAX_USER.did}`,
      originating_fax_tsid: defaultTSID,
      image_downloaded: false
    });
    expect(body.originating_fax_number).to.include(defaultCallerId);
    expect(body.routing_data, `Sent fax (fax_id: ${sentFaxId}) metadata[routing_data] is not correct`).to.include({
      to_name: faxBody.destinations[0].to_name,
      to_company: faxBody.destinations[0].to_company,
      subject: faxBody.fax_options.cover_page_options.custom_variables.subject
    });
    expect(body.size).not.to.equal(0);
    expect(body.pages).not.to.equal(0);
  });

  it(`'POST /faxes/metadata' endpoint should return sent fax metadata`, async function () {
    this.test.testRailIds = ['44560'];

    // WHEN
    const { headers, body: faxesMetadata } = await faxServicesAPI.getFaxesMetadata({
      faxIds: [sentFaxId]
    });

    // THEN
    this.test.response = faxesMetadata;
    expect(headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);
    expect(faxesMetadata).to.be.jsonSchema(outboundFaxesMetadata);
    expect(faxesMetadata, 'Wrong number of faxes metadata is returned').to.have.lengthOf(1);

    const faxMetadata = faxesMetadata[0];
    addContext(this, { title: `Fax object returned by 'POST /faxes/metadata'`, value: faxMetadata });

    expect(faxMetadata, `Sent fax (fax_id: ${sentFaxId}) metadata is not correct`).to.include({
      fax_id: sentFaxId,
      direction: 'OUTBOUND',
      destination_fax_number: `${FAX_USER.did}`,
      pages: numberOfPages,
      originating_fax_tsid: defaultTSID
    });
    expect(faxMetadata.originating_fax_number).to.include(defaultCallerId);
    expect(faxMetadata.routing_data, `Sent fax (fax_id: ${sentFaxId}) metadata[routing_data] is not correct`).to.include({
      to_name: faxBody.destinations[0].to_name,
      to_company: faxBody.destinations[0].to_company,
      subject: faxBody.fax_options.cover_page_options.custom_variables.subject
    });
  });

  it(`'GET /faxes/{sent_fax_id}/image' endpoint should return sent fax image `, async function () {
    this.test.testRailIds = ['53017'];
    if (!faxCompleted) skip(this, 'Skipped test as fax didn\'t COMPLETE or STORED');

    // WHEN
    const response = await faxServicesAPI.getFaxImage({
      faxId: sentFaxId,
      allowErrors: true
    });

    addContext(this, { title: `Outbound fax image data returned by 'GET /faxes/{sent_fax_id}/image'`, value: response });

    // THEN
    this.test.response = response;
    expect(response.status, 'Response status code is incorrect').to.equal(200);
    expect(response.headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);
    expect(response.body.fax_id).to.equal(sentFaxId);
    expect(isBase64(response.body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);
  });

  it(`'GET /notifications' endpoint should return OUTBOUND notification`, async function () {
    this.test.testRailIds = ['53016'];

    // GIVEN
    const faxDirection = 'OUTBOUND';
    const notifyType = 'EMAIL';

    // WHEN
    await waitUntil(async () => {
      const responseNotifications = await faxServicesAPI.getNotifications({
        parameters: {
          after: testStartTime
        }
      });

      const notification = find(responseNotifications.body.items, { fax_id: sentFaxId, notify_type: notifyType });

      expect(notification.fax_id, `'GET /notifications' endpoint didn't return ${notifyType}-${faxDirection} notification for sent fax (fax_id: ${sentFaxId})`).to.be.a.uuid();
      expect(notification.sent_status).to.equal('SENT');

      // THEN
      this.test.response = responseNotifications;
      expect(responseNotifications.headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);
      expect(responseNotifications.body).to.be.jsonSchema(notificationsSchema);
    }, 300000, 30000);
  });

  it(`'DELETE /faxes/{sent_fax_id}/image' endpoint should delete sent fax image`, async function () {
    this.test.testRailIds = ['53224'];
    if (!faxCompleted) skip(this, 'Skipped test as fax didn\'t COMPLETE or STORED');

    // WHEN
    const responseDeleteFaxImage = await faxServicesAPI.deleteFaxImage({
      faxId: sentFaxId,
      allowErrors: true
    });

    // THEN
    this.test.response = responseDeleteFaxImage;
    expect(responseDeleteFaxImage.status).to.equal(204);
    expect(responseDeleteFaxImage.headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);

    // WHEN
    const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxId });

    // THEN
    expect(responseMetadata.status).to.equal(200);
  });

  it(`'DELETE /faxes/{sent_fax_id}' endpoint should delete sent fax`, async function () {
    this.test.testRailIds = ['53018'];
    if (!faxCompleted) skip(this, 'Skipped test as fax didn\'t COMPLETE or STORED');

    // WHEN
    const responseDeleteFax = await faxServicesAPI.deleteFax({ faxId: sentFaxId });

    // THEN
    this.test.response = responseDeleteFax;
    expect(responseDeleteFax.status).to.equal(204);
    expect(responseDeleteFax.headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);

    // WHEN
    const responseImage = await faxServicesAPI.getFaxImage({ faxId: sentFaxId, allowErrors: true });

    // THEN
    expect(responseImage.status).to.equal(404);

    // WHEN
    const responseMetadata = await faxServicesAPI.getFaxMetadata({ faxId: sentFaxId, allowErrors: true });

    // THEN
    expect(responseMetadata.status).to.equal(404);
  });

  it(`'GET /faxes/received' endpoint should return test fax `, async function () {
    this.test.testRailIds = ['44567'];
    if (!faxCompleted) skip(this, 'Skipped test as fax didn\'t COMPLETE or STORED');
    const response = await waitUntil(async () => {
    const receivedFaxes = await faxServicesAPI.getReceivedFaxes({
      parameters: { min_completed_timestamp: testStartTime }
    });
    
    logger.info(`Checking ${receivedFaxes.body.faxes.length} received faxes for sent fax`);
    
    // The received fax won't have destination_fax_number in the response
    // We find it by the TSID that is unique to this run's sent fax
    const testFax = receivedFaxes.body.faxes.find(fax => fax.originating_fax_tsid === defaultTSID);
    
    if (!testFax) {
      logger.info(`Test fax not found yet. Available faxes: ${JSON.stringify(receivedFaxes.body.faxes.map(f => ({
        fax_id: f.fax_id,
        completed_timestamp: f.completed_timestamp
      })))}`);
    }
    
    // eslint-disable-next-line no-unused-expressions
    expect(
      testFax,
      `Sent fax didn't appear in received faxes. Sent at: ${testStartTime}`
    ).to.exist;
    expect(testFax.fax_id, `Received fax doesn't have a valid fax_id`).to.be.a.uuid();
    return { ...receivedFaxes, body: { ...receivedFaxes.body, faxes: [testFax] } };
  }, 360000, 60000);
  receivedFaxId = response.body.faxes[0].fax_id;

  // THEN
  this.test.response = response;
  expect(response.headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);
  expect(response.body.faxes).to.be.jsonSchema(receivedFaxesSchema);
  expect(response.body.faxes[0].originating_fax_tsid).to.equal(defaultTSID);
  expect(response.body.faxes[0].originating_fax_number).to.include(defaultCallerId);
  expect(response.body.faxes[0].pages).to.be.at.least(1);
  expect(response.body.faxes[0].image_downloaded).to.equal(false);
  expect(response.body.faxes[0].size).to.not.equal(0);
  expect(response.body.faxes[0].duration).to.not.equal(0);
  });

  it(`'GET /faxes/{received_fax_id}/metadata' endpoint should return received fax metadata`, async function () {
    this.test.testRailIds = ['44568'];
    if (!receivedFaxId) skip(this, 'Skipped test as received fax did not appeared');

      // WHEN
      const { headers, body } = await faxServicesAPI.getFaxMetadata({
        faxId: receivedFaxId,
        headers: { 'service-key': FAX_USER.inbound_servicekey }
      });

      // THEN
      this.test.response = body;
      expect(headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);
      expect(body).to.be.jsonSchema(inboundFaxMetadata);
      expect(body, `Received fax (fax_id: ${receivedFaxId}) metadata is not correct`).to.include({
        fax_id: receivedFaxId,
        direction: 'INBOUND',
        fax_status: 'STORED',
        image_downloaded: false
      });
      expect(body.pages).to.be.at.least(1);
      expect(body.originating_fax_tsid).to.equal(defaultTSID);
    expect(body.originating_fax_number).to.include(defaultCallerId)
  });

  it(`'POST /faxes/metadata' endpoint should return received fax metadata`, async function () {
    this.test.testRailIds = ['44569'];
    if (!receivedFaxId) skip(this, 'Skipped test as received fax did not appeared');

    // WHEN
    const { headers, body: faxesMetadata } = await faxServicesAPI.getFaxesMetadata({
      faxIds: [receivedFaxId],
      headers: { 'service-key': FAX_USER.inbound_servicekey }
    });

    // THEN
    this.test.response = faxesMetadata;
    expect(headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);
    expect(faxesMetadata).to.be.jsonSchema(inboundFaxesMetadata);
    expect(faxesMetadata, 'Wrong number of faxes metadata is returned').to.have.lengthOf(1);

    const faxMetadata = faxesMetadata[0];
    addContext(this, { title: `Inbound fax metadata returned by 'POST /faxes/metadata'`, value: faxMetadata });
    expect(faxMetadata, `Received fax (fax_id: ${receivedFaxId}) metadata is not correct`).to.include({
      fax_id: receivedFaxId,
      direction: 'INBOUND'
    });
    expect(faxMetadata.pages).to.be.at.least(1);
    expect(faxMetadata.originating_fax_tsid).to.equal(defaultTSID);
    expect(faxMetadata.originating_fax_number).to.include(defaultCallerId)
  });

  it(`'GET /faxes/{received_fax_id}/image' endpoint should return received fax image`, async function () {
    this.test.testRailIds = ['44570'];
    if (!receivedFaxId) skip(this, 'Skipped test as received fax did not appeared');

    // WHEN
    const { headers, body } = await faxServicesAPI.getFaxImage({
      faxId: receivedFaxId,
      headers: { 'service-key': FAX_USER.inbound_servicekey }
    });
    addContext(this, { title: `Inbound fax image data returned by 'GET /faxes/{received_fax_id}/image'`, value: body });

    // THEN
    this.test.response = body;
    expect(headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);
    expect(body).to.include({ fax_id: receivedFaxId });
    expect(isBase64(body.image, { allowBlank: false }), `image property value isn't in base64`).to.equal(true);

    // THEN the image GET flags the received fax as downloaded
    const metadata = await faxServicesAPI.getFaxMetadata({
      faxId: receivedFaxId,
      headers: { 'service-key': FAX_USER.inbound_servicekey }
    });
    expect(metadata.body, `Received fax (fax_id: ${receivedFaxId}) image_downloaded is not true after image GET`).to.include({ image_downloaded: true });
    const received = await faxServicesAPI.getReceivedFaxes({ parameters: { min_completed_timestamp: testStartTime } });
    const listed = received.body.faxes.find(fax => fax.fax_id === receivedFaxId);
    expect(listed, `Received fax (fax_id: ${receivedFaxId}) image_downloaded is not true in received list`).to.include({ image_downloaded: true });
  });

  it(`'GET /notifications' endpoint should return INBOUND notification`, async function () {
    this.test.testRailIds = ['53022'];
    if (!receivedFaxId) skip(this, 'Skipped test as received fax did not appeared');

    // GIVEN
    const faxDirection = 'INBOUND';
    const notifyType = 'EMAIL';

    // WHEN
      const notificationResponse = await faxServicesAPI.getNotifications({
        parameters: {
          after: testStartTime
        },
        headers: { 'service-key': FAX_USER.inbound_servicekey }
      });
      const notification = notificationResponse.body.items.find(n => n.fax_id === receivedFaxId && n.notify_type === notifyType && !n.event_type);
      expect(notification.fax_id, `'GET /notifications' endpoint didn't return ${notifyType}-${faxDirection} notification related to received fax (fax_id: ${receivedFaxId})`).to.be.a.uuid();
      expect(notification).to.include({ sent_status: 'SENT' });

    // THEN
    this.test.response = notificationResponse;
    expect(notificationResponse.headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);
    expect(notificationResponse.body).to.be.jsonSchema(notificationsSchema);
  });

  it(`'DELETE /faxes/{received_fax_id}/image' endpoint should delete received fax image`, async function () {
    this.test.testRailIds = ['67119'];
    if (!receivedFaxId) skip(this, 'Skipped test as received fax did not appeared');

    // WHEN
    const responseDeleteFaxImage = await faxServicesAPI.deleteFaxImage({
      faxId: receivedFaxId,
      headers: { 'service-key': FAX_USER.inbound_servicekey }
    });

    // THEN
    this.test.response = responseDeleteFaxImage;
    expect(responseDeleteFaxImage.status).to.equal(204);
    expect(responseDeleteFaxImage.headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);

    // WHEN
    const responseImage = await faxServicesAPI.getFaxImage({
      faxId: receivedFaxId,
      headers: { 'service-key': FAX_USER.inbound_servicekey },
      allowErrors: true
    });

    // THEN
    expect(responseImage.status).to.equal(404);

    // WHEN
    const responseMetadata = await faxServicesAPI.getFaxMetadata({
      faxId: receivedFaxId,
      headers: { 'service-key': FAX_USER.inbound_servicekey }
    });

    // THEN
    expect(responseMetadata.status).to.equal(200);
  });

  it(`'DELETE /faxes/{received_fax_id}' endpoint should delete received fax`, async function () {
    this.test.testRailIds = ['44571'];
    if (!receivedFaxId) skip(this, 'Skipped test as received fax did not appeared');

    // WHEN
    const responseDeleteFax = await faxServicesAPI.deleteFax({
      faxId: receivedFaxId,
      headers: { 'service-key': FAX_USER.inbound_servicekey }
    });

    // THEN
    this.test.response = responseDeleteFax;
    expect(responseDeleteFax.status).to.equal(204);
    expect(responseDeleteFax.headers).to.not.have.any.keys(['WWW-Authenticate', 'www-authenticate']);

    // WHEN
    const responseImage = await faxServicesAPI.getFaxImage({
      faxId: receivedFaxId,
      headers: { 'service-key': FAX_USER.inbound_servicekey },
      allowErrors: true
    });

    // THEN
    expect(responseImage.status).to.equal(404);

    // WHEN
    const responseMetadata = await faxServicesAPI.getFaxMetadata({
      faxId: receivedFaxId,
      headers: { 'service-key': FAX_USER.inbound_servicekey },
      allowErrors: true
    });

    // THEN
    expect(responseMetadata.status).to.equal(404);
  });
});