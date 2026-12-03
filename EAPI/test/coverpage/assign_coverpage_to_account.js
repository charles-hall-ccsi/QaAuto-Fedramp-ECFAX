// utils:
const { obfuscateSensitiveData } = require('../../helpers/utils');
const { expect, addContext, config, faker } = require('../../helpers/common_libs');
const { generateCoverpagePayload } = require("../../helpers/data/coverpagePayloadGenerator");

// validation schemas:
const successSchema = require('../../schemas/createCoverpage');

// APIs:
const CoverPageApi = require('../../helpers/services/coverPageApi');
const errorSchema = require('../../schemas/errors');

const coverPageApi = new CoverPageApi();

describe('PUT /coverpages/template/{templateId}/assignbyaccount/{accountId}  @coverpage ', async () => {

  const endpoint = 'PUT /coverpages/template/{templateId}/assignbyaccount/{accountId}';
  let templateId; let templateName
  
  before('create coverpage', async () => {
    const ACCOUNT_ID = config.get('coverpage.account_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload({
        templateOwnerId: ACCOUNT_ID,
        templateType: 'ACCOUNT'
      }))
    });
    templateId = resp.body.template_id;
    templateName = resp.body.template_name
  });

  after('Remove coverpage', async () => {
    await coverPageApi.deleteCoverPageTemplate({
      inputTemplateId: templateId
    });
  });

  it('C54666 > Validate Successful Response when Account ID and Template ID is valid @sanity ', async function () {
    this.test.testRailIds = ['54666'];
    const ACCOUNT_ID = config.get('coverpage.account_template_owner_id');
    // WHEN
    const assignbyAccountResp = await coverPageApi.assignTemplateToAccount({
      inputTemplateId: templateId,
      inputAccountId: ACCOUNT_ID
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyAccountResp) });
    this.test.response = assignbyAccountResp;
    expect(assignbyAccountResp.status).to.equal(200);
    expect(assignbyAccountResp.headers['x-correlation-id']).to.be.a.uuid();
    expect(assignbyAccountResp.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
    expect(assignbyAccountResp.body.template_id).to.equal(templateId);
    expect(assignbyAccountResp.body.template_name).to.equal(templateName);
    expect(assignbyAccountResp.body.template_type).to.equal('ACCOUNT');
    expect(assignbyAccountResp.body.owner_id).to.equal(ACCOUNT_ID);
  });

  it('C60281 > Validate Successful response with given Correlation id ', async function () {
    this.test.testRailIds = ['60281'];
    const ACCOUNT_ID = config.get('coverpage.account_template_owner_id');
    // GIVEN
    const correlationId = faker.random.uuid();

    // WHEN
    const assignByAccountResp = await coverPageApi.assignTemplateToAccount({
      inputTemplateId: templateId,
      inputAccountId: ACCOUNT_ID,
      headers: { 'x-correlation-id': correlationId }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByAccountResp) });
    this.test.response = assignByAccountResp;
    expect(assignByAccountResp.status).to.equal(200);
    expect(assignByAccountResp.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByAccountResp.header['x-correlation-id']).to.equal(correlationId);
    expect(assignByAccountResp.body.template_id).to.equal(templateId);
  });

  it('C60283 > Validate Successful response with transaction id provided', async function () {
    this.test.testRailIds = ['60283'];
    const ACCOUNT_ID = config.get('coverpage.account_template_owner_id');
    // GIVEN
    const transactionId = faker.random.uuid();

    // WHEN
    const assignByAccountResp = await coverPageApi.assignTemplateToAccount({
      inputTemplateId: templateId,
      inputAccountId: ACCOUNT_ID,
      headers: { 'transaction-id': transactionId }
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByAccountResp) });
    this.test.response = assignByAccountResp;
    expect(assignByAccountResp.status).to.equal(200);
    expect(assignByAccountResp.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByAccountResp.header['transaction-id']).to.be.a.uuid();
    expect(assignByAccountResp.header['transaction-id']).to.equal(transactionId);
    expect(assignByAccountResp.body.template_id).to.equal(templateId);
  });

  it('C54667 > Validate error response when Account ID is non-existing', async function () {
    this.test.testRailIds = ['54667'];

    // GIVEN 
    const nonExistingAccountId = faker.random.uuid();

    // WHEN
    const assignbyAccountResp = await coverPageApi.assignTemplateToAccount({
      inputTemplateId: templateId,
      inputAccountId: nonExistingAccountId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyAccountResp) });
    this.test.response = assignbyAccountResp;
    expect(assignbyAccountResp.status).to.equal(403);
    expect(assignbyAccountResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignbyAccountResp.response.text).to.contain('');
  });

  it('C54667 > Validate error response when Account ID is invalid', async function () {
    this.test.testRailIds = ['54667'];
   
    // GIVEN
    const invalidAccountId = '48ac4909-d20d-40ec-a91e';
    const expectedError = [{
      error_code: 'INVALID_VALUE',
      element_name: 'account_id',
      developer_message: `account_id value [${invalidAccountId}] is invalid`,
      user_message: `account_id value [${invalidAccountId}] is invalid`
    }];


    // WHEN
    const assignByAccountResp = await coverPageApi.assignTemplateToAccount({
      inputTemplateId: templateId,
      inputAccountId: invalidAccountId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByAccountResp) });
    this.test.response = assignByAccountResp;
    expect(assignByAccountResp.status).to.equal(400);
    expect(assignByAccountResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByAccountResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(assignByAccountResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C62771 > Validate error response when template ID is non-existing', async function () {
    this.test.testRailIds = ['62771'];
    const ACCOUNT_ID = config.get('coverpage.account_template_owner_id');
    // GIVEN 
    const nonExistingTemplateId = faker.random.uuid();

    // WHEN
    const assignByAccountResp = await coverPageApi.assignTemplateToAccount({
      inputTemplateId: nonExistingTemplateId,
      inputAccountId: ACCOUNT_ID,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByAccountResp) });
    this.test.response = assignByAccountResp;
    expect(assignByAccountResp.status).to.equal(404);
    expect(assignByAccountResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByAccountResp.response.text).to.contain('');
  });

  it('C60280 > Validate error response when template ID is invalid', async function () {
    this.test.testRailIds = ['60280'];
    const ACCOUNT_ID = config.get('coverpage.account_template_owner_id');
    // GIVEN
    const invalidTemplateId = '12345';
    const expectedError = [{
      error_code: 'INVALID_VALUE',
      element_name: 'template_id',
      developer_message: `template_id value [${invalidTemplateId}] is invalid`,
      user_message: `template_id value [${invalidTemplateId}] is invalid`
    }];


    // WHEN
    const assignByAccountResp = await coverPageApi.assignTemplateToAccount({
      inputTemplateId: invalidTemplateId,
      inputAccountId: ACCOUNT_ID,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByAccountResp) });
    this.test.response = assignByAccountResp;
    expect(assignByAccountResp.status).to.equal(400);
    expect(assignByAccountResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByAccountResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(assignByAccountResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C60282 > Validate Error response when token is not provided', async function () {
    this.test.testRailIds = ['60282'];
    const ACCOUNT_ID = config.get('coverpage.account_template_owner_id');

    // GIVEN
    const expectedError = [{
      error_code: 'UNAUTHORIZED',
      developer_message: 'null',
      user_message: `Authentication token is missing or invalid.`
    }];

    // WHEN
    const assignByAccountResp = await coverPageApi.assignTemplateToAccount({
      inputTemplateId: templateId,
      inputAccountId: ACCOUNT_ID,
      authorized: false,
      headers: {},
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByAccountResp) });
    this.test.response = assignByAccountResp;
    expect(assignByAccountResp.status).to.equal(401);
    expect(assignByAccountResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByAccountResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(assignByAccountResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C60282 > Validate Error response when token is invalid', async function () {
    this.test.testRailIds = ['60282'];

    const ACCOUNT_ID = config.get('coverpage.account_template_owner_id');
    // GIVEN
    const expectedError = [{
      error_code: 'UNAUTHORIZED',
      developer_message: 'null',
      user_message: `Authentication token is missing or invalid.`
    }];

    // WHEN
    const assignByAccountResp = await coverPageApi.assignTemplateToAccount({
      inputTemplateId: templateId,
      inputAccountId: ACCOUNT_ID,
      authorized: false,
      headers: { Authorization: `Bearer invalidToken` },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByAccountResp) });
    this.test.response = assignByAccountResp;
    expect(assignByAccountResp.status).to.equal(401);
    expect(assignByAccountResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByAccountResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(assignByAccountResp.response.body.errors).to.deep.equal(expectedError);
  });
});

