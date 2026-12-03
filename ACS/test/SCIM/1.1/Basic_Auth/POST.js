/* eslint-disable no-unused-vars */
const ScimAPI = require('../../../../helpers/apis/SCIM/1.1');
const AcsAPI = require('../../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../../helpers/apis/Identity/1.1/db_crud_operations');
const { config, addContext, expect, faker } = require('../../../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../../../helpers/utils');
/* eslint-enable no-unused-vars */

const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();
const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
let servicePrincipalId;
const LOGIN_PRINCIPAL_ID = 1;
const registrationId = 1;

// const LOGIN_PRINCIPAL_ID = config.get('account_details.principal_id');
// const registrationId = config.get('apis.acs_identity.registration_id');

describe.skip('Validate Basic Auth via @SCIM', () => {
  const endpoint = 'POST /scim/v2/Users';
  const username = `${faker.word.words(1)}`
  const password = "scim1234";
  let scimAPI;

  after('delete created test data', async () => {

    await acsDbCrudAPI.deleteAccountsAndRelatedData([...acsAPI.created_account_ids, ...scimAPI.created_account_ids]);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData([...identityAPI.created_principal_ids, ...scimAPI.created_principal_ids]);

  });

  before('get service principal', async () => {

    // create a principal that will be authenticated
    const { body: { principal_id: servicePrincipal}} = await identityAPI.postPrincipal({
      subjectType: 'SERVICE',
      roles: ['SCIM_USER','TENANT_ADMIN']
    });
    servicePrincipalId = servicePrincipal
    await identityAPI.postPrincipalsCredentials({
      principalId : servicePrincipal,
      payload: {
        new_password: password,
        expiration_overlap: 84000,
        expiration_days: 100
      },
      allowErrors: true
    });

    await identityDbCrudAPI.patchPrincipalUserName({
      payload : {"username": username},
      principalId: servicePrincipal
    });


  });

  [
    { run: 'Identity' },
    { run: 'WEB' },
    { run: 'proxy' }
  ].forEach(({ run }) => {
  describe(`${endpoint} - ${run} run`, () => {

    before('get URL', async () => {
      // URL2 no longer needed since scimAPI is created once in outer before() hook
      // Don't recreate scimAPI - reuse the existing instance to preserve tracked IDs
      // scimAPI = new ScimAPI({ URL2 });
    });

    it('C104376: should retive user details using scim basic auth (@regression, )', async function one() {
      this.test.testRailIds = ['104376'];

      // GIVEN
      await identityAPI.patchSSORelyingPartyRegistration({
        registrationId,
        payload: [
          { op: 'replace', path: '/scim_manager_principal_id',value: servicePrincipalId }
        ]
      });


      // WHEN
      const response = await scimAPI.getV2UserByID({
        id: LOGIN_PRINCIPAL_ID,
        authorized: false,
        additionalHeaders: { authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` }
      });

      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects =[{ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) }];

      // THEN
      expect(response.status, `"${endpoint}" response status code is incorrect`).to.equal(200);
      expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      await identityAPI.patchSSORelyingPartyRegistration({
        registrationId,
        payload: [
          { op: 'remove', path: '/scim_manager_principal_id',value: servicePrincipalId }
        ]
      });
    });

    it('C104385: should not retive user details using scim basic auth (@regression)', async function one() {
      this.test.testRailIds = ['104385'];

      // GIVEN
      await identityAPI.patchSSORelyingPartyRegistration({
        registrationId,
        payload: [
          { op: 'remove', path: '/scim_manager_principal_id' }
        ]
      });

      // WHEN
      const response = await scimAPI.getV2UserByID({
        id: LOGIN_PRINCIPAL_ID,
        authorized : false,
        additionalHeaders: { authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` }  ,
        allowErrors:true
      });

      addContext(this, { title: `"${endpoint}" response`, value: obfuscateSensitiveData(response) });
      this.test.capturedDataObjects =[{ name: `"${endpoint}" response`, value: obfuscateSensitiveData(response) }];

      // THEN
      expect(response, 'Response is not an Error').to.be.an('error');
      expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
    });
  });
});
});
