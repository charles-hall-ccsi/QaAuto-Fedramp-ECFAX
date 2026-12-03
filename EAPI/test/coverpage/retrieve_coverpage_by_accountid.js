// utils:
const { obfuscateSensitiveData } = require('../../helpers/utils');
const { expect, addContext, config, faker } = require('../../helpers/common_libs');

const { generateCoverpagePayload } = require('../../helpers/data/coverpagePayloadGenerator');

const successSchema = require('../../schemas/retriveCoverpagebyPrincipalId');
const errorSchema = require('../../schemas/errors');

// APIs:
const CoverPageApi = require('../../helpers/services/coverPageApi');

const coverPageApi = new CoverPageApi();

const FAX_USER = config.get('account_details');
const DEFAULT_PAGE_SIZE = config.get('account_details.default_page_size');

describe('GET /coverpages/template/account/{accountId} @coverpage', async () => {
  const endpoint = 'GET  /coverpages/template/account/{accountId}';
  let accountId;

  before( async() => {
    accountId = FAX_USER.account_id.toString();
  })

  context('need account level coverpage template', async () => {
    let templateId; let templateName

    before('create coverpages', async () => {
      const resp = await coverPageApi.createTemplate({
        payload: JSON.stringify(generateCoverpagePayload({
          templateType: 'ACCOUNT',
          templateOwnerId: accountId
        }))
      });
      templateId = resp.body.template_id;
      templateName = resp.body.template_name;
    });

    after('Remove coverpages', async () => {
      await coverPageApi.deleteCoverPageTemplate({
        inputTemplateId: templateId
      });
    });

    it('C54656 >  Validate Successful response having valid Account ID @sanity', async function() {
      this.test.testRailIds = ['54656'];

      // WHEN
      const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
        inputAccountId: accountId,
        querystringParam: false
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
      this.test.response = coverpageByAccountResp;
      expect(coverpageByAccountResp.status).to.equal(200);
      expect(coverpageByAccountResp.headers['x-correlation-id']).to.be.a.uuid();
      expect(coverpageByAccountResp.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(coverpageByAccountResp.body.paging.page_size).to.equal(DEFAULT_PAGE_SIZE);
      expect(coverpageByAccountResp.body.paging.number_of_elements).lessThan(DEFAULT_PAGE_SIZE+1);

      const template = coverpageByAccountResp.body.templates.find(element => element.template_id === templateId)
      expect(template.template_name).to.equal(templateName);
      expect(template.template_type).to.equal('ACCOUNT');
      expect(template.original_file_type).to.equal('rtf');
      expect(template.owner_id).to.equal(accountId);
      expect(template.primary_tenant_id).to.equal(FAX_USER.tenant_id);
    });

    it('C58355 >  Validate Successful response with given Correlation id', async function () {
      this.test.testRailIds = ['58355'];

      // GIVEN
      const correlationId = faker.random.uuid()

      // WHEN
      const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
        inputAccountId: accountId,
        querystringParam: false,
        headers: { 'x-correlation-id': correlationId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
      this.test.response = coverpageByAccountResp;
      expect(coverpageByAccountResp.status).to.equal(200);
      expect(coverpageByAccountResp.header['x-correlation-id']).to.be.a.uuid();
      expect(coverpageByAccountResp.header['x-correlation-id']).to.equal(correlationId);
    });

    it('C58357 > Validate Successful response with transaction id provided', async function () {
      this.test.testRailIds = ['58357'];

      // GIVEN
      const transactionId = faker.random.uuid()

      // WHEN
      const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
        inputAccountId: accountId,
        querystringParam: false,
        headers: { 'transaction-id': transactionId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
      this.test.response = coverpageByAccountResp;
      expect(coverpageByAccountResp.status).to.equal(200);
      expect(coverpageByAccountResp.header['transaction-id']).to.be.a.uuid();
      expect(coverpageByAccountResp.header['transaction-id']).to.equal(transactionId);
    });

    context('Search Criteria tests (query parameters)', () => {
      it(' > Validate Successful response when page size is passed in query param (less than default page size value)', async function() {
        this.test.testRailIds = [''];

        // GIVEN
        const pageSize = faker.random.number({ min: 1, max: 99 })

        // WHEN
        const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
          inputAccountId: accountId,
          querystringParam: false,
          parameters: { page_size: pageSize }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
        this.test.response = coverpageByAccountResp;
        expect(coverpageByAccountResp.status).to.equal(200);
        expect(coverpageByAccountResp.headers['x-correlation-id']).to.be.a.uuid();
        expect(coverpageByAccountResp.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(coverpageByAccountResp.body.paging.page_size).to.equal(pageSize);
        expect(coverpageByAccountResp.body.paging.number_of_elements).lessThan(pageSize+1);

        const template = coverpageByAccountResp.body.templates.find(element => element.template_id === templateId)
        expect(template.template_name).to.equal(templateName);
        expect(template.template_type).to.equal('ACCOUNT');
        expect(template.original_file_type).to.equal('rtf');
        expect(template.owner_id).to.equal(accountId);
        expect(template.primary_tenant_id).to.equal(FAX_USER.tenant_id);
      });

      it(' > Validate Successful response when page size is passed in query param (more than default page size value)', async function() {
        this.test.testRailIds = [''];

        // GIVEN
        const pageSize = faker.random.number({ min: 101, max: 500 })

        // WHEN
        const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
          inputAccountId: accountId,
          querystringParam: false,
          parameters: { page_size: pageSize }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
        this.test.response = coverpageByAccountResp;
        expect(coverpageByAccountResp.status).to.equal(200);
        expect(coverpageByAccountResp.headers['x-correlation-id']).to.be.a.uuid();
        expect(coverpageByAccountResp.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
        expect(coverpageByAccountResp.body.paging.page_size).to.equal(pageSize);
        expect(coverpageByAccountResp.body.paging.number_of_elements).lessThan(pageSize+1);

        const template = coverpageByAccountResp.body.templates.find(element => element.template_id === templateId)
        expect(template.template_name).to.equal(templateName);
        expect(template.template_type).to.equal('ACCOUNT');
        expect(template.original_file_type).to.equal('rtf');
        expect(template.owner_id).to.equal(accountId);
        expect(template.primary_tenant_id).to.equal(FAX_USER.tenant_id);
      });
    })

    // TODO: create sub-account
    it('C58244 > Recursive parameter case insensitive > Successful response', async function () {
      this.test.testRailIds = ['58244'];

      // GIVEN
      const queryParam = 'TRUE';

      // WHEN
      const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
        inputAccountId: accountId,
        querystringParam: queryParam
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
      this.test.response = coverpageByAccountResp;
      expect(coverpageByAccountResp.status).to.equal(200);
      expect(coverpageByAccountResp.headers['x-correlation-id']).to.be.a.uuid();
      expect(coverpageByAccountResp.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);

      const template = coverpageByAccountResp.body.templates.find(element => element.template_id === templateId)
      expect(template.template_name).to.equal(templateName);
      expect(template.template_type).to.equal('ACCOUNT');
      expect(template.original_file_type).to.equal('rtf');
      expect(template.owner_id).to.equal(accountId);
      expect(template.primary_tenant_id).to.equal(FAX_USER.tenant_id);
    });

    it('C54657 > Validate Error Response if Account ID is non-existing', async function () {
      this.test.testRailIds = ['54657'];

      // GIVEN
      const nonExistingAccountId = faker.random.uuid();
      const expectedError = [{
        error_code: 'FORBIDDEN',
        element_name: 'ACCOUNT',
        developer_message: `Authenticated user does not have access to ACCOUNT with id [${nonExistingAccountId}] `,
        user_message: `Forbidden Subject.`
      }];

      // WHEN
      const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
        inputAccountId: nonExistingAccountId,
        querystringParam: false,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
      this.test.response = coverpageByAccountResp;
      expect(coverpageByAccountResp.status).to.equal(403);
      expect(coverpageByAccountResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(coverpageByAccountResp.response.body.errors).to.deep.equal(expectedError);
    });

    it('C54657 >  Validate Error Response if Account ID is invalid', async function () {
      this.test.testRailIds = ['54657'];

      // GIVEN
      const invalidAccountId = '123456789';
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: 'account_id',
        developer_message: `account_id value [${invalidAccountId}] is invalid`,
        user_message: `account_id value [${invalidAccountId}] is invalid`
      }];

      // WHEN
      const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
        inputAccountId: invalidAccountId,
        querystringParam: false,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
      this.test.response = coverpageByAccountResp;
      expect(coverpageByAccountResp.status).to.equal(400);
      expect(coverpageByAccountResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(coverpageByAccountResp.response.body.errors).to.deep.equal(expectedError);
    });

    it('C58245 > Recursive parameter invalid value', async function () {
      this.test.testRailIds = ['58245'];

      // GIVEN
      const queryParameter = 'JUNK'
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: 'recursive',
        developer_message: `recursive value [${queryParameter}] is invalid`,
        user_message: `recursive value [${queryParameter}] is invalid`
      }];

      // WHEN
      const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
        inputAccountId: accountId,
        querystringParam: queryParameter,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
      this.test.response = coverpageByAccountResp;
      expect(coverpageByAccountResp.status).to.equal(400);
      expect(coverpageByAccountResp.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(coverpageByAccountResp.response.body.errors).to.deep.equal(expectedError);
    });

    it('C58356 > Validate error response if passing invalid token', async function () {
      this.test.testRailIds = ['58356'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: `Authentication token is missing or invalid.`
      }];

      // WHEN
      const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
        inputAccountId: accountId,
        authorized: false,
        headers: { Authorization: `Bearer invalidToken` },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
      this.test.response = coverpageByAccountResp;
      expect(coverpageByAccountResp.status).to.equal(401);
      expect(coverpageByAccountResp.response.header['x-correlation-id']).to.be.a.uuid();
      expect(coverpageByAccountResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(coverpageByAccountResp.response.body.errors).to.deep.equal(expectedError);
    });

    it('C58354 > Validate error response if not passing token', async function () {
      this.test.testRailIds = ['58354'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: `Authentication token is missing or invalid.`
      }];

      // WHEN
      const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
        inputAccountId: accountId,
        authorized: false,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
      this.test.response = coverpageByAccountResp;
      expect(coverpageByAccountResp.status).to.equal(401);
      expect(coverpageByAccountResp.response.header['x-correlation-id']).to.be.a.uuid();
      expect(coverpageByAccountResp.response.body, 'Response body is not as expected').to.be.jsonSchema(errorSchema);
      expect(coverpageByAccountResp.response.body.errors).to.deep.equal(expectedError);
    });

    // todo: create sub-account
    it('C58242 >  Validate Successful retrieval of all the templates', async function () {
      this.test.testRailIds = ['58242'];

      // WHEN
      const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
        inputAccountId: accountId,
        querystringParam: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
      this.test.response = coverpageByAccountResp;
      expect(coverpageByAccountResp.status).to.equal(200);
      expect(coverpageByAccountResp.body.templates[0].template_type).to.equal('ACCOUNT');
      expect(coverpageByAccountResp.body.templates.length).to.be.greaterThan(0);
    });

    // todo: create sub-account
    it('C58243 >  Validate Successful retrieval only parent account templates', async function () {
      this.test.testRailIds = ['58243'];

      // WHEN
      const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
        inputAccountId: accountId,
        querystringParam: false
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
      this.test.response = coverpageByAccountResp;
      expect(coverpageByAccountResp.status).to.equal(200);
      expect(coverpageByAccountResp.headers['x-correlation-id']).to.be.a.uuid();
      expect(coverpageByAccountResp.body.templates[0].template_type).to.equal('ACCOUNT');
      expect(coverpageByAccountResp.body.templates[0].owner_id).to.equal(accountId);
      expect(coverpageByAccountResp.body.templates[0].template_id).to.equal(templateId);
    });
  })

  it('C54659 >  Validate Successful response when no coverpages associated with account', async function () {
    this.test.testRailIds = ['54659'];

    // WHEN
    const coverpageByAccountResp = await coverPageApi.getTemplateForAccount({
      inputAccountId: accountId,
      querystringParam: false
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
    this.test.response = coverpageByAccountResp;
    expect(coverpageByAccountResp.status).to.equal(200);
    expect(coverpageByAccountResp.headers['x-correlation-id']).to.be.a.uuid();
    expect(coverpageByAccountResp.body.count).to.equal(0);
    expect(coverpageByAccountResp.body.templates).to.have.length(0);
  });
});

describe('GET /coverpages/template/account/{accountId} @cvpage_enh', async () => {
  let tenantTemplateId;
  let accountTemplateId;
  const isTenatCoverpageDeleted = false;
  const endpoint = 'GET  /coverpages/template/account/{accountId}';
  const principalId = config.get('coverpage.principle_template_owner_id');

  before('create coverpages', async () => {
    const resp = await coverPageApi.createTemplate({ payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'PRINCIPAL', principalId)) });
    tenantTemplateId = resp.body.template_id;
  });

  after('Remove coverpages', async () => {
    if (!isTenatCoverpageDeleted)
      await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: tenantTemplateId, headers: {}, allowErrors: true });
  });

  it('C66986 >  Validate Successful response having valid Account ID and requestor is account admin', async function () {
    this.test.testRailIds = ['66986'];

    // GIVEN
    const accountId = config.get('coverpage.account_template_owner_id');
    const accountTemplateResp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', accountId)),
    });
    accountTemplateId = accountTemplateResp.body.template_id;

    // WHEN
    const coverpageByAccountResp = await coverPageApi.getTemplateForAccountV2({ inputAccountId: accountId, querystringParam: false, headers: {},tokenType:'accountadmin1', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: accountTemplateId, headers: {}, allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
    this.test.response = coverpageByAccountResp;
    expect(coverpageByAccountResp.status).to.equal(200);
    expect(coverpageByAccountResp.body.templates[0].template_type).to.equal('ACCOUNT');
    expect(coverpageByAccountResp.body.templates[0].owner_id).to.equal(accountId);
  });

  it('C67444 > Validate Error response having valid Account ID and requestor is different account admin', async function () {
    this.test.testRailIds = ['67444'];

    // GIVEN
    const accountId = config.get('coverpage.account_template_owner_id');
    const accountTemplateResp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', accountId)),
    });
    accountTemplateId = accountTemplateResp.body.template_id;

    // WHEN
    const coverpageByAccountResp = await coverPageApi.getTemplateForAccountV2({ inputAccountId: accountId, querystringParam: false, headers: {},tokenType:'accountadmin2', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: accountTemplateId, headers: {}, allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
    this.test.response = coverpageByAccountResp;
    expect(coverpageByAccountResp.status).to.equal(403);
    expect(coverpageByAccountResp.response.text, "user_message is wrong").to.contain('Forbidden Subject');
    expect(coverpageByAccountResp.response.text, "developer_message is wrong").to.contain('Authenticated user does not have access to ACCOUNT');
  });

  it('C66987 > Validate Successful response having valid Account ID and requestor is user', async function () {
    this.test.testRailIds = ['66987'];

    // GIVEN
    const accountId = config.get('coverpage.principal_1_account_id');
    const accountTemplateResp = await coverPageApi.createTemplate({
      payload: JSON.stringify(generateCoverpagePayload('Coverpage', 'ACCOUNT', accountId)),
    });
    accountTemplateId = accountTemplateResp.body.template_id;

    // WHEN
    const coverpageByAccountResp = await coverPageApi.getTemplateForAccountV2({ inputAccountId: accountId, querystringParam: false, headers: {},tokenType:'principal1', allowErrors: true });
    await coverPageApi.deleteCoverPageTemplate({ inputTemplateId: accountTemplateId, headers: {}, allowErrors: true });
    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(coverpageByAccountResp) });
    this.test.response = coverpageByAccountResp;
    expect(coverpageByAccountResp.status).to.equal(200);
    expect(coverpageByAccountResp.body.templates[0].template_type).to.equal('ACCOUNT');
    expect(coverpageByAccountResp.body.templates[0].owner_id).to.equal(accountId);
  });
});
