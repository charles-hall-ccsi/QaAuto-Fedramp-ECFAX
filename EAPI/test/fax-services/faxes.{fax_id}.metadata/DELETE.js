// The delete metadata endpoint is being removed: FREAPI-1190

// utils:
const { expect, config, lodash: { sample }, addContext, moment } = require('../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../helpers/utils');

// APIs:
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');

const faxServicesApi = new FaxServicesAPI();

describe('DELETE /faxes/{fax_id}/metadata @regression @reg2 ', async () => {
  const endpoint = 'DELETE /faxes/{fax_id}/metadata';
  let inboundServiceKey;
  let receivedFaxId;
  let sentFaxId;

  before('get inbound and outbound faxId', async () => {
    inboundServiceKey = config.get('account_details.inbound_servicekey');

    // get all sent faxes:
    const requestParams = {
      transmission_status: 'complete'
    };
    const sentFaxesResponse = await faxServicesApi.getSentFaxes(
      {
        parameters: requestParams
      });

    // find a fax with valid image:
    sentFaxId = sample(sentFaxesResponse.body.faxes).fax_id;

    // get all received faxes:
    const receivedFaxesResponse = await faxServicesApi.getReceivedFaxes({
      parameters: {
        min_completed_timestamp: moment().subtract(6, 'days').format('YYYY-MM-DDTHH:mm:ss')
      }
    });

    // find a fax with valid image:
    receivedFaxId = sample(receivedFaxesResponse.body.faxes).fax_id;
  });

    it('C60857 > should NOT delete outbound fax metadata', async function () {
    this.test.testRailIds = ['60857'];

    // GIVEN
      const expectedError = [{
        error_code: 'UNEXPECTED_ERROR',
        developer_message: 'Unexpected exception has occured: Request method \'DELETE\' is not supported',
        user_message: 'Unexpected exception has occured: Request method \'DELETE\' is not supported'
      }];

    // WHEN
    const response = await faxServicesApi.deleteFaxMetadata({
      faxId: sentFaxId,
      allowErrors: true
    })

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    expect(response.status).to.equal(405);
    expect(response.response.headers).to.contain.keys('x-correlation-id');
    expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
    expect(response.response.body.errors).to.deep.equal(expectedError);


    // WHEN
    const metadataResponse = await faxServicesApi.getFaxMetadata({ faxId: sentFaxId, allowErrors: true });

    // THEN
    expect(metadataResponse.status).equal(200);
  });

    it('C60858 > should NOT delete inbound fax metadata', async function () {
    this.test.testRailIds = ['60858'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNEXPECTED_ERROR',
        developer_message: 'Unexpected exception has occured: Request method \'DELETE\' is not supported',
        user_message: 'Unexpected exception has occured: Request method \'DELETE\' is not supported'
      }];

    // WHEN
    const response = await faxServicesApi.deleteFaxMetadata({
      faxId: receivedFaxId,
      headers: { 'service-key': inboundServiceKey },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
      expect(response.status).to.equal(405);
      expect(response.response.headers).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body.errors).to.deep.equal(expectedError);

    // WHEN
    const { status } = await faxServicesApi.getFaxMetadata({
      faxId: receivedFaxId,
      headers: { 'service-key': inboundServiceKey }
    });

    // THEN
    expect(status).equal(200);

    // WHEN
    const imageResponse = await faxServicesApi.getFaxImage({
      faxId: receivedFaxId,
      headers: { 'service-key': inboundServiceKey }
    });

    // THEN
    expect(imageResponse.status).to.equal(200);
  });
});