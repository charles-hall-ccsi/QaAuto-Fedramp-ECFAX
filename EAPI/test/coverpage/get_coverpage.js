// utils:
const { obfuscateSensitiveData } = require('../../helpers/utils');
const { expect, addContext, config } = require('../../helpers/common_libs');

// APIs:
const CoverPageApi = require('../../helpers/services/coverPageApi');

const coverPageApi = new CoverPageApi();
const { generateCoverpagePayload } = require("../../helpers/data/coverpagePayloadGenerator");
const { getCoverPagePayload } = require("../../helpers/data/coverpagePayloadGenerator");
const errorSchema = require('../../schemas/errors');

describe('POST /coverpages  @coverpage', async () => {
  let templateId;
  const endpoint = 'POST /coverpages';
  let faxNumber;
  let templateOwnerID;

  before('create coverpage', async () => {
    faxNumber = config.get('account_details.did');
    templateOwnerID = config.get('coverpage.principle_template_owner_id');

    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload({
        templateOwnerId: templateOwnerID
      }))
    });
    templateId = resp.body.template_id;
  });

  after('Remove coverpage', async () => {
    await coverPageApi.deleteCoverPageTemplate({
      inputTemplateId: templateId
    });
  });

  it('C60309 > Validate Successful response while getting coverpage which is assigned to a principal @sanity', async function () {
    this.test.testRailIds = ['60309'];

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpage({
      inputpayload: JSON.stringify(getCoverPagePayload({
        faxNumber
      }))
    });

    // THEN

    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(200);
  });

  it('C60310 > Validate Successful response while getting coverpage which is assigned to an account', async function () {
    this.test.testRailIds = ['60310'];

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpage({
      inputpayload: JSON.stringify(getCoverPagePayload({}))
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(200);
  });

  it('C60311 > Validate Successful response while getting coverpage which is assigned at tenant level', async function () {
    this.test.testRailIds = ['60311'];

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpage({
      inputpayload: JSON.stringify(getCoverPagePayload({}))
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(200);
  });

  it('C60312 >  Validate Successful response and macro values should be replaced with value passed from request', async function () {
    this.test.testRailIds = ['60312'];

    // GIVEN
    const faxNumberToReplace = "1213122322";
    const subject = "James A. Haley Veterans Hospital";
    const name = "test automation";

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpage({ inputpayload: JSON.stringify(getCoverPagePayload(subject, faxNumberToReplace, name)) });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(200);
    expect(getCoverpageResp.header['x-correlation-id']).to.be.a.uuid();
  });

  it('C60313 >  Validate Successful response and macros values are blank if its not present in request body', async function () {
    this.test.testRailIds = ['60313'];

    // GIVEN
    const faxNumberBlank = " ";
    const subject = " ";
    const name = " ";

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpage({ inputpayload: JSON.stringify(getCoverPagePayload(subject, faxNumberBlank, name)), allowErrors: true });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(200);
    expect(getCoverpageResp.header['x-correlation-id']).to.be.a.uuid();
  });

  it('C60314 >  Validate Error response when request body do not contain macro header field', async function () {
    this.test.testRailIds = ['60314'];

    // GIVEN
    const expectedError = [{
      error_code: 'MISSING_VALUE',
      element_name: 'macros',
      developer_message: 'Required parameter [macros] is not present',
      user_message: 'Missing Required Parameter'
    }]


    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpage({
      inputpayload: JSON.stringify({}),
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(400);
    expect(getCoverpageResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(getCoverpageResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(getCoverpageResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C60315 >  Validate Success response when request body do not contain any key value pair', async function () {
    this.test.testRailIds = ['60315'];

    // GIVEN
    const faxNumberNew = "133453532123556";
    const subject = "James A. Haley Veterans Hospital ";
    const name = "TestAutomation";

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpage({ inputpayload: JSON.stringify(getCoverPagePayload(subject, faxNumberNew, name, true, true)) });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(200);
    expect(getCoverpageResp.header['x-correlation-id']).to.be.a.uuid();
  });
});

describe('POST /coverpages  @cvpage_enh', async () => {
  let templateId;
  const endpoint = 'POST /coverpages';
  const templateOwnerId = config.get('coverpage.tenent_template_owner_id');

  before('create coverpages', async () => {
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'TENANT', templateOwnerId)) });
    templateId = resp.body.template_id;
  });

  after('Remove coverpages', async () => {
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: templateId, headers: {}, allowErrors: true });
  });

  it('C67051 > Validate Successful response while getting coverpage which is assigned at tenant level , Requestor is user', async function () {
    this.test.testRailIds = ['67051'];

    // GIVEN
    const faxNumber = "1213122322";
    const subject = "James A. Haley Veterans Hospital";
    const name = "test automation";
    const principalId = config.get('coverpage.principle_template_owner_id');
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId)) });
    const principalTemplateId = resp.body.template_id;

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpageV2({ inputpayload: JSON.stringify(getCoverPagePayload(subject, faxNumber, name)), tokenType: 'principal1', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId, headers: {}, allowErrors: true });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(200);
  });

  it('C67050 > Validate Successful response while getting coverpage which is assigned at tenant level and Reqeustor is account admin', async function () {
    this.test.testRailIds = ['67050'];

    // GIVEN
    const faxNumber = "1213122322";
    const subject = "James A. Haley Veterans Hospital";
    const name = "test automation";
    const principalId = config.get('coverpage.principle_template_owner_id');
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId)) });
    const principalTemplateId = resp.body.template_id;

    // WHEN
    const getCoverpageResp = await coverPageApi.getCoverpageV2({ inputpayload: JSON.stringify(getCoverPagePayload(subject, faxNumber, name)), tokenType: 'accountadmin1', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId, headers: {}, allowErrors: true });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResp) });
    this.test.response = getCoverpageResp;
    expect(getCoverpageResp.status).to.equal(200);
  });
});