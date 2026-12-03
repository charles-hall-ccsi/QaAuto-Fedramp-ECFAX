// utils:
const { obfuscateSensitiveData } = require('../../helpers/utils');
const { expect, addContext, config, faker } = require('../../helpers/common_libs');

const successSchema = require('../../schemas/retriveAllCoverpagesbyPrincipalId');
const { generateCoverpagePayload } = require('../../helpers/data/coverpagePayloadGenerator');

// APIs:
const CoverPageApi = require('../../helpers/services/coverPageApi');

const coverPageApi = new CoverPageApi();


const FAX_USER = config.get('account_details');
const DEFAULT_PAGE_SIZE = config.get('account_details.default_page_size');

describe('GET /coverpages/template/principal/{principalId}/all @coverpage', async () => {
  const endpoint = 'GET  /coverpages/template/principal/{principalId}/all';
  let tenantId

  context('need principal level coverpage template', async () => {
    let templateId;
    let templateName;
    let principalId;

    before('create coverpage', async () => {
      principalId = config.get('account_details.principal_id');
      const resp = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({ templateOwnerId: principalId }))
      });
      templateId = resp.body.template_id;
      templateName = resp.body.template_name
      tenantId = FAX_USER.tenant_id.toString();
    });

    after('Remove coverpage', async () => {
      await coverPageApi.deleteCoverPageTemplate({
        inputTemplateId: templateId
      })
    });

    it(' >  Validate Successful response when pass Principal ID @sanity', async function() {
      this.test.testRailIds = ['54647'];

      // WHEN
      const coverpageByPrincipalResp = await coverPageApi.getTemplatesForUser({
        inputprincipalId: principalId
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
      this.test.response = coverpageByPrincipalResp;
      expect(coverpageByPrincipalResp.status).to.equal(200);
      expect(coverpageByPrincipalResp.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(coverpageByPrincipalResp.body.paging.page_size).to.equal(DEFAULT_PAGE_SIZE);
      expect(coverpageByPrincipalResp.body.paging.number_of_elements).lessThan(DEFAULT_PAGE_SIZE + 1);

      const coverpagesByPrincipalAllResp = await coverPageApi.getTemplateForUser({
        inputprincipalId: principalId,
        parameters: { page_size: 1000 }
      });
      const template = coverpagesByPrincipalAllResp.body.templates.find(element => element.template_id === templateId)
      expect(template.template_name).to.equal(templateName);
      expect(template.template_type).to.equal('PRINCIPAL');
      expect(template.original_file_type).to.equal('rtf');
      expect(template.owner_id).to.equal(principalId);
      expect(template.primary_tenant_id).to.equal(tenantId);
    });

    context('Search Criteria tests (query parameters)', () => {
      it(' > Validate Successful response when page size is passed in query param (less than default page size value)', async function() {
        this.test.testRailIds = [''];

        // GIVEN
        const pageSize = faker.random.number({ min: 1, max: 99 })

        // WHEN
        const coverpageByPrincipalResp = await coverPageApi.getTemplatesForUser({
          inputprincipalId: principalId,
          parameters: { page_size: pageSize }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
        this.test.response = coverpageByPrincipalResp;
        expect(coverpageByPrincipalResp.status).to.equal(200);
        expect(coverpageByPrincipalResp.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(coverpageByPrincipalResp.body.paging.page_size).to.equal(pageSize);
        expect(coverpageByPrincipalResp.body.paging.number_of_elements).lessThan(pageSize+1);
      });

      it(' >  Validate Successful response when page size is passed in query param (less than default page size value)', async function() {
        this.test.testRailIds = [''];

        // GIVEN
        const pageSize = faker.random.number({ min: 101, max: 500 })

        // WHEN
        const coverpageByPrincipalResp = await coverPageApi.getTemplatesForUser({
          inputprincipalId: principalId,
          parameters: { page_size: pageSize }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
        this.test.response = coverpageByPrincipalResp;
        expect(coverpageByPrincipalResp.status).to.equal(200);
        expect(coverpageByPrincipalResp.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(coverpageByPrincipalResp.body.paging.page_size).to.equal(pageSize);
        expect(coverpageByPrincipalResp.body.paging.number_of_elements).lessThan(pageSize+1);
      });
    })
  })
});