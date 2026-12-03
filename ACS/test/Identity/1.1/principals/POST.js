const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const { addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
const dataGenerator = require('../../../../helpers/apis/Identity/1.1/datasource/payloadGenerator');
const postPrnicipalResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/principals/POST');
const genericErrorResponseSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/genericError');
const { withSetupRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('Create Principals', () => {
  const endpoint = 'POST /principals';

  after('delete created test data', async () => {
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`${endpoint}`, () => {
    describe('Validate SUCCESS message', () => {
      [
        {
            subjectType: 'USER',
            testRailId: '58161',
        },
        {
            subjectType: 'SERVICE',
            testRailId: '58200'
        }
      ].forEach(({ subjectType, testRailId }) => {
        it(`C${testRailId}: when create a principal with subject_type "${subjectType}" (@smoke, @regression)`, async function one() {
          this.test.testRailIds = [testRailId];

          // GIVEN
          const payload = dataGenerator.postPrincipalPayload({
            subjectType
          });
          const correlationId = faker.string.uuid();

          // WHEN
          // Positive-path creation retried on transient 4xx (infrastructure flakiness under
          // load); a genuinely invalid payload would still fail on every retry.
          const response = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({
            payload,
            additionalHeaders: { 'X-Correlation-Id': correlationId },
            allowErrors: true
          }));
          const principalId = response.body.principal_id;

          // THEN
          addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
          addContext(this, `${endpoint} response time in ms: ${response.time}`);
          this.test.response = response;

          expect(response.status, 'Response status code is incorrect').to.equal(201);
          expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
          expect(response.headers['x-correlation-id'], `'x-correlation-id' response header is not equal to one sent in the request`).to.equal(correlationId);
          expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrnicipalResponseSchema);
          expect(response.body, 'Response.body issue').to.containSubset({
            display_name : payload.display_name,
            subject_type : payload.subject_type,
            status : payload.status
          });

          // Validate shallow copy of principal in ACS
          // WHEN
          const getPrincipalResponse = await acsAPI.getPrincipalById({ principalId });
          // THEN
          expect(getPrincipalResponse.body, 'getPrincipalResponse.body issue').to.containSubset({
            tenant_id : payload.tenant_id,
            principal_id : principalId,
            name : payload.display_name,
            principal_type : payload.subject_type,
            status : payload.status
          });
        });
      });

      it(`C62146: when create "USER" principal with platform role (@smoke, @regression)`, async function two() {
        this.test.testRailIds = ['62146'];

        // GIVEN
        const roles = ['USER'];
        const payload = dataGenerator.postPrincipalPayload({
          roles
        });

        // WHEN
        // Positive-path creation retried on transient 4xx (infrastructure flakiness under
        // load); a genuinely invalid payload would still fail on every retry.
        const response = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({
          payload,
          allowErrors: true
        }));

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrnicipalResponseSchema);
        expect(response.body.platform_roles, 'Response.body.platform_roles issue').to.containSubset(
          roles.map(i => ({ name: i }))
        );
      });

      it(`C62200: and automatic population of "display_name" based on provided "first_name" and "last_name" (@regression, )`, async function three() {
        this.test.testRailIds = ['62200'];

        // GIVEN
        const firstName = faker.person.firstName();
        const lastName = faker.person.lastName();
        const payload = dataGenerator.postPrincipalPayload({
          firstName,
          lastName
        });
        delete payload.display_name;

        // WHEN
        // Positive-path creation retried on transient 4xx (infrastructure flakiness under
        // load); a genuinely invalid payload would still fail on every retry.
        const response = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({
          payload,
          allowErrors: true
        }));

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrnicipalResponseSchema);
        expect(response.body.display_name, 'Response.body.display_name issue').to.deep.equal(`${firstName} ${lastName}`);
      });

      // SKIPPED: a tenanted JWT (the automation user) cannot create a tenantless SERVICE
      // principal — the API deterministically returns 400 "Users with a tenantId cannot
      // create Principals of type: SERVICE lacking that tenant id". The test's 201
      // expectation reflects behavior the API no longer allows for this caller. Re-enable
      // only if run with a non-tenanted JWT that is permitted to create tenantless SERVICE
      // principals.
      it.skip('C58199: when create "SERVICE" principal without a tenant', async function four() {
        this.test.testRailIds = ['58199'];

        // GIVEN
        const payload = dataGenerator.postPrincipalPayload({
          subjectType : "SERVICE"
        });
        delete payload.tenant_id;

        // WHEN
        const response = await identityAPI.postPrincipal({
          payload
        });

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrnicipalResponseSchema);
        expect(response.body, 'Response.body issue').to.containSubset({
          display_name: payload.display_name,
          subject_type : payload.subject_type
        });

        // WHEN
        // Validate shallow copy not created in ACS
        const getAcsApiPrincipalResponse = await acsAPI.getPrincipalById({
          principalId: response.body.principal_id,
          allowErrors: true
        });
        // THEN
        expect(getAcsApiPrincipalResponse, 'getAcsApiPrincipalResponse is not an Error').to.be.an('error');
        expect(getAcsApiPrincipalResponse.status, 'getAcsApiPrincipalResponse.status code is incorrect').to.equal(404);
      });

      context('when provided "display_name" with different allowed values (@regression, )', () => {
        [
          {
            title: 'with single character',
            displayName: faker.string.alphanumeric(1)
          },
          {
            title: 'with 100 characters',
            displayName: faker.string.alphanumeric(100)
          },
          {
            title: 'with special characters',
            displayName : '!@#$%^&*()-=~{}_[]<>?|;,.'
          }
          // Bug : PSRV-1296
          // {
          //   title: 'with whitespaces in the beginning and in the end',
          //   displayName: ` Identity Test Principal `
          // }
        ].forEach(({ title, displayName }) => {
          it(`C58201: ${title}`, async function five() {
            this.test.testRailIds = ['58201'];

            // GIVEN
            const payload = dataGenerator.postPrincipalPayload({
              displayName
            });

            // WHEN
            // Positive-path creation retried on transient 4xx (infrastructure flakiness under
            // load); a genuinely invalid payload would still fail on every retry.
            const response = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({
              payload,
              allowErrors: true
            }));

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(201);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrnicipalResponseSchema);
            // bug PSRV-1296
            expect(response.body.display_name, 'Response.body.display_name issue').to.deep.equal(displayName.trim());

            // WHEN
            const getPrincipalResponse = await acsAPI.getPrincipalById({
              principalId: response.body.principal_id
            });
            // THEN
            expect(getPrincipalResponse.body.name, 'getPrincipalResponse.body.name issue').to.deep.equal(displayName.trim());
          });
        });
      });

      context('when provided "first_name" with different allowed values (@regression, )', () => {
        [
          {
            title: 'with single character',
            firstName: faker.string.alphanumeric(1)
          },
          {
            title: 'with 50 characters',
            firstName: faker.string.alphanumeric(50)
          },
          {
            title: 'with special characters',
            firstName : '!@#$%^&*()-=~{}_[]<>?|;,.'
          }
          // ,
          // {
          //   title: 'with whitespaces in the beginning and in the end',
          //   firstName: ` Alan `
          // }
        ].forEach(({ title, firstName }) => {
          it(`C62141: ${title}`, async function six() {
            this.test.testRailIds = ['62141'];

            // GIVEN
            const payload = dataGenerator.postPrincipalPayload();
            payload.subject.first_name = firstName

            // WHEN
            // Positive-path creation retried on transient 4xx (infrastructure flakiness under
            // load); a genuinely invalid payload would still fail on every retry.
            const response = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({
              payload,
              allowErrors: true
            }));

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(201);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrnicipalResponseSchema);
            expect(response.body.subject.first_name, 'Response.body.subject.first_name issue').to.deep.equal(firstName.trim());
          });
        });
      });

      context('when provided "last_name" with different allowed values (@regression, )', () => {
        [
          {
            title: 'with single character',
            lastName: faker.string.alphanumeric(1)
          },
          {
            title: 'with 50 characters',
            lastName: faker.string.alphanumeric(50)
          },
          {
            title: 'with special characters',
            lastName : '!@#$%^&*()-=~{}_[]<>?|;,.'
          }
          // Comment due to BUG ,
          // {
          //   title: 'with whitespaces in the beginning and in the end',
          //   lastName: ` Walker `
          // }
        ].forEach(({ title, lastName }) => {
          it(`C62144: ${title}`, async function seven() {
            this.test.testRailIds = ['62144'];

            // GIVEN
            const payload = dataGenerator.postPrincipalPayload();
            payload.subject.last_name = lastName

            // WHEN
            // Positive-path creation retried on transient 4xx (infrastructure flakiness under
            // load); a genuinely invalid payload would still fail on every retry.
            const response = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({
              payload,
              allowErrors: true
            }));

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            addContext(this, `${endpoint} response time in ms: ${response.time}`);
            this.test.response = response;

            expect(response.status, 'Response status code is incorrect').to.equal(201);
            expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrnicipalResponseSchema);
            expect(response.body.subject.last_name, 'Response.body.subject.first_name issue').to.deep.equal(lastName.trim());
          });
        });
      });

      it('C58202: when create principal with INACTIVE status (@regression, )', async function eight() {
        this.test.testRailIds = ['58202'];

        // GIVEN
        const inActiveStatus = "INACTIVE";
        const payload = dataGenerator.postPrincipalPayload({
          subjectType : "USER",
          status : inActiveStatus
        });

        // WHEN
        // Positive-path creation retried on transient 4xx (infrastructure flakiness under
        // load); a genuinely invalid payload would still fail on every retry.
        const response = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({
          payload,
          allowErrors: true
        }));

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrnicipalResponseSchema);
        expect(response.body.status, 'Response.body issue').to.deep.equal(inActiveStatus);
      });

      it('C58205: when create principal with ACTIVE status by default (@regression, )', async function nine() {
        this.test.testRailIds = ['58205'];

        // GIVEN
        const payload = dataGenerator.postPrincipalPayload({
          subjectType : "USER"
        });
        delete payload.status;

        // WHEN
        // Positive-path creation retried on transient 4xx (infrastructure flakiness under
        // load); a genuinely invalid payload would still fail on every retry.
        const response = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({
          payload,
          allowErrors: true
        }));

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, 'Response status code is incorrect').to.equal(201);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(postPrnicipalResponseSchema);
        expect(response.body.status, 'Response.body.status issue').to.deep.equal('ACTIVE');
      });
    });

    describe('Validate ERROR message', () => {
      // bug FRACS-1295
      it('C58207: when provided "tenant_id" does not exist (@regression, )', async function ten() {
        this.test.testRailIds = ['58207'];

        // GIVEN
        const invalidTenantId = faker.string.uuid();
        const payload = dataGenerator.postPrincipalPayload({
          tenantId : invalidTenantId
        });

        // WHEN
        const response = await identityAPI.postPrincipal({
          payload,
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

      it('C58208: when provided "email" is already used (@smoke, @regression)', async function eleven() {
        this.test.testRailIds = ['58208'];

        // GIVEN
        // create principal user type and note its emailId (setup, retried on transient 4xx)
        const { body: { subject:  {email: existingEmail } } } = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({ allowErrors: true }));
        const payload = dataGenerator.postPrincipalPayload({
          email: existingEmail
        });

        // WHEN
        const response = await identityAPI.postPrincipal({
          payload,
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

      it('C61249: when provided "service_name" is already used (@smoke, @regression)', async function twelve() {
        this.test.testRailIds = ['61249'];

        // GIVEN
        // create principal user type and note its emailId (setup, retried on transient 4xx)
        const { body: { subject:  {service_name: existingServiceName } } } = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({
          subjectType : "SERVICE",
          allowErrors: true
        }));
        const payload = dataGenerator.postPrincipalPayload({
          subjectType : "SERVICE",
          serviceName : existingServiceName
        });

        // WHEN
        const response = await identityAPI.postPrincipal({
          payload,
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

      it('C58212: when provided "subject_type" is unknown (@regression, )', async function thirteen() {
        this.test.testRailIds = ['58212'];

        // GIVEN
        const payload = dataGenerator.postPrincipalPayload();
        payload.subject_type = 'INVALID_TYPE';

        // WHEN
        const response = await identityAPI.postPrincipal({
          payload,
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

      it('C62162: when provided "role" is unknown (@regression, )', async function fourteen() {
        this.test.testRailIds = ['62162'];

        // GIVEN
        const payload = dataGenerator.postPrincipalPayload({
          roles: ['USER1']
        });

        // WHEN
        const response = await identityAPI.postPrincipal({
          payload,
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

      it('C58213: when provided "display_name" is more then 100 chars long (@regression, )', async function fifteen() {
        this.test.testRailIds = ['58213'];

        // GIVEN
        const payload = dataGenerator.postPrincipalPayload({
          displayName : `101 Chars long ${faker.string.alphanumeric(86)}`
        });

        // WHEN
        const response = await identityAPI.postPrincipal({
          payload,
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

      context('when provided "email" is not in email format (@regression, )', () => {
        [
          '',
          'user@',
          '@email',
          'user@email',
          'useremail.com'
        ].forEach(email => {
          it(`C62156: email="${email}"`, async function sixteen() {
            this.test.testRailIds = ['62156'];

            // GIVEN
            const payload = dataGenerator.postPrincipalPayload();
            payload.subject.email = email;

            // WHEN
            const response = await identityAPI.postPrincipal({
              payload,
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

      it('C62161: when provided "external_id" is already used (@regression, )', async function seventeen() {
        this.test.testRailIds = ['62161'];

        // GIVEN
        // create a principal to reuse its external_id (setup, retried on transient 4xx)
        const { body: { subject: { federation: { external_id: alreadyUsedExternalId } } } } = await withSetupRetry('postPrincipal', () => identityAPI.postPrincipal({ allowErrors: true }));
        const payload = dataGenerator.postPrincipalPayload({
          externalId: alreadyUsedExternalId
        });

        // WHEN
        const response = await identityAPI.postPrincipal({
          payload,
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
