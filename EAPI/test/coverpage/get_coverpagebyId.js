// utils:
const { obfuscateSensitiveData } = require('../../helpers/utils');
const { expect, addContext, config, faker } = require('../../helpers/common_libs');

// APIs:
const CoverPageApi = require('../../helpers/services/coverPageApi');

const coverPageApi = new CoverPageApi();

const { generateCoverpagePayload } = require("../../helpers/data/coverpagePayloadGenerator");
const { getCoverPagePayload } = require("../../helpers/data/coverpagePayloadGenerator");
const errorSchema = require('../../schemas/errors')




// This test cases we are not checking file content as file can't be extracted from response
describe('POST /coverpages by id  @coverpage', async () => {
  const endpoint = 'POST /coverpages/{templateId}';

  context('need coverpage template', async () => {
    let templateId;
    let principalID;

    before('create coverpage', async () => {
      principalID = config.get('coverpage.principle_template_owner_id');
      const resp = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: principalID
        }))
      });
      templateId = resp.body.template_id;
    });

    after('Remove coverpage', async () => {
      await coverPageApi.deleteCoverPageTemplate({
        inputTemplateId: templateId
      });
    });

    it('C58237 > Validate Successful response having valid Principal id and no macros @sanity', async function() {
      this.test.testRailIds = ['58237'];

      // WHEN
      const getCoverpageResp = await coverPageApi.getCoverpageById({
        inputpayload: JSON.stringify({ macros : {}}),
        inputTemplateId: templateId
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
      this.test.response = getCoverpageResp;
      expect(getCoverpageResp.status).to.equal(200);
      expect(getCoverpageResp.header['x-correlation-id']).to.be.a.uuid();
    });

    it('C54660 > Validate Successful response having valid Principal id and macros matching', async function() {
      this.test.testRailIds = ['54660'];

      // WHEN
      const getCoverpageResp = await coverPageApi.getCoverpageById({
        inputpayload: JSON.stringify(getCoverPagePayload({})),
        inputTemplateId: templateId
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
      this.test.response = getCoverpageResp;
      expect(getCoverpageResp.status).to.equal(200);
      expect(getCoverpageResp.header['x-correlation-id']).to.be.a.uuid();
    });

    it('C58363 >  Validate Successful response with given Correlation id', async function () {
      this.test.testRailIds = ['58363'];

      // GIVEN
      const correlationId = faker.random.uuid()

      // WHEN
      const getCoverpageResp = await coverPageApi.getCoverpageById({
        inputpayload: JSON.stringify(getCoverPagePayload({})),
        inputTemplateId: templateId,
        headers: { 'x-correlation-id': correlationId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
      this.test.response = getCoverpageResp;
      expect(getCoverpageResp.status).to.equal(200);
      expect(getCoverpageResp.header['x-correlation-id']).to.be.a.uuid();
      expect(getCoverpageResp.header['x-correlation-id']).to.equal(correlationId);
    });

    it('C58365 > Validate Successful response with transaction id provided', async function () {
      this.test.testRailIds = ['58365'];

      // GIVEN
      const transactionId = faker.random.uuid()

      // WHEN
      const getCoverpageResp = await coverPageApi.getCoverpageById({
        inputpayload: JSON.stringify(getCoverPagePayload({})),
        inputTemplateId: templateId,
        headers: { 'transaction-id': transactionId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
      this.test.response = getCoverpageResp;
      expect(getCoverpageResp.status).to.equal(200);
      expect(getCoverpageResp.header['transaction-id']).to.be.a.uuid();
      expect(getCoverpageResp.header['transaction-id']).to.equal(transactionId);
    });

    it('C58362 > Validate error response if not passing token', async function () {
      this.test.testRailIds = ['58362'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: `Authentication token is missing or invalid.`
      }];

      // WHEN
      const getCoverpageResp = await coverPageApi.getCoverpageById({
        inputpayload: JSON.stringify(getCoverPagePayload({})),
        inputTemplateId: templateId,
        authorized: false,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
      this.test.response = getCoverpageResp;
      expect(getCoverpageResp.status).to.equal(401);
      expect(getCoverpageResp.response.header['x-correlation-id']).to.be.a.uuid();
      expect(getCoverpageResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(getCoverpageResp.response.body.errors).to.deep.equal(expectedError);
    });

    it('C58364 > Validate error response if passing invalid token', async function () {
      this.test.testRailIds = ['58364'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: `Authentication token is missing or invalid.`
      }];

      // WHEN
      const getCoverpageResp = await coverPageApi.getCoverpageById({
        inputpayload: JSON.stringify(getCoverPagePayload({})),
        inputTemplateId: templateId,
        authorized: false,
        headers: { Authorization: `Bearer invalidToken` },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
      this.test.response = getCoverpageResp;
      expect(getCoverpageResp.status).to.equal(401);
      expect(getCoverpageResp.response.header['x-correlation-id']).to.be.a.uuid();
      expect(getCoverpageResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(getCoverpageResp.response.body.errors).to.deep.equal(expectedError);
    });
  })

  it('C54661 > Validate Error response having invalid template id', async function () {
    this.test.testRailIds = ['54661'];

    // GIVEN
    const invalidTemplateId = "ba38c2ac-186b-4f03-21db";
    const expectedError = [{
      error_code: 'INVALID_VALUE',
      element_name: 'template_id',
      developer_message: `template_id value [${invalidTemplateId}] is invalid`,
      user_message: `template_id value [${invalidTemplateId}] is invalid`
    }]

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpageById({
      inputpayload: JSON.stringify(getCoverPagePayload({})),
      inputTemplateId: invalidTemplateId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(400);
    expect(getCoverpageResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(getCoverpageResp.response.body).to.be.jsonSchema(errorSchema);
    expect(getCoverpageResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C54661 > Validate Error response having non-existing template id', async function () {
    this.test.testRailIds = ['54661'];

    // GIVEN
    const nonExistingTemplateId = faker.random.uuid();

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpageById({
      inputpayload: JSON.stringify(getCoverPagePayload({})),
      inputTemplateId: nonExistingTemplateId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(404);
    expect(getCoverpageResp.response.headers).to.contain.keys('x-correlation-id');
    expect(getCoverpageResp.response.headers['x-correlation-id']).to.be.a.uuid();
  });

  it('C54662 > Validate Error response having invalid template id and no macros name matching', async function () {
    this.test.testRailIds = ['54662'];

    // GIVEN
    const invalidTemplateId = "ba38c2ac-186b-4f03-21db";
    const expectedError = [{
      error_code: 'INVALID_VALUE',
      element_name: 'template_id',
      developer_message: `template_id value [${invalidTemplateId}] is invalid`,
      user_message: `template_id value [${invalidTemplateId}] is invalid`
    }]

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpageById({
      inputpayload: JSON.stringify(getCoverPagePayload({
        macros: {
          someName: 'invalid'
        }
      })),
      inputTemplateId: invalidTemplateId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(400);
    expect(getCoverpageResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(getCoverpageResp.response.body).to.be.jsonSchema(errorSchema);
    expect(getCoverpageResp.response.body.errors).to.deep.equal(expectedError);
  });
});

describe('POST /coverpages  @cvpage_enh', async () => {
  let templateId;
  const endpoint = 'POST /coverpages/{templateId}';
  const templateOwnerId = config.get('coverpage.tenent_template_owner_id');

  before('create coverpages', async () => {
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'TENANT', templateOwnerId)) });
    templateId = resp.body.template_id;
  });

  after('Remove coverpages', async () => {
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: templateId, headers: {}, allowErrors: true });
  });


  it('C67052 > Validate Successful response having valid Principal id and no macros, Requestor is account admin', async function () {
    this.test.testRailIds = ['67052'];

    // GIVEN
    const faxNumber = "1213122322";
    const subject = "James A. Haley Veterans Hospital";
    const name = "test automation";
    const principalId = config.get('coverpage.principle_template_owner_id');
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId)) });
    const principalTemplateId = resp.body.template_id;

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpageByIdV2({ inputpayload: JSON.stringify(getCoverPagePayload(subject, faxNumber, name)), inputTemplateId: principalTemplateId, tokenType: 'accountadmin1', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId, headers: {}, allowErrors: true });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(200);
    expect(getCoverpageResp.header['x-correlation-id']).to.be.a.uuid();

  });

  it('C67053 > Validate Successful response having valid Principal id and no macros, Requestor is user', async function () {
    this.test.testRailIds = ['67053'];

    // GIVEN
    const faxNumber = "1213122322";
    const subject = "James A. Haley Veterans Hospital";
    const name = "test automation";
    const principalId = config.get('coverpage.principle_template_owner_id');
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId)) });
    const principalTemplateId = resp.body.template_id;

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpageByIdV2({ inputpayload: JSON.stringify(getCoverPagePayload(subject, faxNumber, name)), inputTemplateId: principalTemplateId, tokenType: 'principal1', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId, headers: {}, allowErrors: true });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(200);
    expect(getCoverpageResp.header['x-correlation-id']).to.be.a.uuid();
  });
});