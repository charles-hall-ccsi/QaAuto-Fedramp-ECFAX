// utils:
const { obfuscateSensitiveData } = require('../../helpers/utils');
const { expect, addContext, config, faker } = require('../../helpers/common_libs');
const { generateCoverpagePayload } = require('../../helpers/data/coverpagePayloadGenerator');

// validation schemas:
const successSchema = require('../../schemas/createCoverpage');
const errorSchema = require('../../schemas/errors');

// APIs:
const CoverPageApi = require('../../helpers/services/coverPageApi');

const coverPageApi = new CoverPageApi();



describe('PUT /coverpages/template/{templateId}/assignbyprincipal/{principalId} @coverpage ', async () => {
  const endpoint = 'PUT /coverpages/template/{templateId}/assignbyprincipal/{principalId}';
  let templateId;
  let templateName

  before('create coverpage', async () => {
    const PRINCIPAL_ID = config.get('coverpage.principle_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload({
        templateOwnerId: PRINCIPAL_ID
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

  it('C54665 > Validate Successful Response when template id and principal Id are valid @sanity', async function () {
    this.test.testRailIds = ['54665'];
    const PRINCIPAL_ID = config.get('coverpage.principle_template_owner_id');
    // WHEN
    const assignByPrincipalResp = await coverPageApi.assignTemplateToUser({
      inputTemplateId: templateId,
      inputPrincipleId: PRINCIPAL_ID
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByPrincipalResp) });
    this.test.response = assignByPrincipalResp;
    expect(assignByPrincipalResp.status).to.equal(200);
    expect(assignByPrincipalResp.headers['x-correlation-id']).to.be.a.uuid();
    expect(assignByPrincipalResp.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
    expect(assignByPrincipalResp.body.template_id).to.equal(templateId);
    expect(assignByPrincipalResp.body.template_name).to.equal(templateName);
    expect(assignByPrincipalResp.body.template_type).to.equal('PRINCIPAL');
    expect(assignByPrincipalResp.body.primary_principal_id).to.equal(PRINCIPAL_ID);
    expect(assignByPrincipalResp.body.owner_id).to.equal(PRINCIPAL_ID);
  });

  it('C54668 > Validate Error response when provided template id is non-existing', async function () {
    this.test.testRailIds = ['54668'];
    const PRINCIPAL_ID = config.get('coverpage.principle_template_owner_id');
    // GIVEN 
    const invalidTemplateId = faker.random.uuid();

    // WHEN
    const assignByPrincipalResp = await coverPageApi.assignTemplateToUser({
      inputTemplateId: invalidTemplateId,
      inputPrincipleId: PRINCIPAL_ID,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByPrincipalResp) });
    this.test.response = assignByPrincipalResp;
    expect(assignByPrincipalResp.status).to.equal(404);
    expect(assignByPrincipalResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByPrincipalResp.response.text).to.contain('');
  });

  it('C58358 > Validate Error response when invalid template id is provided', async function () {
    this.test.testRailIds = ['58358'];
    const PRINCIPAL_ID = config.get('coverpage.principle_template_owner_id');
    // GIVEN
    const invalidTemplateId = '12345';
    const expectedError = [{
      error_code: 'INVALID_VALUE',
      element_name: 'template_id',
      developer_message: `template_id value [${invalidTemplateId}] is invalid`,
      user_message: `template_id value [${invalidTemplateId}] is invalid`
    }];

    // WHEN
    const assignByPrincipalResp = await coverPageApi.assignTemplateToUser({
      inputTemplateId: invalidTemplateId,
      inputPrincipleId: PRINCIPAL_ID,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByPrincipalResp) });
    this.test.response = assignByPrincipalResp;
    expect(assignByPrincipalResp.status).to.equal(400);
    expect(assignByPrincipalResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByPrincipalResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(assignByPrincipalResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C58359 > Validate Successful response with given Correlation id ', async function () {
    this.test.testRailIds = ['58359'];
    const PRINCIPAL_ID = config.get('coverpage.principle_template_owner_id');
    // GIVEN
    const correlationId = faker.random.uuid();

    // WHEN
    const assignByPrincipalResp = await coverPageApi.assignTemplateToUser({
      inputTemplateId: templateId,
      inputPrincipleId: PRINCIPAL_ID,
      headers: { 'x-correlation-id': correlationId }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByPrincipalResp) });
    this.test.response = assignByPrincipalResp;
    expect(assignByPrincipalResp.status).to.equal(200);
    expect(assignByPrincipalResp.headers['x-correlation-id']).to.be.a.uuid();
    expect(assignByPrincipalResp.headers['x-correlation-id']).to.equal(correlationId);
  });

  it('C58361 > Validate Successful response with transaction id provided', async function () {
    this.test.testRailIds = ['58361'];
    const PRINCIPAL_ID = config.get('coverpage.principle_template_owner_id');
    // GIVEN
    const transactionId = faker.random.uuid();

    // WHEN
    const assignByPrincipalResp = await coverPageApi.assignTemplateToUser({
      inputTemplateId: templateId,
      inputPrincipleId: PRINCIPAL_ID,
      headers: { 'transaction-id': transactionId }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByPrincipalResp) });
    this.test.response = assignByPrincipalResp;
    expect(assignByPrincipalResp.status).to.equal(200);
    expect(assignByPrincipalResp.headers['transaction-id']).to.be.a.uuid();
    expect(assignByPrincipalResp.headers['transaction-id']).to.equal(transactionId);
  });

  it('C58360 > Validate Error response when invalid principal id is provided', async function () {
    this.test.testRailIds = ['58360'];

    // GIVEN
    const invalidPrincipal = '12345';
    const expectedError = [{
      error_code: 'INVALID_VALUE',
      element_name: 'principal_id',
      developer_message: `principal_id value [${invalidPrincipal}] is invalid`,
      user_message: `principal_id value [${invalidPrincipal}] is invalid`
    }];

    // WHEN
    const assignByPrincipalResp = await coverPageApi.assignTemplateToUser({
      inputTemplateId: templateId,
      inputPrincipleId: invalidPrincipal,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByPrincipalResp) });
    this.test.response = assignByPrincipalResp;
    expect(assignByPrincipalResp.status).to.equal(400);
    expect(assignByPrincipalResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByPrincipalResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(assignByPrincipalResp.response.body.errors).to.deep.equal(expectedError);
    });

  it('C58473 > Validate Error response when non-existing principal id is provided', async function () {
    this.test.testRailIds = ['58473'];

    // GIVEN
    const nonExistingPrincipalId = faker.random.uuid();
    const expectedError = [{
      error_code: 'FORBIDDEN',
      element_name: 'PRINCIPAL',
      developer_message: `Authenticated user does not have access to PRINCIPAL with id [${nonExistingPrincipalId}] `,
      user_message: `Forbidden Subject.`
    }];

    // WHEN
    const assignByPrincipalResp = await coverPageApi.assignTemplateToUser({
      inputTemplateId: templateId,
      inputPrincipleId: nonExistingPrincipalId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByPrincipalResp) });
    this.test.response = assignByPrincipalResp;
    expect(assignByPrincipalResp.status).to.equal(403);
    expect(assignByPrincipalResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByPrincipalResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(assignByPrincipalResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C60970 > Validate Error response when token is not provided', async function () {
    this.test.testRailIds = ['60970'];
    const PRINCIPAL_ID = config.get('coverpage.principle_template_owner_id');
    // GIVEN
    const expectedError = [{
      error_code: 'UNAUTHORIZED',
      developer_message: 'null',
      user_message: `Authentication token is missing or invalid.`
    }];

    // WHEN
    const assignByPrincipalResp = await coverPageApi.assignTemplateToUser({
      inputTemplateId: templateId,
      inputPrincipleId: PRINCIPAL_ID,
      authorized: false,
      headers: {},
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByPrincipalResp) });
    this.test.response = assignByPrincipalResp;
    expect(assignByPrincipalResp.status).to.equal(401);
    expect(assignByPrincipalResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByPrincipalResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(assignByPrincipalResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C60970 > Validate Error response when passing invalid token', async function () {
    this.test.testRailIds = ['60970'];
    const PRINCIPAL_ID = config.get('coverpage.principle_template_owner_id');
    // GIVEN
    const expectedError = [{
      error_code: 'UNAUTHORIZED',
      developer_message: 'null',
      user_message: `Authentication token is missing or invalid.`
    }];

    // WHEN
    const assignByPrincipalResp = await coverPageApi.assignTemplateToUser({
      inputTemplateId: templateId,
      inputPrincipleId: PRINCIPAL_ID,
      authorized: false,
      headers: { Authorization: `Bearer invalidToken` },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignByPrincipalResp) });
    this.test.response = assignByPrincipalResp;
    expect(assignByPrincipalResp.status).to.equal(401);
    expect(assignByPrincipalResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(assignByPrincipalResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(assignByPrincipalResp.response.body.errors).to.deep.equal(expectedError);
  });
});

describe('PUT /coverpages/template/{templateId}/assignbyprincipal/{principalId} @cvpage_enh', async () => {
  let templateId;
  const endpoint = 'PUT /coverpages/template/{templateId}/assignbyprincipal/{principalId}';
  
  it('C67039 >  Validate Successful Response when Template id which associated with account admin , Requestor is a tenant admin and target is principal', async function () {
    this.test.testRailIds = ['67039'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.account_template_owner_id');
    const principalId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId)) });
    templateId = resp.body.template_id;
    // WHEN
    const assignbyprincipalResp = await coverPageApi.assignTemplateToUser({ inputTemplateId: templateId, inputPrincipleId: principalId });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: templateId, headers: {}, allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyprincipalResp) });
    this.test.response = assignbyprincipalResp;
    expect(assignbyprincipalResp.status).to.equal(200);
    expect(assignbyprincipalResp.body.template_type).to.equal('PRINCIPAL');
    expect(assignbyprincipalResp.body.owner_id).to.equal(principalId);
   });
   
   it('C67040 > Validate Successful Response when Template id which associated with user , Requestor is a tenant admin and target is principal', async function () {
    this.test.testRailIds = ['67040'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.principle_template_owner_id');
    const principalId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)) });
    templateId = resp.body.template_id;
    // WHEN
    const assignbyprincipalResp = await coverPageApi.assignTemplateToUser({ inputTemplateId: templateId, inputPrincipleId: principalId });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: templateId, headers: {}, allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyprincipalResp) });
    this.test.response = assignbyprincipalResp;
    expect(assignbyprincipalResp.status).to.equal(200);
    expect(assignbyprincipalResp.body.template_type).to.equal('PRINCIPAL');
    expect(assignbyprincipalResp.body.owner_id).to.equal(principalId);
   });

   it('C67041 > Validate Successful Response when Template id which associated with account admin , Requestor is a account admin and target is principal of same account', async function () {
    this.test.testRailIds = ['67041'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.principle_template_owner_id');
    const principalId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)) });
    templateId = resp.body.template_id;
    // WHEN
    const assignbyprincipalResp = await coverPageApi.assignTemplateToUserV2({ inputTemplateId: templateId, inputPrincipleId: principalId,tokenType:'accountadmin1' });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: templateId, headers: {}, allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyprincipalResp) });
    this.test.response = assignbyprincipalResp;
    expect(assignbyprincipalResp.status).to.equal(200);
    expect(assignbyprincipalResp.body.template_type).to.equal('PRINCIPAL');
    expect(assignbyprincipalResp.body.owner_id).to.equal(principalId);
   });

   it('C67044 > Validate Error Response when Template id which associated with account admin , Requestor is a account admin and target is principal of different account', async function () {
    this.test.testRailIds = ['67044'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.principle_template_owner_id');
    const principalId = config.get('coverpage.principal_2_principal_id');
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)) });
    templateId = resp.body.template_id;
    // WHEN
    const assignbyprincipalResp = await coverPageApi.assignTemplateToUserV2({ inputTemplateId: templateId, inputPrincipleId: principalId,tokenType:'accountadmin1',allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: templateId, headers: {}, allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyprincipalResp) });
    this.test.response = assignbyprincipalResp;
    expect(assignbyprincipalResp.status).to.equal(403);
    expect(assignbyprincipalResp.response.text, "user_message is wrong").to.contain('Forbidden Subject');
    expect(assignbyprincipalResp.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to PRINCIPAL');
   });

   it('C54669 > Validate Success Response when template assigned to a Principal ID of different account', async function () {
    this.test.testRailIds = ['54669'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.principle_template_owner_id');
    const principalId = config.get('coverpage.principal_2_principal_id');
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)) });
    templateId = resp.body.template_id;
    // WHEN
    const assignbyprincipalResp = await coverPageApi.assignTemplateToUser({ inputTemplateId: templateId, inputPrincipleId: principalId});
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: templateId, headers: {}, allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyprincipalResp) });
    this.test.response = assignbyprincipalResp;
    expect(assignbyprincipalResp.status).to.equal(200);
    expect(assignbyprincipalResp.body.template_type).to.equal('PRINCIPAL');
    expect(assignbyprincipalResp.body.owner_id).to.equal(principalId);
   });

   it('C67041 > Validate Error Response when Template id which associated with account admin , Requestor is a User and target is principal of same account', async function () {
    this.test.testRailIds = ['67041'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.principle_template_owner_id');
    const principalId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)) });
    templateId = resp.body.template_id;
    // WHEN
    const assignbyprincipalResp = await coverPageApi.assignTemplateToUserV2({ inputTemplateId: templateId, inputPrincipleId: principalId,tokenType:'principal1',allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: templateId, headers: {}, allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(assignbyprincipalResp) });
    this.test.response = assignbyprincipalResp;
    expect(assignbyprincipalResp.status).to.equal(403);
    expect(assignbyprincipalResp.response.text, "user_message is wrong").to.contain('Forbidden Cover Page');
    expect(assignbyprincipalResp.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to cover page');
   });
});
