// utils:
const path = require('path');
const { obfuscateSensitiveData, waitUntil } = require('../../helpers/utils');
const { expect, addContext, config, faker } = require('../../helpers/common_libs');

const { generateCoverpagePayload } = require("../../helpers/data/coverpagePayloadGenerator");

// validation schemas:
const successSchema = require('../../schemas/createCoverpage');
const errorSchema = require('../../schemas/errors');

// APIs:
const CoverPageApi = require('../../helpers/services/coverPageApi');
const TokenAPI = require('../../helpers/services/tokenAPI');

const coverPageApi = new CoverPageApi();

describe('POST /coverpages/template @coverpage', async () => {
  const endpoint = 'POST /coverpages/template';
  let templateId;
  let templateOwnerID;

  before( async() => {
     templateOwnerID = config.get('coverpage.principle_template_owner_id');
  })

  context('positive cases', async () => {
    afterEach('remove created coverpages', async () => {
      await waitUntil(async () => {
        await coverPageApi.deleteCoverPageTemplate({
          inputTemplateId: templateId
        });
      }, 30000, 10000);
    });

    it('C54596 > Validate Successful Response while creating template using admin account @sanity', async function() {
      this.test.testRailIds = ['54596'];

      // GIVEN
      const templateOwnerId = config.get('coverpage.account_template_owner_id');
      const payload = generateCoverpagePayload({
        templateType: 'ACCOUNT',
        templateOwnerId
      })
      // Use the JWT token that was already obtained in globalHooks
      const userToken = config.get('apis.jwt.access_token');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(payload),
        authorized: false,
        headers: { Authorization: `Bearer ${userToken}` }
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.template_name).to.equal(payload.template_name);
      expect(response.body.template_type).to.equal(payload.template_type);
      expect(response.body.owner_id).to.equal(templateOwnerId);
      expect(response.body.original_file_type).to.equal('rtf');
      expect(response.body.macros[0]).to.equal('subject');
      expect(response.body.macros[1]).to.equal('fax_number');
      expect(response.body.macros[2]).to.equal('from_name');
      expect(response.body.macros[3]).to.equal('message');
    });

    it('C54877 > Validate Successful Response while creating coverpage template for account @sanity', async function() {
      this.test.testRailIds = ['54877'];

      // GIVEN
      const templateOwnerId = config.get('coverpage.account_template_owner_id');
      const payload = generateCoverpagePayload({
        templateType: 'ACCOUNT',
        templateOwnerId
      })

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(payload)
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.template_name).to.equal(payload.template_name);
      expect(response.body.template_type).to.equal(payload.template_type);
      expect(response.body.owner_id).to.equal(templateOwnerId);
      expect(response.body.original_file_type).to.equal('rtf');
      expect(response.body.macros[0]).to.equal('subject');
      expect(response.body.macros[1]).to.equal('fax_number');
      expect(response.body.macros[2]).to.equal('from_name');
      expect(response.body.macros[3]).to.equal('message');
    });

    it('C54878 > Validate Successful Response while creating template for Principal @sanity', async function() {
      this.test.testRailIds = ['54878'];

      // GIVEN
      const payload = generateCoverpagePayload({
        templateOwnerId: templateOwnerID
      })

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(payload)
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.template_name).to.equal(payload.template_name);
      expect(response.body.template_type).to.equal(payload.template_type);
      expect(response.body.owner_id).to.equal(payload.template_owner_id);
      expect(response.body.primary_principal_id).to.equal(payload.template_owner_id);
      expect(response.body.original_file_type).to.equal('rtf');
      expect(response.body.macros[0]).to.equal('subject');
      expect(response.body.macros[1]).to.equal('fax_number');
      expect(response.body.macros[2]).to.equal('from_name');
      expect(response.body.macros[3]).to.equal('message');
    });

    it('C60057 > Validate Successful Response while creating template for principal which has a template associated with it', async function() {
      this.test.testRailIds = ['60057'];

      // WHEN
      const responseCreateTemplate = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
      });
      const templateID = responseCreateTemplate.body.template_id;

      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.template_type).to.equal('PRINCIPAL');
      expect(response.body.owner_id).to.equal(templateOwnerID);
      expect(response.body.primary_principal_id).to.equal(templateOwnerID);
      expect(response.body.original_file_type).to.equal('rtf');
      expect(response.body.macros[0]).to.equal('subject');
      expect(response.body.macros[1]).to.equal('fax_number');
      expect(response.body.macros[2]).to.equal('from_name');
      expect(response.body.macros[3]).to.equal('message');

      await coverPageApi.deleteCoverPageTemplate({
        inputTemplateId: templateID
      });
    });

    it('C54603 > Validate Successful Response with doc type = rtf', async function() {
      this.test.testRailIds = ['54603'];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/TemplateFile.rtf');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ]
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.owner_id).to.equal(templateOwnerID);
      expect(response.body.primary_principal_id).to.equal(templateOwnerID);
      expect(response.body.original_file_type).to.equal('rtf');
      expect(response.body.macros[0]).to.equal('subject');
      expect(response.body.macros[1]).to.equal('fax_number');
      expect(response.body.macros[2]).to.equal('from_name');
      expect(response.body.macros[3]).to.equal('message');
    });

    it('C54604 > Validate Successful Response with file type = doc', async function() {
      this.test.testRailIds = ['54604'];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/TemplateDocFile.doc');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ]
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.owner_id).to.equal(templateOwnerID);
      expect(response.body.primary_principal_id).to.equal(templateOwnerID);
      expect(response.body.original_file_type).to.equal('doc');
      expect(response.body.macros[0]).to.equal('Subject_Name');
      expect(response.body.macros[1]).to.equal('Fax_number');
      expect(response.body.macros[2]).to.equal('Name');
      expect(response.body.macros[3]).to.equal('Address');
    });

    it('C54605 > Validate Successful Response with file type = docx', async function() {
      this.test.testRailIds = ['54605'];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/TemplateDocxFile.docx');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ]
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.owner_id).to.equal(templateOwnerID);
      expect(response.body.primary_principal_id).to.equal(templateOwnerID);
      expect(response.body.original_file_type).to.equal('docx');
      expect(response.body.macros[0]).to.equal('Subject_Name');
      expect(response.body.macros[1]).to.equal('Fax_number');
      expect(response.body.macros[2]).to.equal('Name');
      expect(response.body.macros[3]).to.equal('Address');
    });

    // TODO: need to find file with size nearly 10MB and 1 or 2 pages
    it.skip(' > Validate Successful Response with file size nearly 10 MB', async function() {
      this.test.testRailIds = [''];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/almost10MB.docx');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ]
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.owner_id).to.equal(templateOwnerID);
      expect(response.body.primary_principal_id).to.equal(templateOwnerID);
      expect(response.body.original_file_type).to.equal('docx');
      expect(response.body.macros[0]).to.equal('Subject_Name');
      expect(response.body.macros[1]).to.equal('Fax_number');
      expect(response.body.macros[2]).to.equal('Name');
      expect(response.body.macros[3]).to.equal('Address');
    });

    it('C54597 > Validate unique coverpages are created passing templates with the same data', async function() {
      this.test.testRailIds = ['54597'];

      // GIVEN
      const coverPageName = 'TestCoverPage123';

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateName: coverPageName,
          templateOwnerId: templateOwnerID
        }))
      });
      const templateID = response.body.template_id;

      expect(response.status).to.equal(200);
      expect(response.body.template_name).to.equal(coverPageName);


      const multipleCoverpageresponse = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateName: coverPageName,
          templateOwnerId: templateOwnerID
        }))
      });
      templateId = multipleCoverpageresponse.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(multipleCoverpageresponse) });
      this.test.response = multipleCoverpageresponse;
      expect(multipleCoverpageresponse.status).to.equal(200);
      expect(multipleCoverpageresponse.body.template_name).to.equal(coverPageName);

      const responsePrincipalCoverpages = await coverPageApi.getTemplatesForUser({
        inputprincipalId: templateOwnerID,
        parameters: { page_size: 1000 }
      })
      await coverPageApi.deleteCoverPageTemplate({
        inputTemplateId: templateID
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responsePrincipalCoverpages) });
      this.test.response = responsePrincipalCoverpages;
      expect(responsePrincipalCoverpages.status).to.equal(200);
      const coverPagesWithSpecificName = responsePrincipalCoverpages.body.templates.filter(coverPage =>
        coverPage.template_name === coverPageName
      )
      expect(coverPagesWithSpecificName.length).to.be.at.least(2)
    });

    it('C58339 > Validate Successful response with given Correlation id', async function() {
      this.test.testRailIds = ['58339'];

      // GIVEN
      const correlationID = faker.random.uuid()

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        headers: { 'x-correlation-id': correlationID }
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body.template_type).to.equal('PRINCIPAL');
      expect(response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.headers['x-correlation-id']).equal(correlationID);
    });

    it('C58341 > Validate Successful response with transaction id provided', async function() {
      this.test.testRailIds = ['58341'];

      // GIVEN
      const transactionID = faker.random.uuid()

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        headers: { 'transaction-id': transactionID }
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      templateId = response.body.template_id;
      expect(response.status).to.equal(200);
      expect(response.body.template_type).to.equal('PRINCIPAL');
      expect(response.headers['transaction-id']).to.be.a.uuid();
      expect(response.headers['transaction-id']).equal(transactionID);
    });

    it('C58230 > Validate Successful Response having Macros', async function() {
      this.test.testRailIds = ['58230'];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/CoverpageTemplatewithDifferentMacro.docx');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ]
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body.template_type).to.equal('PRINCIPAL');
      expect(response.body.owner_id).to.equal(templateOwnerID);
      expect(response.body.macros[0]).to.equal('recipient_name');
      expect(response.body.macros[2]).to.equal('Company_name');
      expect(response.body.macros[3]).to.equal('fax_subject');
      expect(response.body.macros[4]).to.equal('message');
    });

    it('C58233 > Validate coverpage template is created if spaces are included in macros, but macros key is not applied', async function() {
      this.test.testRailIds = ['58233'];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/CoverpageTemplatewithDifferentMacro.docx');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ]
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body.template_type).to.equal('PRINCIPAL');
      expect(response.body.owner_id).to.equal(templateOwnerID);
      expect(response.body.macros[6]).to.equal(undefined);
    });

    it('C58234 > Validate Successful Response if special characters are included in macros', async function() {
      this.test.testRailIds = ['58234'];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/CoverpageTemplatewithDifferentMacro.docx');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ]
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body.template_type).to.equal('PRINCIPAL');
      expect(response.body.owner_id).to.equal(templateOwnerID);
      expect(response.body.macros[5]).to.equal('TestingspecialCharacter@@@Macro');
    });

    it('C61546 > Validate Successful Response if arabic word is included in macros', async function() {
      this.test.testRailIds = ['61546'];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/CoverpageTemplatewithDifferentMacro.docx');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ]

      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body.template_type).to.equal('PRINCIPAL');
      expect(response.body.owner_id).to.equal(templateOwnerID);
      expect(response.body.macros[1]).to.equal('جميل');
    });

    it('C58235 > Validate Successful Response if $ are not in proper format', async function() {
      this.test.testRailIds = ['58235'];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/CoverpageTemplatewithDifferentMacro.docx');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        files: [
          {
            name: 'file',
            path: testFilePath
          }
        ]
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body.template_type).to.equal('PRINCIPAL');
      expect(response.body.owner_id).to.equal(templateOwnerID);
      expect(response.body.macros.length).to.equal(6);
    });
  })

  context('positive case (for tenant)', async () => {
    // it is not possible to delete coverpage for TENANT level
    it.skip('C54593 > Validate Successful Response while creating coverpage template for tenant', async function() {
      this.test.testRailIds = ['54593'];

      // GIVEN
      const templateOwnerId = config.get('coverpage.tenent_template_owner_id');
      const payload = generateCoverpagePayload({
        templateType: 'TENANT',
        templateOwnerId
      })

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(payload)
      });
      templateId = response.body.template_id;

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(200);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.template_name).to.equal(payload.template_name);
      expect(response.body.template_type).to.equal(payload.template_type);
      expect(response.body.owner_id).to.equal(templateOwnerId);
      expect(response.body.primary_tenant_id).to.equal(templateOwnerId);
      expect(response.body.original_file_type).to.equal('rtf');
      expect(response.body.macros[0]).to.equal('subject');
      expect(response.body.macros[1]).to.equal('fax_number');
      expect(response.body.macros[2]).to.equal('from_name');
      expect(response.body.macros[3]).to.equal('message');
    });
  })

  context('negative cases', async () => {
    it('C54601 > Validate Error Response passing empty template type', async function() {
      this.test.testRailIds = ['54601'];

      // GIVEN
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: `template_type`,
        developer_message: `template_type must be one of [PRINCIPAL, ACCOUNT, TENANT]`,
        user_message: `Not one of the permitted values`
      }];
      const testFilePath = path.resolve('helpers/test_files/TemplateDocxFile.docx');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateType: '',
          templateOwnerId: templateOwnerID
        })),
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

    it('C54601 > Validate Error Response not passing template type @charles', async function() {
      this.test.testRailIds = ['54601'];

      // GIVEN
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: `template_type`,
        developer_message: `template_type must be one of [PRINCIPAL, ACCOUNT, TENANT]`,
        user_message: `Not one of the permitted values`
      }];
      const testFilePath = path.resolve('helpers/test_files/TemplateDocxFile.docx');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify({
          "template_name": `TestCoverPage${faker.random.words(1)}`,
          "template_owner_id": templateOwnerID
        }),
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

    it('C60058 > Validate Error Response with invalid template type value', async function () {
      this.test.testRailIds = ['60058'];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/CoverpageTemplatewithDifferentMacro.docx');
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: `template_type`,
        developer_message: `template_type must be one of [PRINCIPAL, ACCOUNT, TENANT]`,
        user_message: `Not one of the permitted values`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateType: 'ADMIN',
          templateOwnerId: templateOwnerID
        })),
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

    it('C58340 > Validate Error Response if not passing file', async function () {
      this.test.testRailIds = ['58340'];

      // GIVEN
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: `file`,
        developer_message: `Required parameter [file] is not present`,
        user_message: `Missing Required Parameter`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        files: [],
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

    it('C54602 > Validate Error Response when file is not passed', async function () {
      this.test.testRailIds = ['54602'];

      // GIVEN
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: `file`,
        developer_message: `Required parameter [file] is not present`,
        user_message: `Missing Required Parameter`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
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

    it('C54607 > Validate Error Response when file type is not one of the permitted values', async function () {
      this.test.testRailIds = ['54607'];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/sample.pdf');
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: `file_type`,
        developer_message: `file_type must be one of [rtf, doc, docx]`,
        user_message: `Not one of the permitted values`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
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

    it('C58338 > Validate Error Response passing empty template name', async function() {
      this.test.testRailIds = ['58338'];

      // GIVEN
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: `template_name`,
        developer_message: `Required parameter [template_name] is not present`,
        user_message: `Missing Required Parameter`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify({
          template_name: '',
          template_type: 'PRINCIPAL',
          template_owner_id: templateOwnerID
        }),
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

    it('C58338 > Validate Error Response not passing template name', async function() {
      this.test.testRailIds = ['58338'];

      // GIVEN
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: `template_name`,
        developer_message: `Required parameter [template_name] is not present`,
        user_message: `Missing Required Parameter`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify({
          "template_type": 'PRINCIPAL',
          "template_owner_id": templateOwnerID
        }),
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

    it('C58459 > Validate Error Response passing empty template owner id', async function() {
      this.test.testRailIds = ['58459'];

      // GIVEN
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: `template_owner_id`,
        developer_message: `template_owner_id value [] is invalid`,
        user_message: `template_owner_id value [] is invalid`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: ''
        })),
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

    it('C58459 > Validate Error Response not passing template owner id', async function() {
      this.test.testRailIds = ['58459'];

      // GIVEN
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: `template_owner_id`,
        developer_message: `template_owner_id value [] is invalid`,
        user_message: `template_owner_id value [] is invalid`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify({
          "template_type": 'PRINCIPAL',
          "template_name": 'TestCoverpage12345'
        }),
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

    it('C60968 > Validate Error Response passing invalid template owner id', async function() {
      this.test.testRailIds = ['60968'];

      // GIVEN
      const templateOwnerId = '12345'
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: `template_owner_id`,
        developer_message: `template_owner_id value [${templateOwnerId}] is invalid`,
        user_message: `template_owner_id value [${templateOwnerId}] is invalid`
      }];
      const testFilePath = path.resolve('helpers/test_files/TemplateDocxFile.docx');

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId,
        })),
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

    it('C98972 > Validate Error Response passing non-existing template owner id', async function() {
      this.test.testRailIds = ['98972'];

      // GIVEN
      const templateOwnerId = faker.random.uuid()
      const expectedError = [{
        error_code: 'FORBIDDEN',
        element_name: `PRINCIPAL`,
        developer_message: `Authenticated user does not have access to PRINCIPAL with id [${templateOwnerId}] `,
        user_message: `Forbidden Subject.`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId
        })),
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(403);
      expect(response.response.headers).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C98973 > Validate Error Response not passing token', async function() {
      this.test.testRailIds = ['98973'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: `Authentication token is missing or invalid.`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        authorized: false,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(401);
      expect(response.response.headers).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C98973 > Validate Error Response passing invalid token', async function() {
      this.test.testRailIds = ['98973'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: `Authentication token is missing or invalid.`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
        authorized: false,
        headers: { Authorization: `Bearer invalid}` },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status).to.equal(401);
      expect(response.response.headers).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it(' > Validate Error Response when file size is more than permitted (10 mb)', async function () {
      this.test.testRailIds = [''];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/moreThan10MB.docx');
      const expectedError = [{
        error_code: 'MAX_FILE_SIZE_EXCEEDED',
        developer_message: `Max file size exceeded: [file size:13372389, max file size:10485760]`,
        user_message: `Maximum File Size Exceeded`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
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

    it(' > Validate Error Response when file has more than 2 pages', async function () {
      this.test.testRailIds = [''];

      // GIVEN
      const testFilePath = path.resolve('helpers/test_files/different_file_types/sample.doc');
      const expectedError = [{
        error_code: 'MAX_PAGE_COUNT_EXCEEDED',
        developer_message: `Max page count exceeded. Page count [3] - Max allowed [2]`,
        user_message: `The file exceeds the maximum number of pages allowed. File pages count [3] - Max pages allowed [2]`
      }];

      // WHEN
      const response = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateOwnerId: templateOwnerID
        })),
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
  })
});

describe('POST /coverpages/template @cvpage_enh', async () => {
  let templateid;
  let isTemplateCreated;
  const endpoint = 'POST /coverpages/template';

  afterEach('remove created coverpages', async () => {
    if (isTemplateCreated !== 1) {
      await coverPageApi.deleteCoverPageTemplate({ templateId: templateid, headers: {}, allowErrors: true });
    }
  });

  it('C66959 >  Validate Successful Response while creating template for Principal logged in as Account admin', async function () {
    this.test.testRailIds = ['66959'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.principal_1_principal_id');

    // WHEN
    const response = await coverPageApi.createTemplateV2({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)),
      tokenType: 'accountadmin1'
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    templateid = response.body.template_id;
    expect(response.status).to.equal(200);
    expect(response.body.template_name).to.equal('Coverpage');
    expect(response.body.template_type).to.equal('PRINCIPAL');
    expect(response.body.owner_id).to.equal(templateOwnerId);
    
  });

  it('C66960 >  Validate Successful Response while creating template for Account logged in as Account admin', async function () {
    this.test.testRailIds = ['66960'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.account_template_owner_id');

    // WHEN
    const response = await coverPageApi.createTemplateV2({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId)),
      tokenType: 'accountadmin1'
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    templateid = response.body.template_id;
    expect(response.status).to.equal(200);
    expect(response.body.template_name).to.equal('Coverpage');
    expect(response.body.template_type).to.equal('ACCOUNT');
    expect(response.body.owner_id).to.equal(templateOwnerId);
    
  });

  it('C66977 > Validate ERROR Response while creating template for tenant logged in as Account admin', async function () {
    this.test.testRailIds = ['66977'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.tenent_template_owner_id');

    // WHEN
    const response = await coverPageApi.createTemplateV2({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'TENANT', templateOwnerId)),
      tokenType: 'accountadmin1',
      allowErrors:true
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    isTemplateCreated = 1 ;
    expect(response.status).to.equal(403);
    expect(response.response.text,"user_message is wrong").to.contain('Forbidden Subject');
    expect(response.response.text,"developer_message is wrong").to.contain('Authenticated user does not have access to TENANT');
   
  });

  it('C67433 >   Validate Successful Response while User is creating template for himself', async function () {
    this.test.testRailIds = ['67433'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.principal_1_principal_id');

    // WHEN
    const response = await coverPageApi.createTemplateV2({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)),
      tokenType: 'principal1'
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    templateid = response.body.template_id;
    expect(response.status).to.equal(200);
    expect(response.body.template_name).to.equal('Coverpage');
    expect(response.body.template_type).to.equal('PRINCIPAL');
    expect(response.body.owner_id).to.equal(templateOwnerId);
    
  });

  it('C66978 > Validate Error Response while creating template for Tenant logged in as User', async function () {
    this.test.testRailIds = ['66978'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.tenent_template_owner_id');

    // WHEN
    const response = await coverPageApi.createTemplateV2({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'TENANT', templateOwnerId)),
      tokenType: 'principal1',
      allowErrors:true
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    isTemplateCreated = 1 ;
    expect(response.status).to.equal(403);
    expect(response.response.text,"user_message is wrong").to.contain('Forbidden Subject');
    expect(response.response.text,"developer_message is wrong").to.contain('Authenticated user does not have access to TENANT');
   
  });

  it('C66961 > Validate Error Response while creating template for Account logged in as User', async function () {
    this.test.testRailIds = ['66961'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.account_admin_1_account_id');

    // WHEN
    const response = await coverPageApi.createTemplateV2({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', templateOwnerId)),
      tokenType: 'principal1',
      allowErrors:true
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    isTemplateCreated = 1 ;
    expect(response.status).to.equal(403);
    expect(response.response.text,"user_message is wrong").to.contain('Forbidden Subject');
    expect(response.response.text,"developer_message is wrong").to.contain('Authenticated user does not have access to ACCOUNT');
   
  });

  it('C66979 > Validate Error Response while creating template for different User logged in as User', async function () {
    this.test.testRailIds = ['66979'];

    // GIVEN
    const templateOwnerId = config.get('coverpage.principal_2_principal_id');

    // WHEN
    const response = await coverPageApi.createTemplateV2({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', templateOwnerId)),
      tokenType: 'principal1',
      allowErrors:true
    });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
    this.test.response = response;
    isTemplateCreated = 1 ;
    expect(response.status).to.equal(403);
    expect(response.response.text,"user_message is wrong").to.contain('Forbidden Subject');
    expect(response.response.text,"developer_message is wrong").to.contain('Authenticated user does not have access to PRINCIPAL');
  });
});