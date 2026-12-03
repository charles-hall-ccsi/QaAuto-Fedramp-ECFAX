// const IdentityAPI = require('../../../helpers/apis/Identity/1.1');
const AcsAPI = require('../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker, lodash: { sample }, config } = require('../../../helpers/common_libs');
const { obfuscateSensitiveData, skip } = require('../../../helpers/utils');
const getAccountResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}/GET');
const getAccountAttributesResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.attributes/GET');
const getAccountPrincipalsResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.principals/GET');
const getAccountsByNameResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/accounts.byname.{account_name}/GET');
const getAccountSubscriptionsResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.subscriptions/GET');
const getAccountLineageResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.lineage/GET');
const getPrincipalByIdResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/principals.byid.{principal_id}/GET');
const getPrincipalByEmailResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/principals.byemail.{email_address}/GET');
const getPrincipalsResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/principals/GET');
const getPrincipalSubscriptionsResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/principals.{principal_id}.subscriptions/GET');
const getSubscriptionResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}/GET');
const getSubscriptionNotificationEmailsResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.notification_emails/GET');
const getSubscriptionPrincipalsResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.principals/GET');
const getSubscriptionByFaxNumberResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.fax_inbound.{fax_number}/GET');
const getSubscriptionAttributesResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.{subscription_id}.attributes/GET');
const getSubscriptionByServicekeyResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/subscriptions.byservicekey.{servicekey}/GET');
const getFaxnumberByAreacodeResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/faxnumbers.by_areacode.{area_code}/GET');
const getFaxnumberByTenantIdResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/faxnumbers/GET');
const getFaxnumberByDidResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/faxnumbers.by_did.{did_number}/GET');
const getFaxnumberByIdResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/faxnumbers.{faxnumber_id}/GET');
const getTenantResponseSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/tenants.{tenant_id}/GET');

const acsAPI = new AcsAPI();
// const identityAPI = new IdentityAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let tenantId
let DEFAULT_TENANT_ID
let DEFAULT_ROOT_ACCOUNT_ID
let faxNumber
let accountId
let principalId
let inboundSubscriptionId
let outboundSubscriptionId

