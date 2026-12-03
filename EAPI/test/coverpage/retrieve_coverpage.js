// utils:
const path = require('path');
const { obfuscateSensitiveData } = require('../../helpers/utils');
const { expect, addContext, config, faker } = require('../../helpers/common_libs');
const { generateCoverpagePayload } = require("../../helpers/data/coverpagePayloadGenerator");
const successSchema = require('../../schemas/retriveCoverpage');
const errorSchema = require('../../schemas/errors');

// APIs:
const CoverPageApi = require('../../helpers/services/coverPageApi');

const coverPageApi = new CoverPageApi();



describe('GET /coverpages/template/{templateId} @coverpage', async () => {
  const endpoint = 'GET /coverpages/template/{templateId}';
  let templateOwnerID;

  before('', async () => {
    templateOwnerID = config.get('coverpage.principle_template_owner_id');
  });

  context('need valid template id', async () => {
    let createdTemplateId;

    before('create coverpage', async () => {
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
      });
      createdTemplateId = response.body.template_id;
    });

    after('remove created coverpage', async () => {
      await coverPageApi.deleteCoverPageTemplate({
        inputTemplateId: createdTemplateId
      });
    });

    it('C58343 > Validate Successful response with given Correlation id', async function() {
      this.test.testRailIds = ['58343'];

      // GIVEN
      const correlationId = faker.random.uuid();

      // WHEN
      const getCoverpageResponse = await coverPageApi.getCoverPageTemplate({
        templateId: createdTemplateId,
        headers: { 'x-correlation-id': correlationId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResponse) });
      this.test.response = getCoverpageResponse;
      expect(getCoverpageResponse.status).to.equal(200);
      expect(getCoverpageResponse.header['x-correlation-id']).to.be.a.uuid();
      expect(getCoverpageResponse.headers).to.contain.keys('x-correlation-id');
      expect(getCoverpageResponse.headers['x-correlation-id']).to.equal(correlationId);
    });

    it('C58345 > Validate Successful response with transaction id provided', async function() {
      this.test.testRailIds = ['58345'];

      // GIVEN
      const transactionId = faker.random.uuid()

      // WHEN
      const getCoverPageTemplate = await coverPageApi.getCoverPageTemplate({
        templateId: createdTemplateId,
        headers: { 'transaction-id': transactionId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverPageTemplate) });
      this.test.response = getCoverPageTemplate;
      expect(getCoverPageTemplate.status).to.equal(200);
      expect(getCoverPageTemplate.headers['transaction-id']).to.be.a.uuid();
      expect(getCoverPageTemplate.headers['transaction-id']).to.equal(transactionId);
    });

    it('C58342 > Validate error response if not passing token', async function () {
      this.test.testRailIds = ['58342'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: `Authentication token is missing or invalid.`
      }];

      // WHEN
      const getCoverpageResponse = await coverPageApi.getCoverPageTemplate({
        templateId: createdTemplateId,
        authorized: false,
        headers: {},
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResponse) });
      this.test.response = getCoverpageResponse;
      expect(getCoverpageResponse.status).to.equal(401);
      expect(getCoverpageResponse.response.header['x-correlation-id']).to.be.a.uuid();
      expect(getCoverpageResponse.response.headers).to.contain.keys('x-correlation-id');
      expect(getCoverpageResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(getCoverpageResponse.response.body.errors).to.deep.equal(expectedError);
    });

    it('C58344 > Validate error response passing invalid token', async function () {
      this.test.testRailIds = ['58344'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: `Authentication token is missing or invalid.`
      }];

      // WHEN
      const getCoverpageResponse = await coverPageApi.getCoverPageTemplate({
        templateId: createdTemplateId,
        authorized: false,
        headers: {Authorization: `Bearer invalidToken`},
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResponse) });
      this.test.response = getCoverpageResponse;
      expect(getCoverpageResponse.status).to.equal(401);
      expect(getCoverpageResponse.response.header['x-correlation-id']).to.be.a.uuid();
      expect(getCoverpageResponse.response.headers).to.contain.keys('x-correlation-id');
      expect(getCoverpageResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(getCoverpageResponse.response.body.errors).to.deep.equal(expectedError);
    });
  })

  context('retrieve coverpage', async () => {
    let templateId

    after('remove created coverpage', async () => {
      await coverPageApi.deleteCoverPageTemplate({
        inputTemplateId: templateId
      });
    });

    it('C54608 > Validate Successful retrieval of Cover Page for Valid template Id @sanity', async function() {
      this.test.testRailIds = ['54608'];

      // GIVEN
      const payload = generateCoverpagePayload({
        templateOwnerId: templateOwnerID
      })

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(payload),
      });
      templateId = response.body.template_id;

      // WHEN
      const getCoverPageTemplate = await coverPageApi.getCoverPageTemplate({
        templateId
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverPageTemplate) });
      this.test.response = getCoverPageTemplate;
      expect(getCoverPageTemplate.status).to.equal(200);
      expect(getCoverPageTemplate.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(getCoverPageTemplate.body.template_id).to.equal(templateId);
      expect(getCoverPageTemplate.body.template_name).to.equal(payload.template_name);
      expect(getCoverPageTemplate.body.created_by).to.contain(templateOwnerID);
      expect(getCoverPageTemplate.body.last_modified_by).to.contain(templateOwnerID);
      expect(getCoverPageTemplate.body.original_file_type).to.equal('rtf');
      expect(getCoverPageTemplate.body.primary_principal_id).to.equal(payload.template_owner_id);
      expect(getCoverPageTemplate.body.primary_tenant_id).to.equal(config.get('coverpage.tenent_template_owner_id'));
      expect(response.body.macros[0]).to.equal('subject');
      expect(response.body.macros[1]).to.equal('fax_number');
      expect(response.body.macros[2]).to.equal('from_name');
      expect(response.body.macros[3]).to.equal('message');
    });
  })

  // TODO: create a bug?
  it('C54612 > Validate Error response passing non-existing template id', async function () {
    this.test.testRailIds = ['54612'];

    // GIVEN 
    const nonExistingTemplateId = faker.random.uuid();

    // WHEN
    const getCoverpageResponse = await coverPageApi.getCoverPageTemplate({
      templateId: nonExistingTemplateId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResponse) });
    this.test.response = getCoverpageResponse;
    expect(getCoverpageResponse.status).to.equal(404);
    expect(getCoverpageResponse.response.header['x-correlation-id']).to.be.a.uuid();
    expect(getCoverpageResponse.response.text).to.contain('');
  });

  it('C60073 > Validate Error response while passing template id as blank', async function () {
    this.test.testRailIds = ['60073'];

    // GIVEN 
    const expectedError = [{
      error_code: 'INVALID_VALUE',
      element_name: 'template_id',
      developer_message: `template_id value [''] is invalid`,
      user_message: `template_id value [''] is invalid`
    }];

    // WHEN
    const getCoverpageResponse = await coverPageApi.getCoverPageTemplate({
      templateId: `''`,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResponse) });
    this.test.response = getCoverpageResponse;
    expect(getCoverpageResponse.status).to.equal(400);
    expect(getCoverpageResponse.response.header['x-correlation-id']).to.be.a.uuid();
    expect(getCoverpageResponse.response.headers).to.contain.keys('x-correlation-id');
    expect(getCoverpageResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(getCoverpageResponse.response.body.errors).to.deep.equal(expectedError);
  });

  it('C60075 > Validate Error response while passing invalid template id', async function () {
    this.test.testRailIds = ['60075'];

    // GIVEN 
    const invalidTemplateId = '1213131';
    const expectedError = [{
      error_code: 'INVALID_VALUE',
      element_name: 'template_id',
      developer_message: `template_id value [${invalidTemplateId}] is invalid`,
      user_message: `template_id value [${invalidTemplateId}] is invalid`
    }];

    // WHEN
    const getCoverpageResponse = await coverPageApi.getCoverPageTemplate({
      templateId: invalidTemplateId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverpageResponse) });
    this.test.response = getCoverpageResponse;
    expect(getCoverpageResponse.status).to.equal(400);
    expect(getCoverpageResponse.response.header['x-correlation-id']).to.be.a.uuid();
    expect(getCoverpageResponse.response.headers).to.contain.keys('x-correlation-id');
    expect(getCoverpageResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(getCoverpageResponse.response.body.errors).to.deep.equal(expectedError);
  });
});

