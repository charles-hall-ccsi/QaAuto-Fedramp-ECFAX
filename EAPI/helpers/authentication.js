const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require('uuid');

// Utils
const { config } = require('./common_libs');
const CONFIG = require('../config/constants');

const FAX_USER = config.get(CONFIG.ACCOUNT.DETAILS);

const eapiAuthentication = async ({ principalId, pkPrincipalID, tokenIssuer, tenantId, algorithm, keyId, expiration, loginAsEmail, loginAs } = {}) => {
    // Read fresh from config at call time since values are populated by globalHooks
    const faxUser = config.get(CONFIG.ACCOUNT.DETAILS);
    const currentDate = Date.now();
    const expirationDate = new Date(currentDate + 60 * 60000).getTime();
    const payload = {
        sub: pkPrincipalID || faxUser.eapi_pk_principal_id,
        iat: Math.floor(currentDate / 1000),
        jti: uuidv4(),
        iss: tokenIssuer || faxUser.eapi_token_issuer,
        exp: expiration || Math.floor(expirationDate / 1000),
        tenant_id: tenantId || faxUser.tenant_id
    };

    // Use login_as (principal ID) if provided, otherwise use login_as_email
    if (loginAs) {
        payload.login_as = loginAs;
    } else {
        payload.login_as_email = loginAsEmail || faxUser.email;
    }

    const signOptions = {
        algorithm: algorithm || faxUser.eapi_pk_algorithm,
        keyid: keyId || faxUser.eapi_pk_name
    }

    const pk = faxUser.eapi_pk
    if (!pk) {
        throw new Error('eAPI private key (account_details.eapi_pk) is not configured for this environment');
    }
    // The replace is needed to respect the PK new lines \n
    const authenticationToken = jwt.sign(payload, pk.replace(/\\n/g, '\n'), signOptions);
    return authenticationToken;
}

module.exports = {
    eapiAuthentication
};