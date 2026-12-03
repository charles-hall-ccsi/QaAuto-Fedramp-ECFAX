const { config, expect, addContext, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData, skip } = require('../../../../helpers/utils');
const getAuthenticationStateSchema = require('../../../../helpers/apis/Identity/1.1/validation_schema/authenticationState');

const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const ScimAPI = require('../../../../helpers/apis/SCIM/1.1');
const { createPrincipalWithRetry } = require('../../../../helpers/apis/Identity/1.1/setupHelpers');

const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();
let scimAPI;
const identityDbCrudAPI = new IdentityDbCrudAPI();
let servicePrincipalId;
let tenantId

describe(`Authentication State (@regression)`, () => {
  // let principalId  
  before('create principal credentials if needed', async function () {
    tenantId = config.get('account_details.tenant_id');
    const URL2 = config.get('apis.acs_identity.baseUrl');
    scimAPI = new ScimAPI({ URL2 });
    // create a principal that will be authenticated.
    // Skip SCIM_USER/ONBOARDING roles: the API forbids a caller from assigning platform
    // roles it does not itself hold, and the automation user lacks these roles.
    const SKIPPED_ROLES = ['SCIM_USER', 'ONBOARDING'];
    const requestedRoles = ['SCIM_USER'].filter(role => !SKIPPED_ROLES.includes(role));
    // precondition (SUT is authn_state GET/lock/unlock); retry-resilient against transient 4xx.
    const { principal_id: servicePrincipal } = await createPrincipalWithRetry(identityAPI, {
      subjectType: 'SERVICE',
      tenantId,
      ...(requestedRoles.length ? { roles: requestedRoles } : {})
    });
    servicePrincipalId = servicePrincipal

    const credentialsResponse = await identityAPI.postPrincipalsCredentials({
      principalId: servicePrincipalId,
      payload: {
        new_password: "auth1234",
        expiration_overlap: 84000,
        expiration_days: 180
      },
      allowErrors: true
    });
    // The authn_state record only exists once the principal has a credential and has
    // attempted a SCIM Basic login (below). Without it GET/lock/unlock authn_state all
    // return 404. In gctest the automation principal gets 403 "Access Denied" on
    // POST /principals/{id}/credentials (same in credentials/POST.js), so the
    // precondition cannot be built there: skip with a reason instead of failing on a 404.
    if (credentialsResponse.status === 403) {
      skip(this, `Cannot create principal credentials in '${config.get('pure_env') || process.env.NODE_ENV}': POST /principals/{id}/credentials returned 403 for the automation principal, so no authn_state exists (x-correlation-id ${credentialsResponse.response.headers['x-correlation-id']})`);
      return;
    }
    if (credentialsResponse.status >= 400) {
      throw new Error(`Setup postPrincipalsCredentials failed with status ${credentialsResponse.status}: ${credentialsResponse.response ? credentialsResponse.response.text : credentialsResponse.message}`);
    }

    await identityDbCrudAPI.patchPrincipalUserName({
      payload: { "username": "auth-user" },
      principalId: servicePrincipalId
    });

    await scimAPI.getV2UserByID({
      id: servicePrincipalId,
      allowErrors: true,
      authorized: false,
      additionalHeaders: { authorization: `Basic ${Buffer.from(`auth-user:123456`).toString('base64')}` },
    });
  });

  after('delete created test data', async () => {

    await identityDbCrudAPI.deletePasswordAlgos(identityAPI.created_passwordAlgo_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  describe(`Lock Authentication State`, () => {
    const endpoint = 'POST /principals/{principal_id}/authn_state/lock';

    describe(`${endpoint}`, () => {
      it(`C102710: Should lock Authentication State for principal @authn`, async function () {
        this.test.testRailIds = ['102710'];

        // GIVEN
        const correlationId = faker.string.uuid();
        const dateLockedUntil = new Date();
        dateLockedUntil.setDate(dateLockedUntil.getDate() + 1);
        // dateLockedUntil = moment().add(1, 'day').format('YYYY-MM-DDTHH:mm:ss');


        // WHEN
        const response = await identityAPI.postAuthenticationStateLock({
          principalId: servicePrincipalId,
          dateLockedUntil,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        })

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // AND
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAuthenticationStateSchema);
        expect(response.body.principal_id).to.equal(servicePrincipalId);
        expect(new Date(response.body.locked_until_ts).getTime(), "not locked until 1 day").to.equal(dateLockedUntil.getTime());

      })
    })
  })

  describe(`Unlock Authentication State`, () => {
    const endpoint = 'POST /principals/{principal_id}/authn_state/unlock';

    describe(`${endpoint}`, () => {
      it(`C102709: Should Unlock Authentication State for principal @authn`, async function () {
        this.test.testRailIds = ['102709'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.postAuthenticationStateUnlock({
          principalId: servicePrincipalId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        })

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // AND
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAuthenticationStateSchema);
        expect(response.body.principal_id).to.equal(servicePrincipalId)
      })
    })
  })

  describe(`GET Authentication State`, () => {
    const endpoint = 'GET /principals/{principal_id}/authn_state';

    describe(`${endpoint}`, () => {
      it(`C102708: Should Retrieve Authentication State for principal @charles`, async function () {
        this.test.testRailIds = ['102708'];

        // GIVEN
        const correlationId = faker.string.uuid();

        // WHEN
        const response = await identityAPI.getAuthenticationState({
          principalId: servicePrincipalId,
          additionalHeaders: { 'X-Correlation-Id': correlationId }
        })

        // THEN
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // AND
        // validate response
        expect(response.status, 'Response status code is incorrect').to.equal(200);
        expect(response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
        expect(response.headers['x-correlation-id']).to.be.a.uuid();
        expect(response.body, 'Response.body not passed validation').to.be.jsonSchema(getAuthenticationStateSchema);
        expect(response.body.principal_id).to.equal(servicePrincipalId)
      })
    })
  })
})
