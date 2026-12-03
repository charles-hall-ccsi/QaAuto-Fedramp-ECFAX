// utils:
const path = require('path');
const { obfuscateSensitiveData } = require('../../helpers/utils');
const { expect, addContext, config, faker, format } = require('../../helpers/common_libs');
const { generateCoverpagePayload, updateCoverPagePayload } = require("../../helpers/data/coverpagePayloadGenerator");
const successSchema = require('../../schemas/createCoverpage');
const errorSchema = require('../../schemas/errors');
const { request } = require('../../helpers/http');

const URL = config.get('apis.enterprise_api.baseUrl');

// APIs:
const CoverPageApi = require('../../helpers/services/coverPageApi');

const coverPageApi = new CoverPageApi();

describe('PUT /coverpages/template/{templateId} @coverpage', async () => {
  let createdTemplateId;
  const endpoint = 'PUT /coverpages/template/{templateId}';
  let templateOwnerID;

  context('need valid template id', async () => {
    before('create coverpage', async () => {
      templateOwnerID = config.get('coverpage.principle_template_owner_id');
      const resp = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload( {
          templateOwnerId: templateOwnerID
        }))
      });
      createdTemplateId = resp.body.template_id;
    });

    after('remove created coverpage', async () => {
      await coverPageApi.deleteCoverPageTemplate({
        inputTemplateId: createdTemplateId
      });
    });

    it('C60269 > Validate Successful Response while updating coverpage with template file type rtf for principal @sanity', async function () {
      this.test.testRailIds = ['60269'];

      // GIVEN
      const templateName = `UpdatedCoverPage${faker.random.words(1)}`

      // WHEN
      const testFilePath = path.resolve('helpers/test_files/TemplateFileUpdateOperation.rtf');
      const updateResponse = await coverPageApi.updateCoverpageTemplate({
        inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload({
          templateName
        })),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ]
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
      this.test.response = updateResponse;
      expect(updateResponse.status).to.equal(200);
      expect(updateResponse.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(updateResponse.body.template_id).to.equal(createdTemplateId);
      expect(updateResponse.body.template_name).to.equal(templateName);
      expect(updateResponse.body.template_type).to.equal('PRINCIPAL');
      expect(updateResponse.body.primary_principal_id).to.equal(templateOwnerID);
      expect(updateResponse.body.macros[0]).to.equal('Subject_Name');
      expect(updateResponse.body.macros[1]).to.equal('Fax_number');
      expect(updateResponse.body.macros[2]).to.equal('Name');
      expect(updateResponse.body.macros[3]).to.equal('Include_coverpage');
    });

    it('C60270 > Validate Successful Response while updating coverpage with template file as doc file', async function () {
      this.test.testRailIds = ['60270'];

      // GIVEN
      const templateName = `UpdatedCoverPage${faker.random.words(1)}`
      const testFilePath = path.resolve('helpers/test_files/TemplateDocFile.doc');

      // WHEN
      const response = await coverPageApi.updateCoverpageTemplate({
        inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload({ templateName })),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ]
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.template_id).to.equal(createdTemplateId);
      expect(response.body.template_name).to.equal(templateName);
      expect(response.body.template_type).to.equal('PRINCIPAL');
      expect(response.body.primary_principal_id).to.equal(templateOwnerID);
      expect(response.body.original_file_type).to.equal('doc');
      expect(response.body.macros[0]).to.equal('Subject_Name');
      expect(response.body.macros[1]).to.equal('Fax_number');
      expect(response.body.macros[2]).to.equal('Name');
      expect(response.body.macros[3]).to.equal('Address');
    });

    it('C60273 > Validate Successful Response while updating coverpage with template file as docx file', async function () {
      this.test.testRailIds = ['60273'];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/TemplateDocxFile.docx');
      const templateName = `UpdatedCoverPage${faker.random.words(1)}`

      // WHEN
      const response = await coverPageApi.updateCoverpageTemplate({
        inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload({ templateName })),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ]
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.template_id).to.equal(createdTemplateId);
      expect(response.body.template_name).to.equal(templateName);
      expect(response.body.template_type).to.equal('PRINCIPAL');
      expect(response.body.primary_principal_id).to.equal(templateOwnerID);
      expect(response.body.original_file_type).to.equal('docx');
      expect(response.body.macros[0]).to.equal('Subject_Name');
      expect(response.body.macros[1]).to.equal('Fax_number');
      expect(response.body.macros[2]).to.equal('Name');
      expect(response.body.macros[3]).to.equal('Address');
    });

    it('C60271 > Validate Error response while passing not allowed file type', async function () {
      this.test.testRailIds = ['60271'];

      // GIVEN
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: `file_type`,
        developer_message: `file_type must be one of [rtf, doc, docx]`,
        user_message: `Not one of the permitted values`
      }];
      const testFilePath = path.resolve('helpers/test_files/sample.pdf');

      // WHEN
      const response = await coverPageApi.updateCoverpageTemplate({
        inputTemplateId: createdTemplateId,
        payload: JSON.stringify(updateCoverPagePayload()),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ],
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(400);
      expect(response.response.headers).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C60275 > Validate Error response while trying to update template file without passing template file in request body ', async function () {
      this.test.testRailIds = ['60275'];

      // GIVEN
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: `file`,
        developer_message: `Required parameter [file] is not present`,
        user_message: `Missing Required Parameter`
      }];


      // WHEN
      const response = await coverPageApi.updateCoverpageTemplate({
        inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload()),
        files: [
          {
            name: 'file',
            path: ''
          }
        ],
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(400);
      expect(response.response.headers).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C60276 > Validate Error response while trying to update template file for blank template id ', async function () {
      this.test.testRailIds = ['60276'];

      // GIVEN
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: 'template_id',
        developer_message: `template_id value [''] is invalid`,
        user_message: `template_id value [''] is invalid`
      }];

      // WHEN
      const updateResponse = await coverPageApi.updateCoverpageTemplate({
        inputTemplateId: `''`,
        payload: JSON.stringify(updateCoverPagePayload()),
        allowErrors: true
      });
      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
      this.test.response = updateResponse;
      expect(updateResponse.status).to.equal(400);
      expect(updateResponse.response.header['x-correlation-id']).to.be.a.uuid();
      expect(updateResponse.response.headers).to.contain.keys('x-correlation-id');
      expect(updateResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(updateResponse.response.body.errors).to.deep.equal(expectedError);
    });

    it('C60272 > Validate Error response while metadata is missing in payload', async function () {
      this.test.testRailIds = ['60272'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNEXPECTED_ERROR',
        developer_message: `Unexpected exception has occured: Required part 'metadata' is not present.`,
        user_message: `Unexpected exception has occured: Required part 'metadata' is not present.`
      }];

      // WHEN
      const updateResponse = await request({
        method: 'PUT',
        url: `${URL}/coverpages/template/${createdTemplateId}`,
        type: 'multipart',
        payload: {},
        files:[
          {
            name: 'file',
            path: path.resolve('helpers/test_files/TemplateFile.rtf')
          }
        ],
        headers: await CoverPageApi.authHeaderA(),
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
      this.test.response = updateResponse;
      expect(updateResponse.status).to.equal(400);
      expect(updateResponse.response.header['x-correlation-id']).to.be.a.uuid();
      expect(updateResponse.response.headers).to.contain.keys('x-correlation-id');
      expect(updateResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(updateResponse.response.body.errors).to.deep.equal(expectedError);
    });

    it('C60972 > Validate Error response while template name is missing in payload', async function () {
      this.test.testRailIds = ['60972'];

      // GIVEN
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: 'template_name',
        developer_message: `Required parameter [template_name] is not present`,
        user_message: `Missing Required Parameter`
      }];

      // WHEN
      const updateResponse = await coverPageApi.updateCoverpageTemplate({
        inputTemplateId: createdTemplateId,
        payload: JSON.stringify( {}),
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
      this.test.response = updateResponse;
      expect(updateResponse.status).to.equal(400);
      expect(updateResponse.response.header['x-correlation-id']).to.be.a.uuid();
      expect(updateResponse.response.headers).to.contain.keys('x-correlation-id');
      expect(updateResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(updateResponse.response.body.errors).to.deep.equal(expectedError);
    });

    it('C60972 > Validate Error response while template name is empty in payload', async function () {
      this.test.testRailIds = ['60972'];

      // GIVEN
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: 'template_name',
        developer_message: `Required parameter [template_name] is not present`,
        user_message: `Missing Required Parameter`
      }];

      // WHEN
      const updateResponse = await coverPageApi.updateCoverpageTemplate({
        inputTemplateId: createdTemplateId,
        payload: JSON.stringify( { template_name: '' }),
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
      this.test.response = updateResponse;
      expect(updateResponse.status).to.equal(400);
      expect(updateResponse.response.header['x-correlation-id']).to.be.a.uuid();
      expect(updateResponse.response.headers).to.contain.keys('x-correlation-id');
      expect(updateResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(updateResponse.response.body.errors).to.deep.equal(expectedError);
    });

    it('C58472 > Validate Error response while not passing token', async function () {
      this.test.testRailIds = ['58472'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: `Authentication token is missing or invalid.`
      }];

      // WHEN
      const updateResponse = await coverPageApi.updateCoverpageTemplate({
        inputTemplateId: createdTemplateId,
        payload: JSON.stringify(updateCoverPagePayload()),
        authorized: false,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
      this.test.response = updateResponse;
      expect(updateResponse.status).to.equal(401);
      expect(updateResponse.response.header['x-correlation-id']).to.be.a.uuid();
      expect(updateResponse.response.headers).to.contain.keys('x-correlation-id');
      expect(updateResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(updateResponse.response.body.errors).to.deep.equal(expectedError);
    });

    it('C58472 > Validate Error response while passing invalid token', async function () {
      this.test.testRailIds = ['58472'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: `Authentication token is missing or invalid.`
      }];

      // WHEN
      const updateResponse = await coverPageApi.updateCoverpageTemplate({
        inputTemplateId: createdTemplateId,
        payload: JSON.stringify(updateCoverPagePayload()),
        authorized: false,
        headers: { Authorization: `Bearer invalidToken` },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
      this.test.response = updateResponse;
      expect(updateResponse.status).to.equal(401);
      expect(updateResponse.response.header['x-correlation-id']).to.be.a.uuid();
      expect(updateResponse.response.headers).to.contain.keys('x-correlation-id');
      expect(updateResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(updateResponse.response.body.errors).to.deep.equal(expectedError);
    });
  })

  it('C66964 > Validate Successful Response while updating coverpage with template file type rtf for account template	', async function () {
    this.test.testRailIds = ['66964'];

    // GIVEN
    const templateName = `UpdatedCoverPage${faker.random.words(1)}`
    const templateOwnerId = config.get('coverpage.account_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload({
        templateType: 'ACCOUNT',
        templateOwnerId
      }))
    });
    createdTemplateId = resp.body.template_id;

    // WHEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFileUpdateOperation.rtf');
    const updateResponse = await coverPageApi.updateCoverpageTemplate({
      inputTemplateId: createdTemplateId,
      payload: JSON.stringify(updateCoverPagePayload({ templateName })),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });

    await coverPageApi.deleteCoverPageTemplate({
      inputTemplateId: createdTemplateId
    })

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
    this.test.response = updateResponse;
    expect(updateResponse.status).to.equal(200);
    expect(updateResponse.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
    expect(updateResponse.body.template_id).to.equal(createdTemplateId);
    expect(updateResponse.body.template_name).to.equal(templateName);
    expect(updateResponse.body.template_type).to.equal('ACCOUNT');
    expect(updateResponse.body.owner_id).to.equal(templateOwnerId);
    expect(updateResponse.body.macros[0]).to.equal('Subject_Name');
    expect(updateResponse.body.macros[1]).to.equal('Fax_number');
    expect(updateResponse.body.macros[2]).to.equal('Name');
    expect(updateResponse.body.macros[3]).to.equal('Include_coverpage');
  });

  it.skip('C66965 > Validate Successful Response while updating coverpage with template file type rtf for TENANT', async function () {
    this.test.testRailIds = ['66965'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.principle_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload({
        templateType: 'TENANT',
        templateOwnerId
      }))
    });
    createdTemplateId = resp.body.template_id;

    // WHEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFileUpdateOperation.rtf');
    const updateResponse = await coverPageApi.updateCoverpageTemplate({
      inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload('Cover Page1')),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ]
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
    this.test.response = updateResponse;
    expect(updateResponse.status).to.equal(200);
    expect(updateResponse.body.template_name).to.equal('Cover Page1');
    expect(updateResponse.body.template_type).to.equal('PRINCIPAL');
    expect(updateResponse.body.owner_id).to.equal(templateOwnerId);
    expect(updateResponse.body.macros[0]).to.equal('Subject_Name');
    expect(updateResponse.body.macros[1]).to.equal('Fax_number');
    expect(updateResponse.body.macros[2]).to.equal('Name');
    expect(updateResponse.body.macros[3]).to.equal('Include_coverpage');
    expect(updateResponse.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
  });

  it('C60274 > Validate Error response while trying to update coverpage template for non-existing template id', async function () {
    this.test.testRailIds = ['60274'];

    // GIVEN
    const nonExistingTemplateId = faker.random.uuid();

    // WHEN
    const testFilePath = path.resolve('helpers/test_files/TemplateDocxFile.docx');
    const updateResponse = await coverPageApi.updateCoverpageTemplate({
      inputTemplateId: nonExistingTemplateId,
      payload: JSON.stringify(updateCoverPagePayload()),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
    this.test.response = updateResponse;
    expect(updateResponse.status).to.equal(404);
    expect(updateResponse.response.header['x-correlation-id']).to.be.a.uuid();
    expect(updateResponse.response.text).to.contain('');
  });

  it('C60274 > Validate Error response while trying to update coverpage template for invalid template id', async function () {
    this.test.testRailIds = ['60274'];

    // GIVEN
    const nonExistingTemplateId = '12345';
    const expectedError = [{
      error_code: 'INVALID_VALUE',
      element_name: 'template_id',
      developer_message: `template_id value [${nonExistingTemplateId}] is invalid`,
      user_message: `template_id value [${nonExistingTemplateId}] is invalid`
    }];

    // WHEN
    const testFilePath = path.resolve('helpers/test_files/TemplateDocxFile.docx');
    const updateResponse = await coverPageApi.updateCoverpageTemplate({
      inputTemplateId: nonExistingTemplateId,
      payload: JSON.stringify(updateCoverPagePayload()),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
    this.test.response = updateResponse;
    expect(updateResponse.status).to.equal(400);
    expect(updateResponse.response.header['x-correlation-id']).to.be.a.uuid();
    expect(updateResponse.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(updateResponse.response.body.errors).to.deep.equal(expectedError);
  });
});

describe('PUT /coverpages/template/{templateId} @cvpage_enh', async () => {
  let createdTemplateId;
  const endpoint = 'PUT /coverpages/template/{templateId}';
  let isTemplateCreated;

  afterEach('remove created coverpages', async () => {
    if (isTemplateCreated !== 1) {
      await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: createdTemplateId, headers: {}, allowErrors: true });
    }
  });

  it('C66966 >  Validate Successful Response while updating coverpage with template file type rtf for user template and requestor is account admin', async function () {
    this.test.testRailIds = ['66966'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId))
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFileUpdateOperation.rtf');
    const updateResponse = await coverPageApi.updateCoverpageTemplateV2({
      inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload('Cover Page1')),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      tokenType: 'accountadmin1'
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
    this.test.response = updateResponse;
    expect(updateResponse.status).to.equal(200);
    expect(updateResponse.body.template_name).to.equal('Cover Page1');
    expect(updateResponse.body.template_type).to.equal('PRINCIPAL');
    expect(updateResponse.body.owner_id).to.equal(templateOwnerId);
  });

  it('C66967 >  Validate Successful Response while updating coverpage with template file type rtf for account template and requestor is account admin', async function () {
    this.test.testRailIds = ['66967'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.account_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId))
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFileUpdateOperation.rtf');
    const updateResponse = await coverPageApi.updateCoverpageTemplateV2({
      inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload('Cover Page1')),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      tokenType: 'accountadmin1'
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
    this.test.response = updateResponse;
    expect(updateResponse.status).to.equal(200);
    expect(updateResponse.body.template_name).to.equal('Cover Page1');
    expect(updateResponse.body.template_type).to.equal('ACCOUNT');
    expect(updateResponse.body.owner_id).to.equal(templateOwnerId);
  });

  it('C67441 > Validate Error Response while updating coverpage with template file type rtf for  account template and requestor is different account admin', async function () {
    this.test.testRailIds = ['67441'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.account_admin_2_account_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId))
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFileUpdateOperation.rtf');
    const updateResponse = await coverPageApi.updateCoverpageTemplateV2({
      inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload('Cover Page1')),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      tokenType: 'accountadmin1',
      allowErrors: true
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
    this.test.response = updateResponse;
    expect(updateResponse.status).to.equal(403);
    expect(updateResponse.response.text, "user_message is wrong").to.contain('Forbidden Cover Page');
    expect(updateResponse.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to cover page');
  });

  it('C66980 > Validate Error Response while updating coverpage with template file type rtf for tenant template and requestor is account admin', async function () {
    this.test.testRailIds = ['66980'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.tenent_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'TENANT', templateOwnerId))
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFileUpdateOperation.rtf');
    const updateResponse = await coverPageApi.updateCoverpageTemplateV2({
      inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload('Cover Page1')),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      tokenType: 'accountadmin1',
      allowErrors: true
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
    this.test.response = updateResponse;
    expect(updateResponse.status).to.equal(403);
    expect(updateResponse.response.text, "user_message is wrong").to.contain('Forbidden Cover Page');
    expect(updateResponse.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to cover page');
  });

  it('C67440 >  Validate Error Response while updating coverpage with template file type rtf for user template and requestor is different user', async function () {
    this.test.testRailIds = ['67440'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.principal_2_principal_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId))
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFileUpdateOperation.rtf');
    const updateResponse = await coverPageApi.updateCoverpageTemplateV2({
      inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload('Cover Page1')),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      tokenType: 'principal1',
      allowErrors:true
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
    this.test.response = updateResponse;
    expect(updateResponse.status).to.equal(403);
    expect(updateResponse.response.text, "user_message is wrong").to.contain('Forbidden Cover Page');
    expect(updateResponse.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to cover page');
  });

  it('C66982 >  Validate Error Response while updating coverpage with template file type rtf for account template and requestor is user', async function () {
    this.test.testRailIds = ['66982'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.account_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId))
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFileUpdateOperation.rtf');
    const updateResponse = await coverPageApi.updateCoverpageTemplateV2({
      inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload('Cover Page1')),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      tokenType: 'principal1',
      allowErrors: true
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
    this.test.response = updateResponse;
    expect(updateResponse.status).to.equal(403);
    expect(updateResponse.response.text, "user_message is wrong").to.contain('Forbidden Cover Page');
    expect(updateResponse.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to cover page');
  });


  it('C66981 > Validate Error Response while updating coverpage with template file type rtf for tenant template and requestor is user', async function () {
    this.test.testRailIds = ['66981'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.tenent_template_owner_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'TENANT', templateOwnerId))
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFileUpdateOperation.rtf');
    const updateResponse = await coverPageApi.updateCoverpageTemplateV2({
      inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload('Cover Page1')),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      tokenType: 'principal1',
      allowErrors: true
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
    this.test.response = updateResponse;
    expect(updateResponse.status).to.equal(403);
    expect(updateResponse.response.text, "user_message is wrong").to.contain('Forbidden Cover Page');
    expect(updateResponse.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to cover page');
  });
  
  it('C66983 >  Validate Success Response while updating coverpage with template file type rtf for own template and requestor is user', async function () {
    this.test.testRailIds = ['66983'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.principal_1_principal_id');
    const resp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId))
    });
    createdTemplateId = resp.body.template_id;
    // WHEN
    const testFilePath = path.resolve('helpers/test_files/TemplateFileUpdateOperation.rtf');
    const updateResponse = await coverPageApi.updateCoverpageTemplateV2({
      inputTemplateId: createdTemplateId, payload: JSON.stringify(updateCoverPagePayload('Cover Page1')),
      files: [
        {
          name: 'file',
          path: testFilePath
        }
      ],
      tokenType: 'principal1'
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(updateResponse) });
    this.test.response = updateResponse;
    expect(updateResponse.status).to.equal(200);
    expect(updateResponse.body.template_name).to.equal('Cover Page1');
    expect(updateResponse.body.template_type).to.equal('PRINCIPAL');
    expect(updateResponse.body.owner_id).to.equal(templateOwnerId);
  });
});
