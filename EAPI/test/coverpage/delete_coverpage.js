// utils:
const path = require('path');
const { obfuscateSensitiveData, waitUntil } = require('../../helpers/utils');
const { expect, addContext, config, faker } = require('../../helpers/common_libs');
const { generateCoverpagePayload } = require("../../helpers/data/coverpagePayloadGenerator");

// APIs:
const CoverPageApi = require('../../helpers/services/coverPageApi');
const errorSchema = require('../../schemas/errors');

const coverPageApi = new CoverPageApi();

describe('DELETE /coverpages/template/{templateId} @coverpage', async () => {
  const endpoint = 'DELETE /coverpages/template/{templateId}';
  let templateOwnerID;

  before( async() => {
    templateOwnerID = config.get('coverpage.principle_template_owner_id');
  })

  context('need valid template id', async () => {
    let createdTemplateId;

    beforeEach('create coverpage', async () => {
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
      });
      createdTemplateId = response.body.template_id;
    });

    it('C54651 >  Validate Successful response having valid admin account ID and template ID @sanity', async function () {
      this.test.testRailIds = ['54651'];


      // WHEN
      const deleteResponse = await coverPageApi.deleteCoverPageTemplate({
        inputTemplateId: createdTemplateId
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
      this.test.response = deleteResponse;
      expect(deleteResponse.status).to.equal(204);
      expect(deleteResponse.headers).to.contain.keys('x-correlation-id');
      expect(deleteResponse.headers['x-correlation-id']).to.be.a.uuid();

      const getResponse = await coverPageApi.getCoverPageTemplate({
        templateId: createdTemplateId,
        allowErrors: true
      })
      expect(getResponse.status).to.equal(404);
    });

    it('C58351 > Validate Successful response with given Correlation id', async function () {
      this.test.testRailIds = ['58351'];

      // GIVEN
      const correlationId = faker.random.uuid()

      // WHEN
      const deleteResponse = await coverPageApi.deleteCoverPageTemplate({
        inputTemplateId: createdTemplateId,
        headers: { 'x-correlation-id': correlationId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
      this.test.response = deleteResponse;
      expect(deleteResponse.status).to.equal(204);
      expect(deleteResponse.headers).to.contain.keys('x-correlation-id');
      expect(deleteResponse.headers['x-correlation-id']).to.be.a.uuid();
      expect(deleteResponse.headers['x-correlation-id']).to.equal(correlationId);
    });

    it('C58353 > Validate Successful response with transaction id provided', async function () {
      this.test.testRailIds = ['58353'];

      // GIVEN
      const transactionId = faker.random.uuid()

      // WHEN
      const deleteResponse = await coverPageApi.deleteCoverPageTemplate({
        inputTemplateId: createdTemplateId,
        headers: { 'transaction-id': transactionId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
      this.test.response = deleteResponse;
      expect(deleteResponse.status).to.equal(204);
      expect(deleteResponse.header['transaction-id']).to.be.a.uuid();
      expect(deleteResponse.header['transaction-id']).to.equal(transactionId);
    });
  })

  it('C54653 > Validate Error response passing non-existing template ID', async function () {
    this.test.testRailIds = ['54653'];

    // GIVEN 
   const nonExistingTemplateId = faker.random.uuid();

    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplate({
      inputTemplateId: nonExistingTemplateId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(404);
    expect(deleteResponse.response.header['x-correlation-id']).to.be.a.uuid();
    expect(deleteResponse.response.text).to.contain('');
  });

  it('C54653 > Validate Error response passing invalid template ID', async function () {
    this.test.testRailIds = ['54653'];

    // GIVEN
    const nonExistingTemplateId = '12345';
    const expectedError = [{
      error_code: 'INVALID_VALUE',
      element_name: 'template_id',
      developer_message: `template_id value [${nonExistingTemplateId}] is invalid`,
      user_message: `template_id value [${nonExistingTemplateId}] is invalid`
    }];

    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplate({
      inputTemplateId: nonExistingTemplateId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(400);
    expect(deleteResponse.response.header['x-correlation-id']).to.be.a.uuid();
    expect(deleteResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(deleteResponse.response.body.errors).to.deep.equal(expectedError);
  });

  it('C58350 > Validate error response not passing token', async function () {
    this.test.testRailIds = ['58350'];

    // GIVEN
    const templateId = faker.random.uuid();
    const expectedError = [{
      error_code: 'UNAUTHORIZED',
      developer_message: 'null',
      user_message: `Authentication token is missing or invalid.`
    }];

    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplate({
      inputTemplateId: templateId,
      headers: {},
      authorized: false,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(401);
    expect(deleteResponse.response.headers['x-correlation-id']).to.be.a.uuid();
    expect(deleteResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(deleteResponse.response.body.errors).to.deep.equal(expectedError);
  });

  it('C58352 > Validate error response passing invalid token', async function () {
    this.test.testRailIds = ['58352'];

    // GIVEN
    const templateId = faker.random.uuid();
    const expectedError = [{
      error_code: 'UNAUTHORIZED',
      developer_message: 'null',
      user_message: `Authentication token is missing or invalid.`
    }];

    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplate({
      inputTemplateId: templateId,
      headers: { Authorization: `Bearer invalidToken` },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(401);
    expect(deleteResponse.response.headers['x-correlation-id']).to.be.a.uuid();
    expect(deleteResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(deleteResponse.response.body.errors).to.deep.equal(expectedError);
  });
});


describe('DELETE /coverpages/template/{templateId} @cvpage_enh', async () => {
  let createdTemplateId;
  const endpoint = 'DELETE /coverpages/template/{templateId}';

  it('C66975 >  Validate Successful response having valid template ID which is associated with account and logged in as TENANT admin', async function () {
    this.test.testRailIds = ['66975'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.account_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: createdTemplateId, headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(204);
    expect(deleteResponse.headers).to.contain.keys('x-correlation-id');
    expect(deleteResponse.headers['x-correlation-id']).to.be.a.uuid();
  });

  it('C66976 >  Validate Successful response having valid template ID which is associated with user and logged in as TENANT admin', async function () {
    this.test.testRailIds = ['66976'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: createdTemplateId, headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(204);
    expect(deleteResponse.headers).to.contain.keys('x-correlation-id');
    expect(deleteResponse.headers['x-correlation-id']).to.be.a.uuid();
  });

  it('C67060 >  Validate Successful response having valid orphaned template ID which is associated with user and logged in as TENANT admin', async function () {
    this.test.testRailIds = ['67060'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    const templateOwnerId2 = config.get('coverpage.account_template_owner_id');
    const response = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId2))
    });
    const templateId = response.body.template_id;

    // Assigning account level template to principal to create the orphane template

    await coverPageApi.assignTemplateToUser({ inputTemplateId: templateId, inputPrincipleId: templateOwnerId });

    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: createdTemplateId, headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(204);
    expect(deleteResponse.headers).to.contain.keys('x-correlation-id');
    expect(deleteResponse.headers['x-correlation-id']).to.be.a.uuid();
  });

  it('C67059 > Validate Successful response having valid orphaned template id which associated with user and requestor is same user', async function () {
    this.test.testRailIds = ['67059'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplateV2({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      tokenType:'principal1'
    });
    createdTemplateId = resp.body.template_id;
    const templateOwnerId2 = config.get('coverpage.account_template_owner_id');
    const response = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId2))
    });
    const templateId = response.body.template_id;

    // Assigning account level template to principal to create the orphane template

    await coverPageApi.assignTemplateToUser({ inputTemplateId: templateId, inputPrincipleId: templateOwnerId });

    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplateV2({ inputTemplateId: createdTemplateId, headers: {},tokenType:'principal1',allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(204);
    expect(deleteResponse.headers).to.contain.keys('x-correlation-id');
    expect(deleteResponse.headers['x-correlation-id']).to.be.a.uuid();
  });

  it('C67774 > Validate Successful response having valid orphaned template id which associated with user and requestor is tenant admin', async function () {
    this.test.testRailIds = ['67774'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    const templateOwnerId2 = config.get('coverpage.account_template_owner_id');
    const response = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId2))
    });
    const templateId = response.body.template_id;

    // Assigning account level template to principal to create the orphane template

    await coverPageApi.assignTemplateToUser({ inputTemplateId: templateId, inputPrincipleId: templateOwnerId });

    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: createdTemplateId, headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(204);
    expect(deleteResponse.headers).to.contain.keys('x-correlation-id');
    expect(deleteResponse.headers['x-correlation-id']).to.be.a.uuid();
  });

  it('C67063 > Validate Error response having valid orphaned template id which associated with user and requestor is different user', async function () {
    this.test.testRailIds = ['67063'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    const templateOwnerId2 = config.get('coverpage.account_template_owner_id');
    const response = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId2))
    });
    const templateId = response.body.template_id;

    // Assigning account level template to principal to create the orphane template

    await coverPageApi.assignTemplateToUser({ inputTemplateId: templateId, inputPrincipleId: templateOwnerId });

    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplateV2({ inputTemplateId: createdTemplateId,tokenType:'accountadmin2', headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(403);
    expect(deleteResponse.response.text, "error code is wrong").to.contain('FORBIDDEN');
    expect(deleteResponse.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to cover page');
  });

  it('C67061 > Validate Successful response having valid orphaned template id which associated with account and requestor is account admin', async function () {
    this.test.testRailIds = ['67061'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    const templateOwnerId2 = config.get('coverpage.account_template_owner_id');
    const response = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId2))
    });
    const templateId = response.body.template_id;

    // Assigning principal level template to account to create the orphane template

    await coverPageApi.assignTemplateToAccount({ inputTemplateId: createdTemplateId, inputAccountId: templateOwnerId2 });

    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplateV2({ inputTemplateId: templateId,tokenType:'accountadmin1', headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(204);
    expect(deleteResponse.headers).to.contain.keys('x-correlation-id');
    expect(deleteResponse.headers['x-correlation-id']).to.be.a.uuid();
  });

  it('C54652 > Validate Error response while deleting different account template id and requestor is user', async function () {
    this.test.testRailIds = ['54652'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.principle_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplateV2({ inputTemplateId: createdTemplateId,tokenType:'principal1', headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(403);
    expect(deleteResponse.response.text, "error code is wrong").to.contain('FORBIDDEN');
    expect(deleteResponse.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to cover page');
  });

  it('C66971 > Validate Error response having valid template id which associated with tenant and requestor is account admin', async function () {
    this.test.testRailIds = ['66971'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.tenent_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'TENANT', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplateV2({ inputTemplateId: createdTemplateId,tokenType:'account1', headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(403);
    expect(deleteResponse.response.text, "error code is wrong").to.contain('FORBIDDEN');
    expect(deleteResponse.response.text, "developer_message is wrong").to.contain('owner type TENANT can not be assigned or deleted');
  });

  it('C66974 > Validate error response having valid template id which associated with tenant and requestor is user', async function () {
    this.test.testRailIds = ['66974'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.tenent_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'TENANT', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplateV2({ inputTemplateId: createdTemplateId,tokenType:'principal1', headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(403);
    expect(deleteResponse.response.text, "error code is wrong").to.contain('FORBIDDEN');
    expect(deleteResponse.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to cover page');
  });

  it('C66973 >  Validate Error response having valid template id which associated with account and requestor is user', async function () {
    this.test.testRailIds = ['66973'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.account_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplateV2({ inputTemplateId: createdTemplateId,tokenType:'principal1', headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(403);
    expect(deleteResponse.response.text, "error code is wrong").to.contain('FORBIDDEN');
    expect(deleteResponse.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to cover page');
  });

  it('C66968 >  Validate Successful response having valid template id which associated with account and requestor is account admin', async function () {
    this.test.testRailIds = ['66968'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.account_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplateV2({ inputTemplateId: createdTemplateId,tokenType:'accountadmin1', headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(204);
    expect(deleteResponse.headers).to.contain.keys('x-correlation-id');
    expect(deleteResponse.headers['x-correlation-id']).to.be.a.uuid();
  });

  it('C66970 >  Validate Successful response having valid template id which associated with principal and requestor is account admin', async function () {
    this.test.testRailIds = ['66970'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.principle_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplateV2({ inputTemplateId: createdTemplateId,tokenType:'account1', headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(204);
    expect(deleteResponse.headers).to.contain.keys('x-correlation-id');
    expect(deleteResponse.headers['x-correlation-id']).to.be.a.uuid();
  });
  
  it('C66972 >  Validate Successful response having valid template id which associated with user and requestor is user', async function () {
    this.test.testRailIds = ['66972'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const deleteResponse = await coverPageApi.deleteCoverPageTemplateV2({ inputTemplateId: createdTemplateId,tokenType:'principal1', headers: {},allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(deleteResponse) });
    this.test.response = deleteResponse;
    expect(deleteResponse.status).to.equal(204);
    expect(deleteResponse.headers).to.contain.keys('x-correlation-id');
    expect(deleteResponse.headers['x-correlation-id']).to.be.a.uuid();
  });
});

