const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Retrieve an account by its ID', () => {
  const endpoint = 'GET /accounts/search';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(acsAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it('C79808: when existing/valid name that is provided is contained in string(@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C79808'];
        const correlationId = faker.string.uuid();
        // GIVEN
        await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId} ACS Test Account`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `name co "${correlationId}"`,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(1);
      });

      it('C79809: when provided existing/valid name starts with provided string(@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C79809'];
        const correlationId = faker.string.uuid();
        // GIVEN
        await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId} ACS Test Account`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `name sw "${correlationId}"`,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(1);
      });

      it('C79810: When provided name filter looking for a string NOT FOUND in the name (@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C79810'];
        const correlationId = faker.string.uuid();
        // GIVEN
        await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId} ACS Test Account`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `name ne "${correlationId}"`,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(1);
      });

      it('C79811: When provided name filter looking for a name equals to the provided string (@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C79811'];
        const correlationId = faker.string.uuid();
        // GIVEN
        await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId}`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `name eq "${correlationId}"`,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(1);
      });

      it('C79812: If no match found (@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C79812'];
        const correlationId = faker.string.uuid();
        // GIVEN
        await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId}`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `name CO "11111111111-111111111-1111111111111"`,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(0);
      });

      it('C79813: When provided no filter (@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C79813'];
        const correlationId = faker.string.uuid();
        // GIVEN
        await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId}`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(1);
      });

      it('C79814: When provided name and active status filter looking for a name equals to the provided string (@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C79814'];
        const correlationId = faker.string.uuid();
        // GIVEN
        await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId}`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `name eq "${correlationId}" and status eq ACTIVE `,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(1);
      });

      it('C79815: When provided name and inactive status filter looking for a name equals to the provided string (@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C79815'];
        const correlationId = faker.string.uuid();
        // GIVEN
        await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId}`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `name eq "foo" and status eq INACTIVE `,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(0);
      });

      it('C79819: When provided account_id filter looking for a equals to the provided string (@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C79819'];
        const correlationId = faker.string.uuid();
        // GIVEN
        const { body: account } = await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId}`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `account_id eq ${account.account_id} `,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(1);
      });

      it('C79820: When provided tenant_id filter looking for a equals to the provided string (@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C79820'];
        const correlationId = faker.string.uuid();
        // GIVEN
        const { body: account } = await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId}`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `tenant_id eq ${account.tenant_id} `,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(1);
      });

      it('C79821: When provided parent_id filter looking for a equals to the provided string (@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C79821'];
        const correlationId = faker.string.uuid();
        // GIVEN
        const { body: account } = await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId}`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `parent_id eq ${account.parent_id} `,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(1);
      });

      it('C79822: When provided parent_id filter looking for a equals to the provided string (@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C79822'];
        const correlationId = faker.string.uuid();
        // GIVEN
        await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId} ACS Test Account`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `name co "Test"`,
          sorting: `name,asc`,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(1);
      });

      it('C80401:When provided name filter looking for a name that ends with provided string (@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C80401'];
        const correlationId = faker.string.uuid();
        // GIVEN
        await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId} ACS Test Account`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `name ew "count"`,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(1);
      });

      it('C80401:When provided name filter looking for a name that ends with provided string (@p1_priority, @smoke, @regression)', async function () {
        this.test.testRailIds = ['C80401'];
        const correlationId = faker.string.uuid();
        // GIVEN
        await acsAPI.postAccount({
          withAttributes: true,
          name: `${correlationId} ACS Test Account`,
        });

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `name ew "count"`,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(
          response.headers,
          `Response Headers don't include 'x-correlation-id'`
        ).to.contain.keys('x-correlation-id');
        expect(
          response.headers['x-correlation-id'],
          `'x-correlation-id' response header is not equal to one sent in the request`
        ).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf.at.least(1);
      });

      it('C80336: When provided an account of another tenantID (@p2_priority)', async function () {
        this.test.testRailIds = ['C80336'];
        const correlationId = faker.string.uuid();
        // GIVEN
        // ...

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `tenant_id eq "189b3d63-fcf0-4000-8363-3241e68fe201"`,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf(0);
      });

      it('C79817: When provided invalid status filter (@p2_priority)', async function () {
        this.test.testRailIds = ['C79817'];
        const correlationId = faker.string.uuid();
        // GIVEN
        // ...

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `name eq "${correlationId} and status eq OPEN"`,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true,
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.body, 'Response.body not passed validation')
          .to.be.an('array')
          .to.have.lengthOf(0);
      });
    });

    describe('Validate Error message', () => {
      it('C79816: When provided invalid filter(@smoke)', async function () {
        this.test.testRailIds = ['C79816'];
        const correlationId = faker.string.uuid();
        // GIVEN
        // ...

        // WHEN
        const response = await acsAPI.getAccountSearch({
          filters: `invalid eq "${correlationId}"`,
          additionalHeaders: { 'X-Correlation-Id': correlationId },
          allowErrors: true,
        });

        // THEN
        addContext(this, {
          title: `${endpoint} response`,
          value: obfuscateSensitiveData(response),
        });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response, 'Response is not an Error').to.be.an('error');
        expect(response.status, 'Response status code is incorrect').to.equal(400);
      });
    });
  });
});
