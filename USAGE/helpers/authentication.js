// Utils
const { v4: uuidv4 } = require('uuid');
const { config, jwt } = require('./common_libs');

const eapiAuthentication = async function (principalID) {
    const eapiPKPrincipal = await config.get('notify_eapi_token.eapi_pk_principal_id');
    const eapiPKTokenIssuer = await config.get('notify_eapi_token.eapi_token_issuer');
    const eapiPKAlgorithm = await config.get('notify_eapi_token.eapi_pk_algorithm');
    const eapiPKName = await config.get('notify_eapi_token.eapi_pk_name');
    const eapiPK = await config.get('notify_eapi_token.notify_eapi_pk');
    const eapiTenantID = await config.get('account_details.tenant_id');

    const currentDate = Date.now();
    const expirationDate = new Date(currentDate + 60 * 60000).getTime();
    const payload = {
        sub: eapiPKPrincipal,
        iat: Math.floor(currentDate / 1000),
        jti: uuidv4(),
        iss: eapiPKTokenIssuer,
        exp: Math.floor(expirationDate / 1000),
        tenant_id: eapiTenantID,
        login_as: principalID
    };
    const signOptions = {
        algorithm: eapiPKAlgorithm,
        keyid: eapiPKName
    }
 
    const pk = eapiPK
    // The replace is needed to respect the PK new lines \n
    const authenticationToken = jwt.sign(payload, pk.replace(/\\n/g, '\n'), signOptions);
    return authenticationToken;
}

module.exports = {
    eapiAuthentication
};