describe('PUT /coverpages/template/{templateId}/assignbyaccount/{accountId}  @cvpage_enh', async () => {
  let templateId;
  const endpoint = 'PUT /coverpages/template/{templateId}/assignbyaccount/{accountId}';
  const templateOwnerId = config.get('coverpage.principle_template_owner_id');

  before('create coverpages', async () => {
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)) });
    templateId = resp.body.template_id;

  });

  after('Remove coverpages', async () => {
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: templateId, headers: {}, allowErrors: true });
  });

  it('C67046 > Validate Error Response when Account ID ,Template ID is valid and Requestor is Account admin', async function () {
    this.test.testRailIds = ['67046'];

    // GIVEN
    const accountId = config.get('coverpage.principal_2_account_id');
    // WHEN
    const assignbyAccountResp = await coverPageApi.assignTemplateToAccountV2({ inputTemplateId: templateId, inputAccountId: accountId ,tokenType:'accountadmin1',allowErrors:true});
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyAccountResp) });
    this.test.response = assignbyAccountResp;
    expect(assignbyAccountResp.status).to.equal(403);
    expect(assignbyAccountResp.response.text, "user_message is wrong").to.contain('Forbidden Subject');
    expect(assignbyAccountResp.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to ACCOUNT');
  });

  it('C67047 > Validate Error Response when Account ID ,Template ID is valid and Requestor is User', async function () {
    this.test.testRailIds = ['67047'];

    // GIVEN
    const accountId = config.get('coverpage.principal_2_account_id');
    // WHEN
    const assignbyAccountResp = await coverPageApi.assignTemplateToAccountV2({ inputTemplateId: templateId, inputAccountId: accountId ,tokenType:'principal1',allowErrors:true});
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyAccountResp) });
    this.test.response = assignbyAccountResp;
    expect(assignbyAccountResp.status).to.equal(403);
    expect(assignbyAccountResp.response.text, "user_message is wrong").to.contain('Forbidden Subject');
    expect(assignbyAccountResp.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to ACCOUNT');
  });
});