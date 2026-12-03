// utils:
const { obfuscateSensitiveData } = require('../../helpers/utils');
const { expect, addContext, config, faker } = require('../../helpers/common_libs');

const successSchema = require('../../schemas/createCoverpage');

const { generateCoverpagePayload } = require("../../helpers/data/coverpagePayloadGenerator");

// APIs:
const CoverPageApi = require('../../helpers/services/coverPageApi');
const errorSchema = require('../../schemas/errors');

const coverPageApi = new CoverPageApi();



describe('PUT /coverpages/template/{templateId}/assigntotenant @coverpage ', async () => {
  const endpoint = 'PUT /coverpages/template/{templateId}/assigntotenant';
  let templateId; let templateName

  before('create coverpage', async () => {
    console.log('qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq')
    const TEMPLATE_OWNER_ID = config.get('coverpage.principle_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload({
        templateOwnerId: TEMPLATE_OWNER_ID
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

  // we skip these cases to avoid changing tenant's coverpage (the automation user IS authorized
  // to assign to tenant, which mutates shared tenant state that cannot be safely reverted).
  it.skip('C60285 > Validate Successful Response when Account ID and Tenant id is valid @sanity', async function () {
    this.test.testRailIds = ['60285'];
    const TENANT_ID = config.get('coverpage.tenent_template_owner_id');
    // WHEN
    const assignByTenantResp = await coverPageApi.assignTemplateToTenent({
      inputTemplateId: templateId
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByTenantResp) });
    this.test.response = assignByTenantResp;
    expect(assignByTenantResp.status).to.equal(200);
    expect(assignByTenantResp.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByTenantResp.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
    expect(assignByTenantResp.body.template_id).to.equal(templateId);
    expect(assignByTenantResp.text.template_name).to.equal(templateName);
    expect(assignByTenantResp.text.template_type).to.equal('TENANT');
    expect(assignByTenantResp.text.owner_id).to.equal(TENANT_ID);
  });

  it.skip('C60290 > Validate Successful Response with given Correlation id ', async function () {
    this.test.testRailIds = ['60290'];

    // GIVEN
    const correlationId = faker.random.uuid()

    // WHEN
    const assignByTenantResp = await coverPageApi.assignTemplateToTenent({
      inputTemplateId: templateId,
      headers: { 'x-correlation-id': correlationId }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByTenantResp) });
    this.test.response = assignByTenantResp;
    expect(assignByTenantResp.status).to.equal(403);
    expect(assignByTenantResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByTenantResp.response.header['x-correlation-id']).to.equal(correlationId);
  });

  it.skip('C60288 > Validate Successful Response with given transaction id', async function () {
    this.test.testRailIds = ['60288'];

    // GIVEN
    const transactionId = faker.random.uuid()

    // WHEN
    const assignByTenantResp = await coverPageApi.assignTemplateToTenent({
      inputTemplateId: templateId,
      headers: { 'transaction-id': transactionId }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByTenantResp) });
    this.test.response = assignByTenantResp;
    expect(assignByTenantResp.status).to.equal(403);
    expect(assignByTenantResp.response.header['transaction-id']).to.be.a.uuid();
    expect(assignByTenantResp.response.header['transaction-id']).to.equal(transactionId);
  });

  it('C60286 > Validate error response when template ID is non-existing', async function () {
    this.test.testRailIds = ['60286'];

    // GIVEN 
    const nonExistingTemplate = '48ac4909-d20d-40ec-a91e-1fe7b9379d72';

    // WHEN
    const assignbyTenantResp = await coverPageApi.assignTemplateToTenent({
      inputTemplateId: nonExistingTemplate,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyTenantResp) });
    this.test.response = assignbyTenantResp;
    expect(assignbyTenantResp.status).to.equal(404);
    expect(assignbyTenantResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignbyTenantResp.response.text).to.contain('');
  });

  it('C60289 > Validate error response when template ID is invalid', async function () {
    this.test.testRailIds = ['60289'];

    // GIVEN
    const invalidTemplateId = '22321131341372';
    const expectedError = [{
      error_code: 'INVALID_VALUE',
      element_name: 'template_id',
      developer_message: `template_id value [${invalidTemplateId}] is invalid`,
      user_message: `template_id value [${invalidTemplateId}] is invalid`
    }];

    // WHEN
    const assignByTenantResp = await coverPageApi.assignTemplateToTenent({
      inputTemplateId: invalidTemplateId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByTenantResp) });
    this.test.response = assignByTenantResp;
    expect(assignByTenantResp.status).to.equal(400);
    expect(assignByTenantResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByTenantResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(assignByTenantResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C60287 > Validate Error response when token is invalid', async function () {
    this.test.testRailIds = ['60287'];

    // GIVEN
    const expectedError = [{
      error_code: 'UNAUTHORIZED',
      developer_message: 'null',
      user_message: `Authentication token is missing or invalid.`
    }];

    // WHEN
    const assignByTenantResp = await coverPageApi.assignTemplateToTenent({
      inputTemplateId: templateId,
      authorized: false,
      headers: { Authorization: `Bearer invalidToken` },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByTenantResp) });
    this.test.response = assignByTenantResp;
    expect(assignByTenantResp.status).to.equal(401);
    expect(assignByTenantResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByTenantResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(assignByTenantResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C60287 > Validate Error response when token is not provided', async function () {
    this.test.testRailIds = ['60287'];

    // GIVEN
    const expectedError = [{
      error_code: 'UNAUTHORIZED',
      developer_message: 'null',
      user_message: `Authentication token is missing or invalid.`
    }];

    // WHEN
    const assignByTenantResp = await coverPageApi.assignTemplateToTenent({
      inputTemplateId: templateId,
      authorized: false,
      headers: {},
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByTenantResp) });
    this.test.response = assignByTenantResp;
    expect(assignByTenantResp.status).to.equal(401);
    expect(assignByTenantResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByTenantResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(assignByTenantResp.response.body.errors).to.deep.equal(expectedError);
  });
});

describe('PUT /coverpages/template/{templateId}/assigntotenant @cvpage_enh', async () => {
  let templateId;
  const endpoint = 'PUT /coverpages/template/{templateId}/assigntotenant';
  const templateOwnerId = config.get('coverpage.principle_template_owner_id');

  before('create coverpages', async () => {
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)) });
    templateId = resp.body.template_id;
  });

  after('Remove coverpages', async () => {
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: templateId, headers: {}, allowErrors: true });
  });

  it('C67048 > Validate Error Response when Account ID and Tenant id is valid , Requestor is account admin', async function () {
    this.test.testRailIds = ['67048'];

    // GIVEN
    
    // WHEN
    const assignbyTenantResp = await coverPageApi.assignTemplateToTenentV2({ inputTemplateId: templateId,tokenType:'accountadmin2',allowErrors:true});
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyTenantResp) });
    this.test.response = assignbyTenantResp;
    expect(assignbyTenantResp.status).to.equal(403);
    expect(assignbyTenantResp.response.text, "user_message is wrong").to.contain('Forbidden Subject');
    expect(assignbyTenantResp.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to TENANT');
  });

  it('C67775 > Validate Error Response when Account ID and Tenant id is valid , Requestor is user', async function () {
    this.test.testRailIds = ['67775'];

    // GIVEN
    
    // WHEN
    const assignbyTenantResp = await coverPageApi.assignTemplateToTenentV2({ inputTemplateId: templateId,tokenType:'principal1',allowErrors:true});
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyTenantResp) });
    this.test.response = assignbyTenantResp;
    expect(assignbyTenantResp.status).to.equal(403);
    expect(assignbyTenantResp.response.text, "user_message is wrong").to.contain('Forbidden Subject');
    expect(assignbyTenantResp.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to TENANT');
  });
});