describe('ACS API PROD', () => {

  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id')
    DEFAULT_TENANT_ID = config.get('account_details.tenant_id');
    DEFAULT_ROOT_ACCOUNT_ID = config.get('account_details.tenant_id');
    faxNumber = config.get('account_details.did');
    accountId = config.get('account_details.account_id');
    principalId = config.get('account_details.principal_id');
    inboundSubscriptionId = config.get('account_details.inbound_subscription_id');
    outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
  })

  context(`Retrieve an account by its Id`, () => {
    const endpoint = 'GET /accounts/{account_id}';

    it('C54423: when provide existing/valid account_id @prod ', async function one() {
      this.test.testRailIds = ['54423'];

      // WHEN
      const response = await acsAPI.getAccount({
        accountId: config.get('account_details.account_id')
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getAccountResponseSchema);
      expect(response.body, `"${endpoint}" response body data issue`).to.include({
        account_id: accountId
      });
    });

    it('C54553: when pass not existing account_id (random UUID) @prod', async function two() {
      this.test.testRailIds = ['54553'];
      // GIVEN
      const notExistingAccountId = faker.string.uuid();

      // WHEN
      const response = await acsAPI.getAccount({
        accountId: notExistingAccountId,
        allowErrors: true
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response, `"${endpoint}" response is not an Error`).to.be.an('error');
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(404);
      expect(response.response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      // eslint-disable-next-line no-unused-expressions
      expect(response.response.body, 'Response.body issue').to.be.empty;
    });
  });

  context(`List all child accounts of the supplied account`, () => {
    const endpoint = 'GET /accounts/{account_id}/subaccounts';
    // let rootAccountId;

    // before('get root account ID', async () => {
    //  const getTenantResponse = await acsAPI.getTenant({ tenantId });
    //  rootAccountId = getTenantResponse.body.root_account_id;
    // });

    it('C63430: should return only ACTIVE sub-accounts with a basic info by default @prod ', async function three() {
      this.test.testRailIds = ['63430'];
      // WHEN
      const response = await acsAPI.getAccountSubaccounts({
        accountId: DEFAULT_ROOT_ACCOUNT_ID,
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body data issue`).to.contain.keys('account_id', 'name', 'status', 'subaccounts');
      expect(response.body.status, `"${endpoint}" response body data issue`).to.equal('ACTIVE');
      expect(response.body.subaccounts, `"${endpoint}" response body data issue`)
        .to.be.an('array')
        .to.have.lengthOf.at.least(1);
      response.body.subaccounts.forEach((subaccount) => {
        expect(subaccount, `"${endpoint}" response body subaccount is missing required property`).to.have.property('account_id');
        expect(subaccount, `"${endpoint}" response body subaccount is missing required property`).to.have.property('name');
        expect(subaccount, `"${endpoint}" response body subaccount is missing required property`).to.have.property('status');
        expect(subaccount.status, `"${endpoint}" response body data issue`).to.equal('ACTIVE');
      });
    });

    it('C54555: Should return only ACTIVE sub-accounts with a full info when provide "include_account_info=true" @prod', async function four() {
      this.test.testRailIds = ['54555'];
      // WHEN
      const response = await acsAPI.getAccountSubaccounts({
        accountId: DEFAULT_ROOT_ACCOUNT_ID,
        includeAccountInfo: true
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body data issue`).to.have.keys('account_id', 'tenant_id', 'name', 'status', 'number_of_assigned_users', 'subaccounts', 'attributes', 'created_ts', 'updated_ts');
      expect(response.body.status, `"${endpoint}" response body data issue`).to.equal('ACTIVE');
      expect(response.body.attributes, `"${endpoint}" response body data issue`).to.be.an('object');
      expect(response.body.subaccounts, `"${endpoint}" response body data issue`).to.be.an('array').to.have.lengthOf.at.least(1);
      response.body.subaccounts.forEach(subaccount => {
        expect(subaccount, `"${endpoint}" response body subaccount is missing required property`).to.have.property('account_id');
        expect(subaccount, `"${endpoint}" response body subaccount is missing required property`).to.have.property('tenant_id');
        expect(subaccount, `"${endpoint}" response body subaccount is missing required property`).to.have.property('name');
        expect(subaccount, `"${endpoint}" response body subaccount is missing required property`).to.have.property('status');
        expect(subaccount, `"${endpoint}" response body subaccount is missing required property`).to.have.property('number_of_assigned_users');
        expect(subaccount, `"${endpoint}" response body subaccount is missing required property`).to.have.property('attributes');
        expect(subaccount.status, `"${endpoint}" response body data issue`).to.equal('ACTIVE');
      });
    });
  });

  context(`List an account's generic attributes`, () => {
    const endpoint = 'GET /accounts/{account_id}/attributes';
    it(`C54578: should retrieve a list of an account's generic attributes @prod`, async function five() {
      this.test.testRailIds = ['54578'];
      // WHEN
      const response = await acsAPI.getAccountAttributes({
        accountId: config.get('account_details.account_id')
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getAccountAttributesResponseSchema);
      expect(response.body, `"${endpoint}" response body does NOT include "create_outbound_subs" generic attribute`).to.containSubset([
        { name: 'create_outbound_subs', type: 'BOOLEAN', is_mutable: true }
      ]);
      expect(response.body, `"${endpoint}" response body does NOT include "billing_code" generic attribute`).to.containSubset([
        { name: 'billing_code', type: 'STRING', is_mutable: true }
      ]);
      expect(response.body, `"${endpoint}" response body does NOT include "org_level" generic attribute`).to.containSubset([
        { name: 'org_level', type: 'STRING', is_mutable: true }
      ]);
    });
  });

  context(`List principals associated with an account`, () => {
    const endpoint = 'GET /accounts/{account_id}/principals';
    it(`C54558: should retrieve a list of principals associated with provided account_id @prod`, async function six() {
      this.test.testRailIds = ['54558'];

      // WHEN
      const response = await acsAPI.getAccountPrincipals({
        accountId,
        page: 0,
        size: 100
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getAccountPrincipalsResponseSchema);
      
      // Check if principal is associated with the account
      if (!response.body || response.body.length === 0) {
        skip(this, `No principals are associated with account ${accountId}. The test principal may need to be assigned to this account in the preprod environment.`);
      }
      
      expect(response.body, `"${endpoint}" response body data issue`).to.containSubset([
        { principal_id: principalId }
      ]);
    });
  });

  context(`List accounts by name`, () => {
    const endpoint = 'GET /accounts/byname/{account_name}';
    it('C57901: should retrieve accounts which name matches provided "account_name" value @prod', async function seven() {
      this.test.testRailIds = ['57901'];
      const getAccountByIdResponse = await acsDbCrudAPI.getAccountById({ accountId });
      const account = getAccountByIdResponse.body;
      // WHEN
      const response = await acsAPI.getAccountsByName({
        searchText: account.name
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getAccountsByNameResponseSchema);
      expect(response.body, `"${endpoint}" response body issue`).to.containSubset([
        { name: account.name }
      ]);
    });
  });

  context(`List all subscriptions owned by an account`, () => {
    const endpoint = 'GET /accounts/{account_id}/subscriptions';
    it('C57997: should retrieve all subscriptions owned by an account @prod, ', async function eight() {
      this.test.testRailIds = ['57997'];

      // WHEN
      const response = await acsAPI.getAccountSubscriptions({
        accountId,
        // hack to retrieve all the subscriptions instead of first 25 (default value)
        size: 1000
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getAccountSubscriptionsResponseSchema);
      expect(response.body, `"${endpoint}" response body issue`).to.containSubset([
        { subscription_id: inboundSubscriptionId }
      ]);
    });
  });

  context(`Retrieve an account's lineage`, () => {
    const endpoint = 'GET /accounts/{account_id}/lineage';
    it(`C62430: should retrieve an account's lineage @prod`, async function nine() {
      this.test.testRailIds = ['62430'];

      const getAccountByIdResponse = await acsDbCrudAPI.getAccountById({ accountId });
      const account = getAccountByIdResponse.body;

      // WHEN
      const response = await acsAPI.getAccountLineage({
        accountId
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getAccountLineageResponseSchema);
      expect(response.body.fqdn, `"${endpoint}" response body "fqdn" data issue`).to.endsWith(`${account.name}`);
      expect(response.body.lineage, `"${endpoint}" response body "lineage" data issue`).to.include({name: account.name});
      expect(response.body.lineage, `"${endpoint}" response body "lineage" data issue`).to.have.property('org_level');
      // expect(response.body.lineage, `"${endpoint}" response body "lineage" data issue`).to.have.property('parent');
    });
  });

  context(`Retrieve a complete principal by its ID`, () => {
    const endpoint = 'GET /principals/byid/{principal_id}';
    it(`C54388: should retrieve a principal entity along with related accounts/subscriptions @prod`, async function ten() {
      this.test.testRailIds = ['54388'];
      const getPrincipalByIdResponse = await acsDbCrudAPI.getPrincipalById({ principalId });
      const principal = getPrincipalByIdResponse.body;
      // WHEN
      const response = await acsAPI.getPrincipalById({
        principalId
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getPrincipalByIdResponseSchema);
      expect(response.body, `"${endpoint}" response body data issue`).to.include({
        principal_id: principalId,
        principal_type: 'USER',
        email_address: principal.email_address
      });
      expect(response.body.accounts, `"${endpoint}" response body "accounts" issue`).to.containSubset([
        { account_id: accountId }
      ]);
      expect(response.body.subscriptions, `"${endpoint}" response body "subscriptions" issue`).to.containSubset([
        { subscription_id: inboundSubscriptionId, account_id: accountId }
      ]);
    });
  });

  context(`Retrieve a complete principal by its email address`, () => {
    const endpoint = 'GET /principals/byemail/{email_address}';
    it(`C54391: should retrieve a principal entity along with related accounts/subscriptions @prod`, async function eleven() {
      this.test.testRailIds = ['54391'];

      const getPrincipalByIdResponse = await acsDbCrudAPI.getPrincipalById({ principalId });
      const principal = getPrincipalByIdResponse.body;

      // WHEN
      const response = await acsAPI.getPrincipalByEmailAddress({
        emailAddress: principal.email_address
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getPrincipalByEmailResponseSchema);
      expect(response.body, `"${endpoint}" response body data issue`).to.include({
        principal_id: principalId,
        principal_type: 'USER',
        email_address: principal.email_address
      });
      expect(response.body.accounts, `"${endpoint}" response body "accounts" issue`).to.containSubset([
        { account_id: accountId }
      ]);
      expect(response.body.subscriptions, `"${endpoint}" response body "subscriptions" issue`).to.containSubset([
        { subscription_id: inboundSubscriptionId, account_id: accountId }
      ]);
    });
  });

  context(`Retrieve a list of ACS principals`, () => {
    const endpoint = 'GET /principals';
    it(`C62777: when not provide any query parameters @prod`, async function twelve() {
      this.test.testRailIds = ['62777'];

      // GIVEN


      // WHEN
      const response = await acsAPI.getPrincipals({ tenantId });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getPrincipalsResponseSchema);
    });

    it(`C62778: when provide only "name" query parameter @prod`, async function thirteen() {
      this.test.testRailIds = ['62778'];

      const getPrincipalByIdResponse = await acsDbCrudAPI.getPrincipalById({ principalId });
      const principal = getPrincipalByIdResponse.body;

      // WHEN
      const response = await acsAPI.getPrincipals({
        name: principal.name,
        tenantId
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getPrincipalsResponseSchema);
      expect(response.body, `"${endpoint}" response body data issue`).to.have.lengthOf.at.least(1);
      expect(response.body, `"${endpoint}" response body data issue`).to.containSubset([
        { principal_id: principalId }
      ]);
      response.body.forEach(principalObject => {
        expect(principalObject.name.toLowerCase(), `"${endpoint}" returned principal with not expected name`).to.include(principal.name.toLowerCase());
      });
    });

    it(`C62791: should support pagination @prod`, async function fourteen() {
      this.test.testRailIds = ['62791'];

      // GIVEN
      const firstPageIndex = '0';
      const size = 2;

      // WHEN
      const response1 = await acsAPI.getPrincipals({
        page: firstPageIndex,
        size,
        tenantId
      });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" The first call response (when "page"=${firstPageIndex} and "size"=${size})`,
        value: response1.body
      }];

      // THEN
      expect(response1.body, 'The first call response data issue').to.have.lengthOf(size);

      // WHEN
      const response2 = await acsAPI.getPrincipals({
        page: firstPageIndex + 1,
        size,
        tenantId
      });
      this.test.capturedDataObjects.push({
        name: `"${endpoint}" The second call response (when "page"=${firstPageIndex + 1} and "size"=${size})`,
        value: response2.body
      });

      // THEN
      expect(response2.body, 'The second call response data issue').to.have.lengthOf(size);

      // WHEN
      const response3 = await acsAPI.getPrincipals({
        size: size * 2,
        tenantId
      });
      this.test.capturedDataObjects.push({
        name: `"${endpoint}" The third call response (when "page" is not specified and "size"=${size * 2})`,
        value: response3.body
      });

      // THEN
      expect(response3.body, 'The third call response data issue').to.have.lengthOf(size * 2);

      expect(response3.body, 'The principals that were returned in the third call are different than the principals returned in the first two calls.')
        .to.containSubset([
          ...response1.body,
          ...response2.body
        ]);
    });
  });

  context(`Retrieve a principal's subscriptions`, () => {
    const endpoint = 'GET /principals/{principal_id}/subscriptions';
    it(`C63316: when provide "principal_id" that is assigned to some subscriptions @prod`, async function fifteen() {
      this.test.testRailIds = ['63316'];

      // WHEN
      const response = await acsAPI.getPrincipalSubscriptions({
        principalId
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getPrincipalSubscriptionsResponseSchema);
      expect(response.body, `"${endpoint}" response body data issue`).to.have.lengthOf.at.least(1);
      expect(response.body, `"${endpoint}" response body data issue`).to.containSubset([
        { subscription_id: inboundSubscriptionId }
      ]);
    });
  });

  context(`Retrieve a subscription by its ID`, () => {
    const endpoint = 'GET /subscriptions/{subscription_id}';
    it('C54560: when provide existent/valid subscription_id @prod', async function sixteen() {
      this.test.testRailIds = ['54560'];

      // WHEN
      const response = await acsAPI.getSubscription({
        subscriptionId: inboundSubscriptionId
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getSubscriptionResponseSchema);
      expect(response.body, `"${endpoint}" response body data issue`).to.include({
        subscription_id: inboundSubscriptionId
      });
    });
  });

  context(`List all notification email addresses for a subscription`, () => {
    const endpoint = 'GET /subscriptions/{subscription_id}/notification_emails';
    it('C54564: Should retrieve a list of all notification email addresses for given subscription_id @prod ', async function seventeen() {
      this.test.testRailIds = ['54564'];

      const getInboundSubscriptionByIdResponse = await acsDbCrudAPI.getSubscriptionById({ subscriptionId: inboundSubscriptionId });
      const inboundSubscription = getInboundSubscriptionByIdResponse.body;
      const getOutboundSubscriptionByIdResponse = await acsDbCrudAPI.getSubscriptionById({ subscriptionId: outboundSubscriptionId });
      const outboundSubscription = getOutboundSubscriptionByIdResponse.body;
      // GIVEN
      // decide what subscription to use
      const inboundSubscriptionEmailNotificationsEnabled = inboundSubscription.attributes.email_notifications_enabled;
      const outboundSubscriptionEmailNotificationsEnabled = outboundSubscription.attributes.email_notifications_enabled;
      let subscription;
      if (inboundSubscriptionEmailNotificationsEnabled) {
        subscription = inboundSubscription;
      } else if (outboundSubscriptionEmailNotificationsEnabled) {
        subscription = outboundSubscription;
      } else {
        skip(this, `Email notifications are disabled for both INBOUND (${inboundSubscriptionId}) and OUTBOUND (${outboundSubscriptionId})`);
      }
      // get external email addresses:
      const externalEmailAddresses = subscription.attributes.external_email_addresses;
      // get email addresses of assigned principals:
      const assignedPrincipalsEmailAddresses = [];
      const { body: subscriptionPrincipals } = await acsAPI.getSubscriptionPrincipals({
        subscriptionId: subscription.subscription_id
      });
      for (const subscriptionPrincipal of subscriptionPrincipals) {
        // eslint-disable-next-line no-await-in-loop
        const { body: principalObject } = await acsAPI.getPrincipalById({
          principalId: subscriptionPrincipal.principal_id
        });
        if (principalObject.email_address && principalObject.attributes.notifications_enabled) {
          assignedPrincipalsEmailAddresses.push(principalObject.email_address);
        }
      }

      // WHEN
      const response = await acsAPI.getSubscriptionNotificationEmails({
        subscriptionId: subscription.subscription_id
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getSubscriptionNotificationEmailsResponseSchema);
      expect(response.body.emails, `"${endpoint}" response body missing subscription's external email addresses`).to.containSubset(
        externalEmailAddresses
      );
      expect(response.body.emails, `"${endpoint}" response body missing some of the assigned principals email addresses`).to.containSubset(
        assignedPrincipalsEmailAddresses
      );
    });
  });

  context(`List principals that are assigned to a subscription`, () => {
    const endpoint = 'GET /subscriptions/{subscription_id}/principals';
    it('C54580: should return a list of assigned principals @prod', async function eighteen() {
      this.test.testRailIds = ['54580'];

      // WHEN
      const response = await acsAPI.getSubscriptionPrincipals({
        subscriptionId: inboundSubscriptionId
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getSubscriptionPrincipalsResponseSchema);
      expect(response.body, `"${endpoint}" response body missing principal_id: ${principalId}`).to.containSubset([
        { principal_id: principalId }
      ]);
    });
  });

  context(`Retrieve Fax_Inbound subscription info by fax number`, () => {
    const endpoint = 'GET /subscriptions/fax_inbound/{fax_number}';
    it('C54589: Should retrieve Fax_Inbound subscription info by fax_number @prod', async function nineteen() {
      this.test.testRailIds = ['54589'];

      // WHEN
      const response = await acsAPI.getSubscriptionByFaxNumber({
        faxNumber
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getSubscriptionByFaxNumberResponseSchema);
      expect(response.body, `"${endpoint}" response body data issue`).to.include({
        subscription_id: inboundSubscriptionId
      });
    });
  });

  context(`List a subscription's generic attributes`, () => {
    const endpoint = 'GET /subscriptions/{subscription_id}/attributes';
    it('C54590: Should retrieve a list of OUTBOUND subscription generic attributes @prod ', async function twenty() {
      this.test.testRailIds = ['54590'];

      // WHEN
      const response = await acsAPI.getSubscriptionAttributes({
        subscriptionId: outboundSubscriptionId
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getSubscriptionAttributesResponseSchema);
      // verify the existence of common attributes
      expect(response.body, `"${endpoint}" response body data issue (common attributes "brand")`)
        .to.containSubset([{ name: 'brand', type: 'STRING', is_mutable: false }]);
      expect(response.body, `"${endpoint}" response body data issue (common attributes "email_notifications_enabled")`)
        .to.containSubset([{ name: 'email_notifications_enabled', type: 'BOOLEAN', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (common attributes "external_email_addresses")`)
        .to.containSubset([{ name: 'external_email_addresses', type: 'STRINGLIST', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (common attributes "webhook_notifications_enabled")`)
        .to.containSubset([{ name: 'webhook_notifications_enabled', type: 'BOOLEAN', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (common attributes "webhook_data")`)
        .to.containSubset([{ name: 'webhook_data', type: 'JSON', is_mutable: true }]);
      // verify the existence of outbound attributes
      expect(response.body, `"${endpoint}" response body data issue (outbound attributes "message_priority")`)
        .to.containSubset([{ name: 'message_priority', type: 'NUMERIC', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (outbound attributes "max_retrycount_connect")`)
        .to.containSubset([{ name: 'max_retrycount_connect', type: 'NUMERIC', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (outbound attributes "max_retrycount_noconnect")`)
        .to.containSubset([{ name: 'max_retrycount_noconnect', type: 'NUMERIC', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (outbound attributes "max_retrycount_total")`)
        .to.containSubset([{ name: 'max_retrycount_total', type: 'NUMERIC', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (outbound attributes "tsid")`)
        .to.containSubset([{ name: 'tsid', type: 'STRING', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (outbound attributes "artifact_retention_days")`)
        .to.containSubset([{ name: 'artifact_retention_days', type: 'NUMERIC', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (outbound attributes "artifact_storage_enabled")`)
        .to.containSubset([{ name: 'artifact_storage_enabled', type: 'BOOLEAN', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (outbound attributes "metadata_retention_days")`)
        .to.containSubset([{ name: 'metadata_retention_days', type: 'NUMERIC', is_mutable: true }]);
    });

    it('C60877: Should retrieve the list of INBOUND subscription generic attributes @prod', async function twentyone() {
      this.test.testRailIds = ['60877'];

      // WHEN
      const response = await acsAPI.getSubscriptionAttributes({
        subscriptionId: inboundSubscriptionId
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getSubscriptionAttributesResponseSchema);
      // verify the existence of common attributes
      expect(response.body, `"${endpoint}" response body data issue (common attributes "brand")`)
        .to.containSubset([{ name: 'brand', type: 'STRING', is_mutable: false }]);
      expect(response.body, `"${endpoint}" response body data issue (common attributes "email_notifications_enabled")`)
        .to.containSubset([{ name: 'email_notifications_enabled', type: 'BOOLEAN', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (common attributes "external_email_addresses")`)
        .to.containSubset([{ name: 'external_email_addresses', type: 'STRINGLIST', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (common attributes "webhook_notifications_enabled")`)
        .to.containSubset([{ name: 'webhook_notifications_enabled', type: 'BOOLEAN', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (common attributes "webhook_data")`)
        .to.containSubset([{ name: 'webhook_data', type: 'JSON', is_mutable: true }]);
      // verify the existence of outbound attributes
      expect(response.body, `"${endpoint}" response body data issue (inbound attributes "csid")`)
        .to.containSubset([{ name: 'csid', type: 'STRING', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (inbound attributes "perform_ocr")`)
        .to.containSubset([{ name: 'perform_ocr', type: 'BOOLEAN', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (inbound attributes "ocr_output_format")`)
        .to.containSubset([{ name: 'ocr_output_format', type: 'STRING', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (inbound attributes "artifact_retention_days")`)
        .to.containSubset([{ name: 'artifact_retention_days', type: 'NUMERIC', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (inbound attributes "artifact_storage_enabled")`)
        .to.containSubset([{ name: 'artifact_storage_enabled', type: 'BOOLEAN', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (inbound attributes "metadata_retention_days")`)
        .to.containSubset([{ name: 'metadata_retention_days', type: 'NUMERIC', is_mutable: true }]);
      expect(response.body, `"${endpoint}" response body data issue (inbound attributes "ocr_retention_days")`)
        .to.containSubset([{ name: 'ocr_retention_days', type: 'NUMERIC', is_mutable: true }]);
    });
  });

  context(`Retrieve a subscription by its servicekey`, () => {
    const endpoint = 'GET /subscriptions/byservicekey/{servicekey}';

    [
      { type: 'FAX_INBOUND', testRailId: '58065' },
      { type: 'FAX_OUTBOUND', testRailId: '58066' }
    ].forEach(({ type, testRailId }) => {
      it(`C${testRailId}: should retrieve "${type}" subscription by its servicekey @prod `, async function twentytwo() {
        this.test.testRailIds = [testRailId];

        // GIVEN
        // pick a correct subscription
        let subscription;
        const getInboundSubscriptionByIdResponse = await acsDbCrudAPI.getSubscriptionById({ subscriptionId: inboundSubscriptionId });
        const inboundSubscription = getInboundSubscriptionByIdResponse.body;
        const getOutboundSubscriptionByIdResponse = await acsDbCrudAPI.getSubscriptionById({ subscriptionId: outboundSubscriptionId });
        const outboundSubscription = getOutboundSubscriptionByIdResponse.body;
        if (type === 'FAX_INBOUND') {
          subscription = inboundSubscription;
        } else if (type === 'FAX_OUTBOUND') {
          subscription = outboundSubscription;
        }

        // WHEN
        const response = await acsAPI.getSubscriptionByServiceKey({
          servicekey: subscription.servicekey
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getSubscriptionByServicekeyResponseSchema);
        expect(response.body, `"${endpoint}" response body data issue`).to.include({
          servicekey: subscription.servicekey
        });
      });
    });
  });

  context('Fax Number Endpoints', () => {
    let allFaxnumbers;
    let areacode;
    before('get all fax numbers', async () => {
      allFaxnumbers = await acsDbCrudAPI.getAllFaxnumbers();
    });

    context(`List fax numbers from a specified area code`, () => {
      const endpoint = 'GET /faxnumbers/by_areacode/{areacode}';

      it('C58144: should retrieve a list of fax numbers matching default query param values @prod ', async function twentythree() {
        this.test.testRailIds = ['58144'];

        // GIVEN
        const configuredAreaCodes = config.get('apis.acs_api.area_codes');
        if (!configuredAreaCodes || configuredAreaCodes.length === 0) {
          skip(this, `No area codes configured in apis.acs_api.area_codes`);
        }
        [areacode] = configuredAreaCodes;
        
        // WHEN
        const response = await acsAPI.getFaxnumbersByAreacode({
          areacode
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getFaxnumberByAreacodeResponseSchema);
        expect(response.body.fax_numbers, `"${endpoint}" response body issue: should include only 1 fax number by default`).to.have.lengthOf(1);
        expect(response.body.fax_numbers[0].area_code.toString(), `"${endpoint}" response body issue: should return only fax numbers with the same area code as provided`).to.equal(areacode);
        expect(response.body.fax_numbers[0].status, `"${endpoint}" response body issues: should return only AVAILABLE fax numbers by default`).to.equal('AVAILABLE');
        expect(response.body.fax_numbers[0], `"${endpoint}" response body issue: should not include subscription info by default`).to.not.have.property('subscription');
        expect(response.body.fax_numbers[0], `"${endpoint}" response body issue: should return only tenanted fax numbers by default`).to.have.property('tenant_id');
      });

      it('C61349: should retrieve a list of fax numbers along with related subscription info @prod', async function twentyfour() {
        this.test.testRailIds = ['61349'];

        // GIVEN
        const assignedFaxNumbers = allFaxnumbers.filter(i => i.status === 'ASSIGNED');
        areacode = sample(assignedFaxNumbers).area_code;

        // WHEN
        const response = await acsAPI.getFaxnumbersByAreacode({
          areacode,
          status: 'ASSIGNED',
          includeSubscriptionInfo: true
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getFaxnumberByAreacodeResponseSchema);
        response.body.fax_numbers.forEach(responseBodyFaxNumberObject => {
          expect(responseBodyFaxNumberObject, `"${endpoint}" response body issue: missing subscription info`).to.have.property('subscription');
        });
      });
    });

    context(`List all fax numbers in inventory for a tenant by status`, () => {
      const endpoint = 'GET /faxnumbers';
      const userToken = config.get('apis.jwt.access_token')

      it('C61465: should retrieve a list of fax numbers matching default query param values @prod', async function twentyfive() {
        this.test.testRailIds = ['61465'];

        // GIVEN
        const availableFaxNumbers = allFaxnumbers.filter(i => i.status === 'AVAILABLE' && i.tenant_id === DEFAULT_TENANT_ID);
        if (!availableFaxNumbers.length) {
          skip(this, `There are no AVAILABLE fax numbers with tenant_id: ${DEFAULT_TENANT_ID}`);
        }

        // const token = config.get('apis.token');
        // let userToken;

        // try {
        //  jwtDecode(token);
        //  userToken = token;
        // } catch (e) {
        //  const postMintUserTokenResponse = await identityAPI.postMintUserToken({
        //    principalId: userPrincipalId,
        //    emailAddress: principal.email_address
        //  });
        //  userToken = postMintUserTokenResponse.text;
        // }

        // WHEN
        // const userToken = config.get('apis.jwt.access_token');
        const response = await acsAPI.getFaxnumbersByTenantId({
          additionalHeaders: {
            authorization: `Bearer ${userToken}`
          }
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getFaxnumberByTenantIdResponseSchema);
        const mappedResponseBody = response.body.fax_numbers.map(i => ({ faxnumber_id: i.fax_number_id }));
        expect(availableFaxNumbers, `"${endpoint}" response body data issue`).to.containSubset(mappedResponseBody);
      });

      it('C61467: should retrieve a list of fax numbers along with related subscription info @prod', async function twentysix() {
        this.test.testRailIds = ['61467'];

        // GIVEN
        const assignedFaxNumbers = allFaxnumbers.filter(i => i.status === 'ASSIGNED' && i.tenant_id === DEFAULT_TENANT_ID);
        if (!assignedFaxNumbers.length) skip(this, `there are no fax numbers with "ASSIGNED" status for tenant_id: ${DEFAULT_TENANT_ID}`);

        // WHEN
        const response = await acsAPI.getFaxnumbersByTenantId({
          status: 'ASSIGNED',
          includeSubscriptionInfo: true,
          additionalHeaders: {
            authorization: `Bearer ${userToken}`
          }
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getFaxnumberByTenantIdResponseSchema);
        response.body.fax_numbers.forEach(responseBodyFaxNumberObject => {
          expect(responseBodyFaxNumberObject, `"${endpoint}" response body issue: missing subscription info`).to.have.property('subscription');
        });
      });
    });

    context(`Retrieve a single fax_number record by its DID number`, () => {
      const endpoint = 'GET /faxnumbers/by_did/{did_number}';
      it('C54684: Should retrieve a fax number if a valid/existing DID number is provided @prod', async function twentyseven() {
        this.test.testRailIds = ['54684'];

        // WHEN
        const response = await acsAPI.getFaxnumberByDid({
          didNumber: faxNumber
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getFaxnumberByDidResponseSchema);
        expect(response.body, `"${endpoint}" response body data issue`).to.include({
          did_number: parseInt(faxNumber)
        });
      });
    });

    context(`Retrieve a single fax number record by its ID`, () => {
      const endpoint = 'GET /faxnumbers/{faxnumber_id}';
      it('C61410: when provide a valid/existent "faxnumber_id" @prod', async function twentyeight() {
        this.test.testRailIds = ['61410'];

        // GIVEN
        const faxNumberObject = allFaxnumbers.find(number => number.fax_number === parseInt(faxNumber));

        // WHEN
        const response = await acsAPI.getFaxnumberById({
          faxnumberId: faxNumberObject.faxnumber_id
        });
        addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
        this.test.capturedDataObjects = [{
          name: `"${endpoint}" response`,
          value: response
        }];

        // THEN
        expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
        expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getFaxnumberByIdResponseSchema);
        expect(response.body, `"${endpoint}" response body data issue`).to.include({
          faxnumber_id: faxNumberObject.faxnumber_id
        });
      });
    });
  });

  context(`Retrieve a single tenant entity by its ID`, () => {
    const endpoint = 'GET /tenants/{tenant_id}';
    it(`C58122: Should retrieve a tenant by its ID @prod`, async function twentynine() {
      this.test.testRailIds = ['58122'];

      // WHEN
      const response = await acsAPI.getTenant({
        tenantId
      });
      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects = [{
        name: `"${endpoint}" response`,
        value: response
      }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, `"${endpoint}" response body not match validation schema`).to.be.jsonSchema(getTenantResponseSchema);
      expect(response.body, `"${endpoint}" response body data issue`).to.include({
        id: tenantId,
      });
    });
  });
});