describe('GET /coverpages/template/{templateId} @cvpage_enh', async () => {
  let createdTemplateId;
  const endpoint = 'GET /coverpages/template/{templateId}';

  it('C66962 >  Validate Successful retrieval of Cover Pages as Response while logged as account admin', async function () {
    this.test.testRailIds = ['66962'];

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
    const getCoverPageTemplate = await coverPageApi.getCoverPageTemplateV2({ templateId: createdTemplateId, headers: {}, tokenType: 'accountadmin1', allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverPageTemplate) });
    this.test.response = getCoverPageTemplate;
    expect(getCoverPageTemplate.status).to.equal(200);
    expect(getCoverPageTemplate.body.template_name).to.equal('Coverpage');
    expect(getCoverPageTemplate.body.template_type).to.equal('PRINCIPAL');
    expect(getCoverPageTemplate.body.original_file_type).to.equal('rtf');

  });


  it('C67435 >  Validate Successful retrieval of Cover Pages which associated with Account while logged as Account admin', async function () {
    this.test.testRailIds = ['67435'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.account_admin_1_account_id');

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
    const getCoverPageTemplate = await coverPageApi.getCoverPageTemplateV2({ templateId: createdTemplateId, headers: {}, tokenType: 'accountadmin1', allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverPageTemplate) });
    this.test.response = getCoverPageTemplate;
    expect(getCoverPageTemplate.status).to.equal(200);
    expect(getCoverPageTemplate.body.template_name).to.equal('Coverpage');
    expect(getCoverPageTemplate.body.template_type).to.equal('ACCOUNT');
    expect(getCoverPageTemplate.body.original_file_type).to.equal('rtf');

  });

  it('C67436 >  Validate Successful retrieval of Cover Pages which associated with principal while logged as Account admin', async function () {
    this.test.testRailIds = ['67436'];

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
    const getCoverPageTemplate = await coverPageApi.getCoverPageTemplateV2({ templateId: createdTemplateId, headers: {}, tokenType: 'accountadmin1', allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverPageTemplate) });
    this.test.response = getCoverPageTemplate;
    expect(getCoverPageTemplate.status).to.equal(200);
    expect(getCoverPageTemplate.body.template_name).to.equal('Coverpage');
    expect(getCoverPageTemplate.body.template_type).to.equal('PRINCIPAL');
    expect(getCoverPageTemplate.body.original_file_type).to.equal('rtf');

  });


  it('C67438 >  Validate Error response while getting Cover Pages which associated with different account while logged as Account admin', async function () {
    this.test.testRailIds = ['67438'];

    // GIVEN 
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.account_admin_2_account_id');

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
    const getCoverPageTemplate = await coverPageApi.getCoverPageTemplateV2({ templateId: createdTemplateId, headers: {}, tokenType: 'accountadmin1', allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverPageTemplate) });
    this.test.response = getCoverPageTemplate;
    expect(getCoverPageTemplate.status).to.equal(403);
    expect(getCoverPageTemplate.response.text, "user_message is wrong").to.contain('Forbidden Cover Page');
    expect(getCoverPageTemplate.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to cover page');


  });

  it('C66963 > Validate Successful retrieval of Cover Pages as Response while logged as user', async function () {
    this.test.testRailIds = ['66963'];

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
    const getCoverPageTemplate = await coverPageApi.getCoverPageTemplateV2({ templateId: createdTemplateId, headers: {}, tokenType: 'principal1', allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverPageTemplate) });
    this.test.response = getCoverPageTemplate;
    expect(getCoverPageTemplate.status).to.equal(200);
    expect(getCoverPageTemplate.body.template_name).to.equal('Coverpage');
    expect(getCoverPageTemplate.body.template_type).to.equal('PRINCIPAL');
    expect(getCoverPageTemplate.body.original_file_type).to.equal('rtf');

  });

  it('C67054 > Validate Successful retrieval of Cover Pages which associated with tenant while logged as user	', async function () {
    this.test.testRailIds = ['67054'];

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
    const getCoverPageTemplate = await coverPageApi.getCoverPageTemplateV2({ templateId: createdTemplateId, headers: {}, tokenType: 'principal1', allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverPageTemplate) });
    this.test.response = getCoverPageTemplate;
    expect(getCoverPageTemplate.status).to.equal(200);
    expect(getCoverPageTemplate.body.template_name).to.equal('Coverpage');
    expect(getCoverPageTemplate.body.template_type).to.equal('TENANT');
    expect(getCoverPageTemplate.body.original_file_type).to.equal('rtf');

  });

  it('C67434 > Validate Successful retrieval of Cover Pages which associated with Account as while logged as user', async function () {
    this.test.testRailIds = ['67434'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.account_admin_1_account_id');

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
    const getCoverPageTemplate = await coverPageApi.getCoverPageTemplateV2({ templateId: createdTemplateId, headers: {}, tokenType: 'principal1', allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverPageTemplate) });
    this.test.response = getCoverPageTemplate;
    expect(getCoverPageTemplate.status).to.equal(200);
    expect(getCoverPageTemplate.body.template_name).to.equal('Coverpage');
    expect(getCoverPageTemplate.body.template_type).to.equal('ACCOUNT');
    expect(getCoverPageTemplate.body.original_file_type).to.equal('rtf');

  });

  it('C67437 > Validate Error response while getting Cover Pages which associated with different user while logged as user', async function () {
    this.test.testRailIds = ['67437'];

    // GIVEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');
    const templateOwnerId = config.get('coverpage.principal_2_principal_id');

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
    const getCoverPageTemplate = await coverPageApi.getCoverPageTemplateV2({ templateId: createdTemplateId, headers: {}, tokenType: 'principal1', allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(getCoverPageTemplate) });
    this.test.response = getCoverPageTemplate;
    expect(getCoverPageTemplate.status).to.equal(403);
    expect(getCoverPageTemplate.response.text, "user_message is wrong").to.contain('Forbidden Cover Page');
    expect(getCoverPageTemplate.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to cover page');

  });

});