const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require('uuid');

function identityAuthentication({ subject, key, loginAs, loginAsEmail, loginAsExternalId }) {
  const currentDate = Date.now();
  const expirationDate = new Date(currentDate + 60 * 60000).getTime();
  const payload = {
    iat: Math.floor(currentDate / 1000),
    jti: uuidv4(),
    iss: key.issuer,
    exp: Math.floor(expirationDate / 1000)
  };
  if (subject.principal_id) payload.sub = subject.principal_id;
  if (subject.tenant.tenant_id) payload.tenant_id = subject.tenant.tenant_id;
  if (loginAs) payload.login_as = loginAs;
  if (loginAsEmail) payload.login_as_email = loginAsEmail;
  if (loginAsExternalId) payload.login_as_external_id = loginAsExternalId;
  const signOptions = {
    algorithm: key.algorithm,
    keyid: key.key_name
  }

  const pk = key.private_encoded_value;
  // The replace is needed to respect the PK new lines \n
  return jwt.sign(payload, pk.replace(/\\n/g, '\n'), signOptions);
}

module.exports = {
  identityAuthentication
};
