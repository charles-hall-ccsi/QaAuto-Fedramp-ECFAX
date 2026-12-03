const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker, lodash: { sample, sampleSize } } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const getAccountPrincipalsResponseSchema = require('../../../../helpers/apis/ACS/1.1/validation_schema/accounts.{account_id}.principals/GET');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Retrieve a list of principals associated with this account', () => {
  const endpoint = 'GET /accounts/{account_id}/principals';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it(`C54558: Should retrieve a list of principals associated with provided account_id (@smoke, @regression, )`, async function () {
        this.test.testRailIds = ['54558'];

        // GIVEN
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        const numberOfPrincipals = 3;
        const principalIds = await Promise.all([...Array(numberOfPrincipals)].map(() => acsAPI.putPrincipalShallowcopy({
          principalType: sample(['USER', 'SERVICE'])
        })))
          .then(responses => responses.map(res => res.body.principal_id));
        const accountPrincipals = await Promise.all(principalIds.map(principalId => acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          // TODO: add various roles options
          roles: sampleSize(['USER'], 2)
        })))
          .then(responses => responses.map(res => res.body.principal));
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await acsAPI.getAccountPrincipals({
          accountId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAccountPrincipalsResponseSchema);
        expect(response.body, 'Response.body issue').to.have.lengthOf(numberOfPrincipals);
        expect(response.body, 'Response.body issue').to.containSubset(accountPrincipals);
      });
    });

    describe('Validate ERROR message', () => {
      it('C54559: Should return 404 ERROR if provided account_id does not exist (@regression, )', async function () {
        this.test.testRailIds = ['54559'];

        // GIVEN
        const accountId = '11111111-1111-1111-1111-111111111111';

        // WHEN
        const response = await acsAPI.getAccountPrincipals({
          accountId,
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
    });
  });
});
