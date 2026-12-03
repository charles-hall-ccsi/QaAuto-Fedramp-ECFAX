const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getPrincipalsResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/principals/GET');
const genericErrorResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/genericError');
const dataGenerator = require('../../../../helpers/apis/ACS/1.1/datasource/payloadGenerator');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let tenantId

describe('Retrieve a list of ACS Principals', () => {
  const endpoint = 'GET /principals';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });
  before('set latest data from config file', async () => {
    tenantId = config.get('account_details.tenant_id');
  })

  describe(`${endpoint}`, () => {
    describe('Validate Success', () => {
      it(`C62777: when not provide any query parameters (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['62777'];

        // GIVEN
        // const token = config.get('apis.token');
        // eslint-disable-next-line no-shadow
        // let tenantId;
        // try {
        //  const decodedToken = jwtDecode(token);
        //  tenantId = decodedToken.tenant_id;
        // } catch (e) {
        // do nothing
        // }
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getPrincipals({
          tenantId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalsResponseSchema);
        // expect(response.body, 'Response.body issue (default size)').to.have.lengthOf(25);
      });

      it(`C62778: when provide only "name" query parameter (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['62778'];

        // GIVEN
        // const token = config.get('apis.token');
        // eslint-disable-next-line no-shadow
        // let tenantId;
        // try {
        //  const decodedToken = jwtDecode(token);
        //  tenantId = decodedToken.tenant_id;
        // } catch (e) {
        // do nothing
        // }

        // GIVEN
        const randomString = faker.string.alphanumeric(15);
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy({
          name: `Test Principal ${randomString}`,
          tenantId
        });

        // WHEN
        const response = await acsAPI.getPrincipals({
          name: randomString,
          tenantId
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalsResponseSchema);

        expect(response.body, 'Response.body issue').to.have.lengthOf(1);
        expect(response.body, 'Response.body issue').to.containSubset([{
          principal_id: principalId
        }]);
      });

      it(`C62779: when provide all possible query parameters (@regression, )`, async function () {
        this.test.testRailIds = ['62779'];

        // GIVEN
        // const token = config.get('apis.token');
        // eslint-disable-next-line no-shadow
        // let tenantId;
        // try {
        //  const decodedToken = jwtDecode(token);
        //  tenantId = decodedToken.tenant_id;
        // } catch (e) {
        // do nothing
        // }

        const randomString = faker.string.alphanumeric(15);
        // create an account
        const { body: { account_id: accountId } } = await acsAPI.postAccount({ tenantId });
        // create an ACTIVE principal and add it to the account
        const { body: { principal_id: principalId } } = await acsAPI.putPrincipalShallowcopy({
          name: `Test Principal ${randomString}`,
          status: 'ACTIVE',
          tenantId
        });
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        // create INACTIVE principal with the same name and add it to the account
        const { body: { principal_id: inactivePrincipalId } } = await acsAPI.putPrincipalShallowcopy({
          name: `Test Principal ${randomString}`,
          status: 'INACTIVE',
          tenantId
        });
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId: inactivePrincipalId,
          roles: ['USER']
        });
        // create another principal with different name and also add it to the account
        const { body: { principal_id: diffNamePrincipalId } } = await acsAPI.putPrincipalShallowcopy({
          name: `Test Principal ${faker.string.alphanumeric(15)}`,
          tenantId
        });
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId: diffNamePrincipalId,
          roles: ['USER']
        });
        // create a principal and don't add it to the account
        await acsAPI.putPrincipalShallowcopy({
          name: `Test Principal ${randomString}`,
          tenantId
        });
        // create a principal with the same name in different account
        const { body: { account_id: anotherAccountId } } = await acsAPI.postAccount({ tenantId });
        const { body: { principal_id: diffAccountPrincipalId } } = await acsAPI.putPrincipalShallowcopy({
          name: `Test Principal ${randomString}`,
          tenantId
        });
        await acsAPI.postAccountPrincipal({
          accountId: anotherAccountId,
          principalId: diffAccountPrincipalId,
          roles: ['USER']
        });
        // create a principal with the same name without a tenant
        const payload = dataGenerator.putPrincipalShallowcopyPayload({
          name: `Test Principal ${randomString}`
        });
        delete payload.tenant_id;
        await acsAPI.putPrincipalShallowcopy({
          payload
        });

        // WHEN
        const response = await acsAPI.getPrincipals({
          name: randomString,
          tenantId,
          accountId,
          status: 'ACTIVE'
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalsResponseSchema);

        expect(response.body, 'Response.body issue').to.have.lengthOf(1);
        expect(response.body, 'Response.body issue').to.containSubset([{
          principal_id: principalId
        }]);
      });

      [
        {
          queryParameter: 'name',
          value: faker.string.alphanumeric(20)
        },
        {
          queryParameter: 'accountId',
          value: '11111111-1111-1111-1111-111111111111'
        }
      ].forEach(({ queryParameter, value }) => {
        it(`C62781: should return empty array if no matches found while using "${queryParameter}" query parameter (@regression)`, async function () {
          this.test.testRailIds = ['62781'];

          // GIVEN
          // const token = config.get('apis.token');
          // eslint-disable-next-line no-shadow
          // let tenantId;
          // try {
          //  const decodedToken = jwtDecode(token);
          //  tenantId = decodedToken.tenant_id;
          //  if (queryParameter === 'tenantId') this.skip();
          // } catch (e) {
          // do nothing
          // }

          const params = {};
          params[queryParameter] = value;

          // WHEN
          const response = await acsAPI.getPrincipals({
            tenantId,
            ...params
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.body, 'Response.body issue').to.deep.equal([]);
        });
      });

      [
        {
          fieldName: 'name',
          sortOrder: 'asc'
        },
        {
          fieldName: 'name',
          sortOrder: 'desc'
        }
      ].forEach(({ fieldName, sortOrder }) => {
        it(`C62790: when provide "sort" query parameter (sort="${fieldName},${sortOrder}") (@regression, )`, async function () {
          this.test.testRailIds = ['62790'];

          // GIVEN
          // const token = config.get('apis.token');
          // eslint-disable-next-line no-shadow
          // let tenantId;
          // try {
          //  const decodedToken = jwtDecode(token);
          //  tenantId = decodedToken.tenant_id;
          // } catch (e) {
          // do nothing
          // }

          const randomString = faker.string.alphanumeric(15);
          await Promise.all([...Array(5)].map(() => acsAPI.putPrincipalShallowcopy({
            name: `${faker.string.alphanumeric({ length: 5, casing: 'lower' })} Test Principal ${randomString}`,
            tenantId
          }))).then(responses => responses.map(i => i.body));

          // WHEN
          const response = await acsAPI.getPrincipals({
            name: randomString,
            tenantId,
            sort: `${fieldName},${sortOrder}`
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getPrincipalsResponseSchema);
          expect(response.body, 'Response.body issue').to.have.lengthOf.at.least(2);
          if (sortOrder === 'asc') expect(response.body, 'Response.body issue').to.be.ascendingBy(fieldName);
          if (sortOrder === 'desc') expect(response.body, 'Response.body issue').to.be.descendingBy(fieldName);
        });
      });

      // bug: FRACS-1579
      it(`C62791: should support pagination (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['62791'];

        // GIVEN
        const firstPage = '0';

        const randomString = faker.string.alphanumeric(15);
        const principals = await Promise.all([...Array(3)].map(() => acsAPI.putPrincipalShallowcopy({
          name: `Test Principal ${randomString}`,
          tenantId
        }))).then(responses => responses.map(i => i.body));
        this.test.capturedDataObjects = [{
          name: `The principals created for the test`,
          value: principals
        }];

        // WHEN
        const response1 = await acsAPI.getPrincipals({
          name: randomString,
          tenantId,
          page: firstPage,
          size: 2
        });

        // THEN
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response1.body (when page=1 and size=2)`,
          value: response1.body
        });
        expect(response1.body, 'Response1.body issue').to.have.lengthOf(2);

        // WHEN
        const response2 = await acsAPI.getPrincipals({
          name: randomString,
          tenantId,
          page: firstPage + 1,
          size: 2
        });

        // THEN
        this.test.capturedDataObjects.push({
          name: `"${endpoint}" response2.body (when page=2 and size=2)`,
          value: response2.body
        });
        expect(response2.body, 'Response2.body issue').to.have.lengthOf(1);

        // Compare principals excluding timestamps and attributes (which may differ between endpoints)
        const principalsWithoutTimestampsAndAttributes = principals.map(p => {
          // eslint-disable-next-line camelcase
          const { created_ts, updated_ts, attributes, ...rest } = p;
          return rest;
        });
        
        expect([
          ...response1.body,
          ...response2.body
        ]).to.containSubset(principalsWithoutTimestampsAndAttributes);
      });
    });

    describe('Validate Error', () => {
      it('C62783: if provided "status" is invalid (@regression, )', async function () {
        this.test.testRailIds = ['62783'];

        // GIVEN
        const status = 'UNKNOWN';

        // WHEN
        const response = await acsAPI.getPrincipals({
          status,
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
