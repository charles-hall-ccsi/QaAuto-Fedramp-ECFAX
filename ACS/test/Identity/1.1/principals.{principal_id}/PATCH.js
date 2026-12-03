const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const dataGenerator = require('../../../../helpers/apis/Identity/1.1/datasource/payloadGenerator');
const patchPrincipalResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/principals.{principal_id}/PATCH');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');
const { createPrincipalWithRetry, withSetupRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Update a principal', () => {
  const endpoint = 'PATCH /principals/{principal_id}';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      it(`C58232: USER > when update "status" back to "ACTIVE" (@regression, )`, async function one() {
        this.test.testRailIds = ['58232'];

        // GIVEN
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, {
          status: 'INACTIVE'
        });
        const expectedStatus = 'ACTIVE';
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.patchPrincipal({
          principalId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: expectedStatus
          }],
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchPrincipalResponseSchema);
        expect(response.body.status, 'Response.body.status issue').to.equal(expectedStatus);

        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.status, 'ACS API: getPrincipalByIdResponse.body.status issue').to.equal(expectedStatus);
      });

      it(`C58280: USER > when update all available fields (@smoke, @regression)`, async function two() {
        this.test.testRailIds = ['58280'];

        // GIVEN
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI);
        const expectedJobTitle = faker.person.jobTitle();
        const expectedFirstName = faker.person.firstName();
        const expectedLastName = faker.person.lastName();
        const expectedDisplayName = `${expectedFirstName} ${expectedLastName}`;
        const expectedStatus = 'INACTIVE';
        const expectedEmailAddress = `${expectedFirstName}.${expectedLastName}.${Date.now()}@gmail.com`;
        // const expectedExternalSystem = extSystem;
        const expectedExternalId = expectedEmailAddress;
        const expectedExternalUsername = expectedEmailAddress;

        // WHEN
        const response = await identityAPI.patchPrincipal({
          principalId,
          payload: [
            {
              op: 'replace',
              path: '/job_title',
              value: expectedJobTitle
            },
            {
              op: 'replace',
              path: '/first_name',
              value: expectedFirstName
            },
            {
              op: 'replace',
              path: '/last_name',
              value: expectedLastName
            },
            {
              op: 'replace',
              path: '/display_name',
              value: expectedDisplayName
            },
            {
              op: 'replace',
              path: '/status',
              value: expectedStatus
            },
            {
              op: 'replace',
              path: '/email_address',
              value: expectedEmailAddress
            },            
            // {
            //   op: 'replace',
            //   path: '/external_system',
            //   value: expectedExternalSystem
            // },
            {
              op: 'replace',
              path: '/external_id',
              value: expectedExternalId
            },
            {
              op: 'replace',
              path: '/external_username',
              value: expectedExternalUsername
            }
          ]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchPrincipalResponseSchema);

        expect(response.body.status, 'Response.body.status issue').to.equal(expectedStatus);
        expect(response.body.display_name, 'Response.body.display_name issue').to.equal(expectedDisplayName);
        expect(response.body.subject.federation.external_id, 'Response.body.subject.federation.external_id issue').to.equal(expectedExternalId);
        // expect(response.body.subject.federation.external_system, 'Response.body.subject.federation.external_system issue').to.equal(expectedExternalSystem);
        expect(response.body.subject.last_name, 'Response.body.subject.last_name issue').to.equal(expectedLastName);
        expect(response.body.subject.first_name, 'Response.body.subject.first_name issue').to.equal(expectedFirstName);
        expect(response.body.subject.job_title, 'Response.body.subject.job_title issue').to.equal(expectedJobTitle);
        expect(response.body.subject.email, 'Response.body.subject.email issue').to.equal(expectedEmailAddress);

        // WHEN
        const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
        // THEN
        expect(getPrincipalByIdResponse.body.status, 'ACS API: getPrincipalByIdResponse.body.status issue').to.equal(expectedStatus);
        expect(getPrincipalByIdResponse.body.name, 'ACS API: getPrincipalByIdResponse.body.name issue').to.equal(expectedDisplayName);
        expect(getPrincipalByIdResponse.body.email_address, 'ACS API: getPrincipalByIdResponse.body.email_address issue').to.equal(expectedEmailAddress);
      });

      // bug: FRACS-1457 , 
      // 'without tenant' part Remove from Array because now its using JWT instead of GUID token
      ['with tenant'].forEach(testTitle => {
        it(`C58284: SERVICE (${testTitle}) > when update all available fields (@smoke, @regression)`, async function three() {
          this.test.testRailIds = ['58284'];

          // GIVEN
          const postPrincipalPayload = dataGenerator.postPrincipalPayload({
            subjectType: 'SERVICE'
          });
          // if (testTitle.includes('without tenant')) delete postPrincipalPayload.tenant_id;
          const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, {
            payload: postPrincipalPayload
          });
          const expectedDisplayName = `Identity Test Display Name ${faker.string.alphanumeric(20)}`;
          const expectedServiceName = `Identity Test Service Name ${faker.string.alphanumeric(20)}`;
          const expectedStatus = 'INACTIVE';

          // WHEN
          const response = await identityAPI.patchPrincipal({
            principalId,
            payload: [
              {
                op: 'replace',
                path: '/display_name',
                value: expectedDisplayName
              },
              {
                op: 'replace',
                path: '/service_name',
                value: expectedServiceName
              },
              {
                op: 'replace',
                path: '/status',
                value: expectedStatus
              }
            ]
          });

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(200);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchPrincipalResponseSchema);
          expect(response.body.display_name, 'Response.body.display_name issue').to.equal(expectedDisplayName);
          expect(response.body.subject.service_name, 'Response.body.subject.service_name issue').to.equal(expectedServiceName);

          // NOTE: only tenanted principals of type SERVICE should appear in ACS db
          if (testTitle.includes('with tenant')) {
            // WHEN
            const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
            // THEN
            expect(getPrincipalByIdResponse.body.name, 'ACS API: getPrincipalByIdResponse.body.name issue').to.equal(expectedDisplayName);
            expect(getPrincipalByIdResponse.body.status, 'ACS API: getPrincipalByIdResponse.body.status issue').to.equal(expectedStatus);
          } else {
            // WHEN
            const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId, allowErrors: true });
            // THEN
            expect(getPrincipalByIdResponse, 'getPrincipalByIdResponse is not an Error').to.be.an('error');
          }
        });
      });

      it(`C62084: USER > when update "job_title" (@regression, )`, async function four() {
        this.test.testRailIds = ['62084'];

        // GIVEN
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI);
        const expectedJobTitle = faker.person.jobTitle();

        // WHEN
        const response = await identityAPI.patchPrincipal({
          principalId,
          payload: [{
            op: 'replace',
            path: '/job_title',
            value: expectedJobTitle
          }]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchPrincipalResponseSchema);
        expect(response.body.subject.job_title, 'Response.body.subject.job_title issue').to.equal(expectedJobTitle);
      });

      it(`C62101: USER > when update "job_title" with "remove" operation (@regression, )`, async function five() {
        this.test.testRailIds = ['62101'];

        // GIVEN
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI);

        // WHEN
        const response = await identityAPI.patchPrincipal({
          principalId,
          payload: [{
            op: 'remove',
            path: '/job_title'
          }]
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchPrincipalResponseSchema);
        expect(response.body.subject, 'Response.body.subject issue').to.not.have.property('job_title');
      });

      context('USER > when update "display_name" with different values (@regression, )', () => {
        [
          {
            title: 'with 1 char',
            value: faker.string.alphanumeric(1)
          },
          {
            title: 'with 100 chars',
            value: faker.string.alphanumeric(100)
          },
          {
            title: 'special chars',
            value: '!@#$%^&*() AB12345 {}_[]<>?'
          }
          // ,
          // bug: PSRV-1296
          // {
          //   title: 'should trim the value',
          //   value: ` ${faker.string.alphanumeric(10)} `
          // }
        ].forEach(({ title, value}) => {
          it(`C62079: ${title}`, async function six() {
            this.test.testRailIds = ['62079'];

            // GIVEN
            const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI);

            // WHEN
            const response = await identityAPI.patchPrincipal({
              principalId,
              payload: [{
                op: 'replace',
                path: '/display_name',
                value
              }]
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchPrincipalResponseSchema);
            expect(response.body.display_name, 'Response.body.display_name issue').to.equal(value.trim());

            // WHEN
            const getPrincipalByIdResponse = await acsAPI.getPrincipalById({ principalId });
            // THEN
            expect(getPrincipalByIdResponse.body.name, 'ACS API: getPrincipalByIdResponse.body.name issue').to.equal(value.trim());
          });
        });
      });

      context('USER > when update "first_name" with different values (@regression, )', () => {
        [
          {
            title: 'with 1 char',
            value: faker.string.alphanumeric(1)
          },
          {
            title: 'with 50 chars',
            value: faker.string.alphanumeric(50)
          },
          {
            title: 'special chars',
            value: '!@#$%^&*() AB12345 {}_[]<>?'
          }
          // bug: FRACS-1296
          // {
          //   title: 'should trim the value',
          //   value: ` ${faker.string.alphanumeric(10)} `
          // }
        ].forEach(({ title, value}) => {
          it(`C58335: ${title} `, async function seven() {
            this.test.testRailIds = ['58335'];

            // GIVEN
            const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI);

            // WHEN
            const response = await identityAPI.patchPrincipal({
              principalId,
              payload: [{
                op: 'replace',
                path: '/first_name',
                value
              }]
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchPrincipalResponseSchema);
            expect(response.body.subject.first_name, 'Response.body.subject.first_name issue').to.equal(value.trim());
          });
        });
      });

      context('USER > when update "last_name" with different values (@regression, )', () => {
        [
          {
            title: 'with 1 char',
            value: faker.string.alphanumeric(1)
          },
          {
            title: 'with 50 chars',
            value: faker.string.alphanumeric(50)
          },
          {
            title: 'special chars',
            value: '!@#$%^&*() AB12345 {}_[]<>?'
          }
          // bug: FRACS-1296
          // {
          //   title: 'should trim the value',
          //   value: ` ${faker.string.alphanumeric(10)} `
          // }
        ].forEach(({ title, value}) => {
          it(`C58336: ${title}`, async function eight() {
            this.test.testRailIds = ['58336'];

            // GIVEN
            const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI);

            // WHEN
            const response = await identityAPI.patchPrincipal({
              principalId,
              payload: [{
                op: 'replace',
                path: '/last_name',
                value
              }]
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchPrincipalResponseSchema);
            expect(response.body.subject.last_name, 'Response.body.subject.last_name issue').to.equal(value.trim());
          });
        });
      });

      context('SERVICE > when update "service_name" with different values (@regression, )', () => {
        [
          {
            title: 'with 1 char',
            value: faker.string.alphanumeric(1)
          },
          {
            title: 'with 50 chars',
            value: faker.string.alphanumeric(50)
          },
          {
            title: 'special chars',
            value: `!@#$%^&*() AB12345 {}_[]<>?${faker.string.alphanumeric(5)}`
          }
          // bug: FRACS-1296
          // {
          //   title: 'should trim the value',
          //   value: ` ${faker.string.alphanumeric(10)} `
          // }
        ].forEach(({ title, value}) => {
          it(`C58337: ${title}`, async function nine() {
            this.test.testRailIds = ['58337'];

            // GIVEN
            const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, {
              subjectType: 'SERVICE'
            });

            // WHEN
            const response = await identityAPI.patchPrincipal({
              principalId,
              payload: [{
                op: 'replace',
                path: '/service_name',
                value
              }]
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(patchPrincipalResponseSchema);
            expect(response.body.subject.service_name, 'Response.body.subject.service_name issue').to.equal(value.trim());
          });
        });
      });
    });

    describe('Validate ERROR message', () => {
      // bug: FRACS-1467
      context('when remove not allowed field (@regression, )', () => {
        const testRailId = '62100';

        context('USER', () => {
          let principalId;

          before('create a principal', async () => {
            const principal = await createPrincipalWithRetry(identityAPI, {
              subjectType: 'USER'
            });
            principalId = principal.principal_id;
          });

          [
            'first_name',
            'last_name',
            'email_address'
          ].forEach(field => {
            it(`C${testRailId}: "${field}"`, async function ten() {
              this.test.testRailIds = [testRailId];

              // WHEN
              const response = await identityAPI.patchPrincipal({
                principalId,
                payload: [{
                  op: 'remove',
                  path: `/${field}`
                }],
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

        context('SERVICE', () => {
          let principalId;

          before('create a principal', async () => {
            const principal = await createPrincipalWithRetry(identityAPI, {
              subjectType: 'SERVICE'
            });
            principalId = principal.principal_id;
          });

          [
            'service_name'
          ].forEach(field => {
            it(`C${testRailId}: "${field}"`, async function eleven() {
              this.test.testRailIds = [testRailId];

              // WHEN
              const response = await identityAPI.patchPrincipal({
                principalId,
                payload: [{
                  op: 'remove',
                  path: `/${field}`
                }],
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

      it('C62089: SERVICE > when update "job_title" (should not exist for the principal of type SERVICE) (@regression, )', async function twelve() {
        this.test.testRailIds = ['62089'];

        // GIVEN
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, {
          subjectType: 'SERVICE'
        });

        // WHEN
        const response = await identityAPI.patchPrincipal({
          principalId,
          payload: [{
            op: 'replace',
            path: '/job_title',
            value: 'new job title'
          }],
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

      it('C58285: when pass not existing principal_id (random UUID) (@regression, )', async function thirteen() {
        this.test.testRailIds = ['58285'];

        // GIVEN
        const notExistingPrincipalId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.patchPrincipal({
          principalId: notExistingPrincipalId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: 'ACTIVE'
          }],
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

      it(`C58296: USER > when pass invalid status enum (@regression,  )`, async function fourteen() {
        this.test.testRailIds = ['58296'];

        // GIVEN
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI);
        const invalidStatus = 'UNKNOWN';

        // WHEN
        const response = await identityAPI.patchPrincipal({
          principalId,
          payload: [{
            op: 'replace',
            path: '/status',
            value: invalidStatus
          }],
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

      it(`C58297: USER > when replace email with existing email of another principal (@smoke, @regression)`, async function fifteen() {
        this.test.testRailIds = ['58297'];

        // GIVEN
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI);
        const { body: { subject: { email: existingEmail } } } = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({ allowErrors: true }));

        // WHEN
        const response = await identityAPI.patchPrincipal({
          principalId,
          payload: [{
            op: 'replace',
            path: '/email_address',
            value: existingEmail
          }],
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

      it('C62139: USER > when update with existing external_id of other principal (@regression, )', async function sixteen() {
        this.test.testRailIds = ['62139'];

        // GIVEN
        const { body: { subject: { federation: { external_id: existingExternalId } } } } = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({ allowErrors: true }));
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI);

        // WHEN
        const response = await identityAPI.patchPrincipal({
          principalId,
          payload: [{
            op: 'replace',
            path: '/external_id',
            value: existingExternalId
          }],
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

      // bug: FRACS-1399
      context('when replace "email" with invalid email format', () => {
        let principalId;

        before('create a principal', async () => {
          const principal = await createPrincipalWithRetry(identityAPI);
          principalId = principal.principal_id;
        });

        [
          '',
          'user@',
          '@email',
          'user@email',
          'useremail.com'
        ].forEach(email => {
          it(`C62082: USER > when pass invalid email format > email="${email}" (@regression, )`, async function seventeen() {
            this.test.testRailIds = ['62082'];

            // WHEN
            const response = await identityAPI.patchPrincipal({
              principalId,
              payload: [{
                op: 'replace',
                path: '/email_address',
                value: email
              }],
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

      ['external_id', 'external_system'].forEach(field => {
        it(`C62137: USER > when pass ${field}="" (@regression, )`, async function eighteen() {
          this.test.testRailIds = ['62137'];

          // GIVEN
          const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI);

          // WHEN
          const response = await identityAPI.patchPrincipal({
            principalId,
            payload: [{
              op: 'replace',
              path: `/${field}`,
              value: ''
            }],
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

      // bug: FRACS-1473
      it(`C62081: SERVICE > when replace service name with existing service name of another principal (@smoke, @regression)`, async function nineteen() {
        this.test.testRailIds = ['62081'];

        // GIVEN
        const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, { subjectType: 'SERVICE'});
        const { body: { subject: { service_name: existingServiceName } } } = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({ subjectType: 'SERVICE', allowErrors: true }));

        // WHEN
        const response = await identityAPI.patchPrincipal({
          principalId,
          payload: [{
            op: 'replace',
            path: '/service_name',
            value: existingServiceName
          }],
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

      // bug: FRACS-1474
      [
        {
          type: 'USER',
          field: 'first_name',
          value: faker.string.alphanumeric(51)
        },
        {
          type: 'USER',
          field: 'last_name',
          value: faker.string.alphanumeric(51)
        },
        {
          type: 'SERVICE',
          field: 'service_name',
          value: faker.string.alphanumeric(51)
        },
        {
          type: 'SERVICE',
          field: 'display_name',
          value: faker.string.alphanumeric(101)
        }
      ].forEach(({ type, field, value }) => {
        it(`C58426: ${type} > when update "${field}" field with "${value.length}" chars value (@regression,  )`, async function twenty() {
          this.test.testRailIds = ['58426'];

          // GIVEN
          const { principal_id: principalId } = await createPrincipalWithRetry(identityAPI, {
            subjectType: type
          });

          // WHEN
          const response = await identityAPI.patchPrincipal({
            principalId,
            payload: [{
              op: 'replace',
              path: `/${field}`,
              value
            }],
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
});
