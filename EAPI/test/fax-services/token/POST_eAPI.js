const { v4: uuidv4 } = require('uuid');
const jwt = require('jsonwebtoken');
const { expect, addContext, config, faker } = require('../../../helpers/common_libs');

const TokenAPI = require('../../../helpers/services/tokenAPI');
const { obfuscateSensitiveData } = require('../../../helpers/utils');

const FAX_USER = config.get('account_details');

describe('POST /tokens @token_eapi @regression @reg4 ', async () => {
  const endpoint = 'POST /tokens';

  before(function () {
    // eapi_pk is sourced from SSM/env at runtime (see globalHooks). Environments without it
    // (e.g. preprod/prod) cannot sign the eAPI JWT, so skip the whole suite rather than throw.
    const pk = config.get('account_details').eapi_pk;
    if (!pk || !pk.includes('PRIVATE KEY')) {
      this.skip();
    }
  });

  it('C47491 > should generate the JWT ', async function() {
    this.test.testRailIds = ['47491'];

    // WHEN
    const userToken = await TokenAPI.getTokenEAPI();

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(userToken) });
    this.test.response = userToken;
    expect(userToken).to.be.a('string');
  })

  it('C47492 >  should NOT generate the JWT for non-existing principal id ', async function() {
    this.test.testRailIds = ['47492'];


    const nonExistingEmail = `${faker.name.firstName()}.${faker.name.lastName()}@yopmail.com`;

    // WHEN
    const userToken = await TokenAPI.getTokenEAPI({
      loginAsEmail: nonExistingEmail,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(userToken) });
    this.test.response = userToken;
    expect(userToken.status).to.equal(401);
    expect(userToken.response.body[0].error_message).to.include('Target principal not found with email');
    expect(userToken.response.body[0].error_message).to.include(nonExistingEmail);
  })

  it('C47493 > should NOT generate the JWT for another principal id ', async function() {
    this.test.testRailIds = ['47493'];


    const randomPrincipalId = faker.random.uuid();

    // WHEN
    const userToken = await TokenAPI.getTokenEAPI({
      loginAs: randomPrincipalId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(userToken) });
    this.test.response = userToken;
    expect(userToken.status).to.equal(401);
    expect(userToken.response.body[0].error_message).to.include('Target principal not found with id');
    expect(userToken.response.body[0].error_message).to.include(randomPrincipalId);
  })

  it('C48081 > should NOT generate the JWT for wrong PK principal id ', async function() {
    this.test.testRailIds = ['48081'];

    const anotherPrincipalId = FAX_USER.principal_id;
    const expectedError = [
      {
        "error_message": `Unable to perform JWT Authentication`
      }
    ]

    // WHEN
    const userToken = await TokenAPI.getTokenEAPI({
      pkPrincipalID: anotherPrincipalId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(userToken) });
    this.test.response = userToken;
    expect(userToken.status).to.equal(401);
    expect(userToken.response.body).to.deep.equal(expectedError)
  })

  it('C48082 > should NOT generate the JWT for wrong token issuer', async function() {
    this.test.testRailIds = ['48082'];

    const tokenIssuer = 'invalid';
    const expectedError = [
      {
        "error_message": `Unable to perform JWT Authentication`
      }
    ]

    // WHEN
    const userToken = await TokenAPI.getTokenEAPI({
      tokenIssuer,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(userToken) });
    this.test.response = userToken;
    expect(userToken.status).to.equal(401);
    expect(userToken.response.body).to.deep.equal(expectedError)
  })

  it('C48083 > should NOT generate the JWT for wrong tenant id', async function() {
    this.test.testRailIds = ['48083'];

    const tenantId = faker.random.uuid();

    // WHEN
    const userToken = await TokenAPI.getTokenEAPI({
      tenantId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(userToken) });
    this.test.response = userToken;
    expect(userToken.status).to.equal(401);
    expect(userToken.response.body[0].error_message).to.include(tenantId);
  })

  it('C105893 > should NOT generate the JWT for wrong key id', async function() {
    this.test.testRailIds = ['105893'];

    const keyId = 'invalid'
    const expectedError = [
      {
        "error_message": `Unable to perform JWT Authentication`
      }
    ]

    // WHEN
    const userToken = await TokenAPI.getTokenEAPI({
      keyId,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(userToken) });
    this.test.response = userToken;
    expect(userToken.status).to.equal(401);
    expect(userToken.response.body).to.deep.equal(expectedError)
  })

  it(`C124741 > should NOT generate the JWT if missing 'expired' field`, async function() {
    this.test.testRailIds = ['124741'];

    // GIVEN
    const expectedError = [
      {
        "error_message": `Unable to perform JWT Authentication`
      }
    ]
    // Read fresh from config since eapi_pk is populated from SSM by globalHooks
    const faxUser = config.get('account_details');
    const currentDate = Date.now();
    const expirationDate = new Date(currentDate + 60 * 60000).getTime();
    const payload = {
      sub: faxUser.eapi_pk_principal_id,
      iat: Math.floor(currentDate / 1000),
      jti: uuidv4(),
      iss: faxUser.eapi_token_issuer,
      exp: Math.floor(expirationDate / 1000),
      tenant_id: faxUser.tenant_id,
      login_as: faxUser.eapi_principal_id
    };
    delete payload.exp;
    const signOptions = {
      algorithm: faxUser.eapi_pk_algorithm,
      keyid: faxUser.eapi_pk_name
    }

    const pk = faxUser.eapi_pk
    // The replace is needed to respect the PK new lines \n
    const authenticationToken = jwt.sign(payload, pk.replace(/\\n/g, '\n'), signOptions);

    // WHEN
    const userToken = await TokenAPI.getTokenEAPI({
      token: authenticationToken,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(userToken) });
    this.test.response = userToken;
    expect(userToken.status).to.equal(401);
    expect(userToken.response.body).to.deep.equal(expectedError);
  })

  it(`C124743 > should NOT generate the JWT if passing invalid value for 'expired' field`, async function() {
    this.test.testRailIds = ['124743'];

    // GIVEN
    const expectedError = [
      {
        "error_message": `Unable to perform JWT Authentication`
      }
    ]
    // WHEN
    const userToken = await TokenAPI.getTokenEAPI({
      expiration: 123456,
      allowErrors: true
    });

    // THEN
    addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(userToken) });
    this.test.response = userToken;
    expect(userToken.status).to.equal(401);
    expect(userToken.response.body).to.deep.equal(expectedError);
  })
})