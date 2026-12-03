// utils:
const { obfuscateSensitiveData } = require('../../helpers/utils');
const { expect, addContext, config, faker } = require('../../helpers/common_libs');

const successSchema = require('../../schemas/retriveCoverpagebyPrincipalId');
const { generateCoverpagePayload } = require('../../helpers/data/coverpagePayloadGenerator');

// APIs:
const CoverPageApi = require('../../helpers/services/coverPageApi');
const errorSchema = require('../../schemas/errors');

const coverPageApi = new CoverPageApi();


const FAX_USER = config.get('account_details');
const DEFAULT_PAGE_SIZE = config.get('account_details.default_page_size');

describe('GET /coverpages/template/principal/{principalId} @coverpage', async () => {
  const endpoint = 'GET  /coverpages/template/principal/{principalId}';
  let tenantId;
  let principalID;

  before('', async () => {
     principalID = config.get('account_details.principal_id');
  });

  context('need principal level coverpage template', async () => {
    let templateID;
    let templateName

    before('create coverpage', async () => {
      const resp = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({ templateOwnerId: principalID }))
      });
    templateID = resp.body.template_id;
    templateName = resp.body.template_name
    tenantId = FAX_USER.tenant_id.toString();
  });

  after('Remove coverpage', async () => {
    await coverPageApi.deleteCoverPageTemplate({
      inputTemplateId: templateID
    })
  });

  it('C54647 >  Validate Successful response when pass Principal ID @sanity', async function() {
    this.test.testRailIds = ['54647'];

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUser({
      inputprincipalId: principalID
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(200);
    expect(coverpageByPrincipalResp.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
    expect(coverpageByPrincipalResp.body.paging.page_size).to.equal(DEFAULT_PAGE_SIZE);
    expect(coverpageByPrincipalResp.body.paging.number_of_elements).lessThan(DEFAULT_PAGE_SIZE+1);

    const coverpageByPrincipalAllResp = await coverPageApi.getTemplateForUser({
      inputprincipalId: principalID,
      parameters: { page_size: 1000 }
    });
    const template = coverpageByPrincipalAllResp.body.templates.find(element => element.template_id === templateID)
    expect(template.template_name).to.equal(templateName);
    expect(template.template_type).to.equal('PRINCIPAL');
    expect(template.original_file_type).to.equal('rtf');
    expect(template.owner_id).to.equal(principalID);
    expect(template.primary_tenant_id).to.equal(tenantId);
  });

  it('C58347 > Validate Successful response with given Correlation id ', async function() {
    this.test.testRailIds = ['58347'];

    // GIVEN
    const correlationId = faker.random.uuid();

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUser({
      inputprincipalId: principalID,
      headers: { 'x-correlation-id': correlationId }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(200);
    expect(coverpageByPrincipalResp.headers['x-correlation-id']).to.be.a.uuid();
    expect(coverpageByPrincipalResp.headers['x-correlation-id']).to.equal(correlationId);
  });

  it('C58349 > Validate Successful response with transaction id provided', async function() {
    this.test.testRailIds = ['58349'];

    // GIVEN
    const transactionId = faker.random.uuid()

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUser({
      inputprincipalId: principalID,
      headers: { 'transaction-id': transactionId }
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(200);
    expect(coverpageByPrincipalResp.headers['x-correlation-id']).to.be.a.uuid();
    expect(coverpageByPrincipalResp.headers['transaction-id']).to.be.a.uuid();
    expect(coverpageByPrincipalResp.headers['transaction-id']).to.equal(transactionId);
  });

  it('C54649 >  Validate Successful Response for Principal ID having multiple coverpages', async function() {
    this.test.testRailIds = ['54649'];

    // GIVEN
    const accountId = config.get('coverpage.account_template_owner_id');
    const accountTemplateResp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload({
        templateType: 'ACCOUNT',
        templateOwnerId: accountId
      })),
    });
    const accountTemplateId = accountTemplateResp.body.template_id;

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUser({
      inputprincipalId: principalID
    });

    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: accountTemplateId });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(200);
    const template = coverpageByPrincipalResp.body.templates.find(element => element.template_id === templateID)
    expect(template.owner_id).to.equal(principalID);

    const templateAccount = coverpageByPrincipalResp.body.templates.find(element => element.template_id === accountTemplateId)
    expect(templateAccount.owner_id).to.equal(accountId);

    const templateTenant = coverpageByPrincipalResp.body.templates.find(element => element.template_type === 'TENANT')
    expect(templateTenant.owner_id).to.equal(config.get('coverpage.tenent_template_owner_id'));
  });

    context('Search Criteria tests (query parameters)', () => {
      it(' > Validate Successful response when page size is passed in query param (less than default page size value)', async function() {
        this.test.testRailIds = [''];

        // GIVEN
        const pageSize = faker.random.number({ min: 1, max: 99 })

        // WHEN
        const coverpageByPrincipalResp = await coverPageApi.getTemplateForUser({
          inputprincipalId: principalID,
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
        const coverpageByPrincipalResp = await coverPageApi.getTemplateForUser({
          inputprincipalId: principalID,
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

  it('C58346 > Validate error response when passing non-existing principal id', async function() {
    this.test.testRailIds = ['58346'];

    // GIVEN
    const nonExistingPrincipalId = faker.random.uuid();
    const expectedError = [{
      error_code: 'FORBIDDEN',
      element_name: 'PRINCIPAL',
      developer_message: `Authenticated user does not have access to PRINCIPAL with id [${nonExistingPrincipalId}] `,
      user_message: `Forbidden Subject.`
    }];

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUser({
      inputprincipalId: nonExistingPrincipalId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(403);
    expect(coverpageByPrincipalResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(coverpageByPrincipalResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(coverpageByPrincipalResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C58346 > Validate error response when passing invalid principal id', async function() {
    this.test.testRailIds = ['58346'];

    // GIVEN
    const invalidPrincipal = '12345';
    const expectedError = [{
      error_code: 'INVALID_VALUE',
      element_name: 'principal_id',
      developer_message: `principal_id value [${invalidPrincipal}] is invalid`,
      user_message: `principal_id value [${invalidPrincipal}] is invalid`
    }];

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUser({
      inputprincipalId: invalidPrincipal,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(400);
    expect(coverpageByPrincipalResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(coverpageByPrincipalResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(coverpageByPrincipalResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C58348 > Validate error response when passing invalid token', async function() {
    this.test.testRailIds = ['58348'];

    // GIVEN
    const expectedError = [{
      error_code: 'UNAUTHORIZED',
      developer_message: 'null',
      user_message: `Authentication token is missing or invalid.`
    }];

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUser({
      inputprincipalId: principalID,
      authorized: false,
      headers: { Authorization: `Bearer invalidToken` },
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(401);
    expect(coverpageByPrincipalResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(coverpageByPrincipalResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(coverpageByPrincipalResp.response.body.errors).to.deep.equal(expectedError);
  });

  it('C58348 > Validate error response when not passing token', async function() {
    this.test.testRailIds = ['58348'];

    // GIVEN
    const expectedError = [{
      error_code: 'UNAUTHORIZED',
      developer_message: 'null',
      user_message: `Authentication token is missing or invalid.`
    }];

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUser({
      inputprincipalId: principalID,
      authorized: false,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(401);
    expect(coverpageByPrincipalResp.response.header['x-correlation-id']).to.be.a.uuid();
    expect(coverpageByPrincipalResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
    expect(coverpageByPrincipalResp.response.body.errors).to.deep.equal(expectedError);
  });
})

  it('C54650 > Validate Successful Response for Principal ID having no principal level coverpage', async function () {
    this.test.testRailIds = ['54650'];

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUser({
      inputprincipalId: principalID
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(200);
    expect(coverpageByPrincipalResp.body.templates).to.have.length(1);
    expect(coverpageByPrincipalResp.body.paging.number_of_elements).to.equal(1);
    expect(coverpageByPrincipalResp.body.templates[0].owner_id).to.equal(config.get('coverpage.tenent_template_owner_id'));
  });
});

describe('GET /coverpages/template/principal/{principalId} @cvpage_enh', async () => {
  let tenantTemplateId;
  let principalTemplateId;
  let isTenatCoverpageDeleted = false;
  const endpoint = 'GET  /coverpages/template/principal/{principalId}';
  const principalId = config.get('coverpage.principal_1_principal_id');

  before('create coverpages', async () => {
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId)) });
    tenantTemplateId = resp.body.template_id;
  });

  after('Remove coverpages', async () => {
    if (!isTenatCoverpageDeleted)
      await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: tenantTemplateId, headers: {}, allowErrors: true });
  });

  it('C66984 >  Validate Successful response when pass Principal ID Requestor is account admin', async function () {
    this.test.testRailIds = ['66984'];

    // GIVEN
    const principalTemplateResp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId)) });
    principalTemplateId = principalTemplateResp.body.template_id;

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUserV2({ inputprincipalId: principalId, headers: {},tokenType:'accountadmin1', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId });
    
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(200);
    expect(coverpageByPrincipalResp.text.templates[0].template_type).to.equal('PRINCIPAL');
    expect(coverpageByPrincipalResp.text.templates[0].owner_id).to.equal(principalId);
  });

  it('C66985 >   Validate Successful response when pass Principal ID Requestor is User', async function () {
    this.test.testRailIds = ['66985'];

    // GIVEN
    const principalTemplateResp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId)) });
    principalTemplateId = principalTemplateResp.body.template_id;

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUserV2({ inputprincipalId: principalId, headers: {},tokenType:'principal1', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId });
    
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(200);
    expect(coverpageByPrincipalResp.text.templates[0].template_type).to.equal('PRINCIPAL');
    expect(coverpageByPrincipalResp.text.templates[0].owner_id).to.equal(principalId);
  });

  it('C67442 >  Validate Error response when pass different account Principal ID Requestor is account admin', async function () {
    this.test.testRailIds = ['67442'];

    // GIVEN
    const principalTemplateResp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId)) });
    principalTemplateId = principalTemplateResp.body.template_id;

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUserV2({ inputprincipalId: principalId, headers: {},tokenType:'accountadmin2', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId });
    
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(403);
    expect(coverpageByPrincipalResp.response.text, "error code is wrong").to.contain('FORBIDDEN');
    expect(coverpageByPrincipalResp.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to PRINCIPAL');
  });

  it('C67443 >  Validate Error response when pass different account Principal ID Requestor is user', async function () {
    this.test.testRailIds = ['67443'];

    // GIVEN
    const principalId2 = config.get('coverpage.principal_2_principal_id');
    const principalTemplateResp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId2)) });
    principalTemplateId = principalTemplateResp.body.template_id;

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUserV2({ inputprincipalId: principalId2, headers: {},tokenType:'principal1', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId });
    
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(403);
    expect(coverpageByPrincipalResp.response.text, "error code is wrong").to.contain('FORBIDDEN');
    expect(coverpageByPrincipalResp.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to PRINCIPAL');
  });

  it('C67057 >  Validate Successful response when pass Principal ID Requestor is Tenant admin and getting all orphaned coverpages', async function () {
    this.test.testRailIds = ['67057'];

    // GIVEN
    const principalId2 = config.get('coverpage.principle_template_owner_id');
    const principalTemplateResp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId2)) });
    principalTemplateId = principalTemplateResp.body.template_id;

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getAllTemplateForUserV2({ inputprincipalId: principalId2, headers: {},tokenType:'tenant', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId });
    const jsonPayload = JSON.parse(JSON.stringify(coverpageByPrincipalResp.body))
    const isOrphan = await coverPageApi.isOrphanPresent(jsonPayload);

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(200);
    expect(isOrphan,'Not find the orphan template in the response').to.equal(true);
   
  });

  it('C67055 > Validate Successful response when pass Principal ID Requestor is User and getting all orphaned coverpages', async function () {
    this.test.testRailIds = ['67055'];

    // GIVEN
    const principalId2 = config.get('coverpage.principle_template_owner_id');
    const principalId3 = config.get('coverpage.principal_1_principal_id');
    const principalTemplateResp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId2)) });
    principalTemplateId = principalTemplateResp.body.template_id;
    const principalTemplateResp2 = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId3)) });
    const principalTemplateId3 = principalTemplateResp2.body.template_id;

    // WHEN
    await coverPageApi.assignTemplateToUser({ inputTemplateId: principalTemplateId, inputPrincipleId: principalId3 });
    const coverpageByPrincipalResp = await coverPageApi.getAllTemplateForUserV2({ inputprincipalId: principalId3, headers: {},tokenType:'principal1', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId3 });
    const jsonPayload = JSON.parse(JSON.stringify(coverpageByPrincipalResp.body))
    const isOrphan = await coverPageApi.isOrphanPresent(jsonPayload);

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(200);
    expect(isOrphan,'Not find the orphan template in the response').to.equal(true);
   
  });

  it('C67056 >  Validate Successful response when pass Principal ID Requestor is Account admin and getting all orphaned coverpages', async function () {
    this.test.testRailIds = ['67056'];

    // GIVEN
    const principalId2 = config.get('coverpage.principle_template_owner_id');
    const principalTemplateResp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId2)) });
    principalTemplateId = principalTemplateResp.body.template_id;

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getAllTemplateForUserV2({ inputprincipalId: principalId2, headers: {},tokenType:'accountadmin1', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId });
    const jsonPayload = JSON.parse(JSON.stringify(coverpageByPrincipalResp.body))
    const isOrphan = await coverPageApi.isOrphanPresent(jsonPayload);

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(200);
    expect(isOrphan,'Not find the orphan template in the response').to.equal(true);
   
  });

  it('C54648 > Validate Success response when Principal ID doesnt belong to same Account', async function () {
    this.test.testRailIds = ['54648'];

    // GIVEN
    const principalId2 = config.get('coverpage.principal_2_principal_id');
    const principalTemplateResp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId2)) });
    principalTemplateId = principalTemplateResp.body.template_id;

    // WHEN
    const coverpageByPrincipalResp = await coverPageApi.getTemplateForUserV2({ inputprincipalId: principalId2, headers: {},tokenType:'tenant', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: principalTemplateId });
    
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByPrincipalResp) });
    this.test.response = coverpageByPrincipalResp;
    expect(coverpageByPrincipalResp.status).to.equal(200);
    expect(coverpageByPrincipalResp.text.templates[0].template_type).to.equal('PRINCIPAL');
    expect(coverpageByPrincipalResp.text.templates[0].owner_id).to.equal(principalId2);
  });

});