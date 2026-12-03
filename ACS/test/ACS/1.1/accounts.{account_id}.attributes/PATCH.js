const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const patchAccountAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.attributes/PATCH');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');
const getAccountAttributesResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.attributes/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe(`Update a generic attribute of an account`, () => {
  const endpoint = 'PATCH /accounts/{account_id}/attributes';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      [
        {
          attributeName: 'org_level',
          newValue: faker.commerce.department(),
          testRailId: '58002',
          tags: '(@smoke, @regression)'
        },
        {
          attributeName: 'billing_code',
          newValue: faker.string.alphanumeric(10),
          testRailId: '58008',
          tags: '(@smoke, @regression)'
        },
        {
          attributeName: 'create_outbound_subs',
          newValue: false,
          testRailId: '60976',
          tags: '(@regression)'
        },
        {
          attributeName: 'allow_subaccount_autocreate',
          newValue: true,
          testRailId: '63516',
          tags: '(@regression)'
        },
        {
          attributeName: 'external_id',
          newValue: faker.string.alphanumeric(20),
          testRailId: '63516',
          tags: '(@regression)'
        }
      ].forEach(({ attributeName, newValue, testRailId, tags }) => {
        it(`C${testRailId}: Should update "${attributeName}" generic attribute value ${tags}`, async function () {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const { body: { account_id: accountId } } = await acsAPI.postAccount();
          const correlationId = faker.string.uuid();

          // WHEN
          const response = await acsAPI.patchAccountAttribute({
            accountId,
            payload: {
              attribute_name: attributeName,
              new_value: newValue
            },
            additionalHeaders: { 'X-Correlation-Id': correlationId }
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchAccountAttributesResponseSchema);
          expect(response.body.attributes[attributeName], `Response.body.attributes.${attributeName} issue`).to.equal(newValue);

          // WHEN
          const getAccountResponse = await acsAPI.getAccount({ accountId });

          // THEN
          expect(getAccountResponse.body.attributes[attributeName], `getAccountResponse.body.attributes.${attributeName} issue`).to.equal(newValue);
        });
      });

      it('C101432: when patch string type attribute with REPLACE operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['101432'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const correlationId = faker.string.uuid();

        // WHEN        
        const response = await acsAPI.patchAccountAttribute({
          accountId,
          payload: [
            { 
              op: 'replace',
              path: '/billing_code',
              value: faker.string.alphanumeric(2)
            },
            {
              op: 'replace',
              path: '/org_level',
              value: `OL ${faker.string.alphanumeric(2)}`
            },
            {
              op: 'replace',
              path: '/external_id',
              value: `ext ${faker.string.alphanumeric(5)}`
            }
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountAttributesResponseSchema);
        expect(response.body, 'Response.body does NOT include "org_level" generic attribute').to.containSubset([
          { name: 'org_level', type: 'STRING', is_mutable: true, value_source_level:'account' }
        ]);
      });

      it('C101436: when patch string type attribute with REPLACE operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['101436'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const correlationId = faker.string.uuid();

        // WHEN        
        const response = await acsAPI.patchAccountAttribute({
          accountId,
          payload: [
            { 
              op: 'replace',
              path: '/allow_subaccount_autocreate',
              value: false
            },
            {
              op: 'replace',
              path: '/create_outbound_subs',
              value: false
            }
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountAttributesResponseSchema);
        expect(response.body, 'Response.body does NOT include "create_outbound_subs" generic attribute').to.containSubset([
          { name: 'create_outbound_subs', type: 'BOOLEAN', is_mutable: true, value_source_level:'account' }
        ]);
      });

      it('C101437: when patch STRING attributes with remove operation (@smoke, @regression, )', async function () {
        this.test.testRailIds = ['101437'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const correlationId = faker.string.uuid();

        // WHEN        
        const response = await acsAPI.patchAccountAttribute({
          accountId,
          payload: [
            { 
              op: 'remove',
              path: '/billing_code'
            },
            {
              op: 'remove',
              path: '/org_level'
            },
            {
              op: 'remove',
              path: '/external_id'
            }
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountAttributesResponseSchema);
        expect(response.body, 'Response.body does NOT include "org_level" generic attribute').to.containSubset([
          { name: 'org_level', type: 'STRING', is_mutable: true, value_source_level:'default' }
        ]);
      });

      it('C101440: when patch BOOLEAN attributes with remove operation (@regression, )', async function () {
        this.test.testRailIds = ['101440'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const correlationId = faker.string.uuid();

        // WHEN        
        const response = await acsAPI.patchAccountAttribute({
          accountId,
          payload: [
            { 
              op: 'remove',
              path: '/allow_subaccount_autocreate'
            },
            {
              op: 'remove',
              path: '/create_outbound_subs'
            }
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountAttributesResponseSchema);
        expect(response.body, 'Response.body does NOT include "allow_subaccount_autocreate" generic attribute').to.containSubset([
          { name: 'allow_subaccount_autocreate', type: 'BOOLEAN', is_mutable: true, value_source_level:'default' }
        ]);
      });
    });

    describe('Validate ERROR message', () => {
      context(`if new value data type not match to attribute's type`, () => {
        [
          {
            attributeName: 'org_level',
            newValue: 11111111
          },
          {
            attributeName: 'billing_code',
            newValue: 11111111
          },
          {
            attributeName: 'create_outbound_subs',
            newValue: 'string'
          }
        ].forEach(({ attributeName, newValue }) => {
          it(`C58010: attribute_name = ${attributeName}, new_value = ${newValue} (@smoke, @regression, )`, async function () {
            this.test.testRailIds = ['58010'];

            // GIVEN
            const { body: { account_id: accountId } } = await acsAPI.postAccount();

            // WHEN
            const response = await acsAPI.patchAccountAttribute({
              accountId,
              payload: {
                attribute_name: attributeName,
                new_value: newValue
              },
              allowErrors: true
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response, 'Response is not an Error').to.be.an('error');
            expect(response.status, 'Response status code is incorrect').to.equal(400);
            expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
          });
        });
      });

      it('C58011: Should return 400 ERROR if generic attribute does not exist (@regression, )', async function () {
        this.test.testRailIds = ['58011'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const attributeName = 'not_existing_attribute';

        // WHEN
        const response = await acsAPI.patchAccountAttribute({
          accountId,
          payload: {
            attribute_name: attributeName,
            new_value: 'new value'
          },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C58012: Should return 400 ERROR if account does not exist (@regression, )', async function () {
        this.test.testRailIds = ['58012'];

        // GIVEN
        const accountId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.patchAccountAttribute({
          accountId,
          payload: {
            attribute_name: 'org_level',
            new_value: 'new value'
          },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(404);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        // eslint-disable-next-line no-unused-expressions
        expect(response.response.body, 'Response.body issue').to.be.empty;
      });

      it('C58013: Should return 400 ERROR if provided "account_id" value is invalid (not a uuid) (@regression, )', async function () {
        this.test.testRailIds = ['58013'];

        // GIVEN
        const accountId = '11111111';

        // WHEN
        const response = await acsAPI.patchAccountAttribute({
          accountId,
          payload: {
            attribute_name: 'org_level',
            new_value: 'new value'
          },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
        expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });

      it('C101441: when patch string type attribute with invalid value (@regression)', async function () {
        this.test.testRailIds = ['101441'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const { body: { account_id: accountId } } = await acsAPI.postAccount();

        // WHEN 
        const response = await acsAPI.patchAccountAttribute({
          accountId,
          payload: [
            {
              op: 'replace',
              path: '/org_level',
              value: 123
            }
          ],
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
            expect(response.status, 'Response status code is incorrect').to.equal(400);
            expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.response.body, 'Response.body not passed validation').to.be.jsonSchema(genericErrorResponseSchema);
      });
    });
  });
});
