const { parseStringPromise, Builder } = require('xml2js');
const path = require('path');
const { config, faker, readFileAsync } = require('../../../../common_libs');

function postPrincipalPayload ({ tenantId = config.get('account_details.tenant_id'), tenanted = true, status = 'ACTIVE', subjectType = 'USER', jobTitle, displayName, email, firstName, lastName, externalSystemUrl, externalId, externalUsername, clientName, serviceName, teamName, roles } = {}) {
  const payload = {
    status,
    subject_type: subjectType
  };
  if (tenanted) payload.tenant_id = tenantId;
  if (subjectType === 'USER') {
    const userFirstName = firstName || faker.person.firstName();
    const userLastName = lastName || faker.person.lastName();
    const userEmail = email || `${userFirstName}.${userLastName}.${Date.now()}@gmail.com`;
    payload.subject = {
      first_name: userFirstName,
      last_name: userLastName,
      email: userEmail,
      job_title: jobTitle || faker.person.jobTitle(),
      federation: {
        external_system: externalSystemUrl || config.get('apis.acs_identity.external_system'),
        external_id: externalId || userEmail,
        external_username: externalUsername || userEmail
      }
    }
  }
  if (subjectType === 'SERVICE') {
    payload.subject = {
      service_name: serviceName || `Service Name ${Date.now()}`,
    }
  }
  if (subjectType === 'API_CLIENT') {
    payload.subject = {
      client_name: clientName || `Test API Client Name ${faker.string.uuid()}`,
    }
  }
  if (subjectType === 'TEAM') {
    payload.subject = {
      team_name: teamName || `Test Team Name ${faker.string.uuid()}`,
    }
  }
  if (subjectType === 'USER') {
    payload.display_name = displayName || `${payload.subject.first_name} ${payload.subject.last_name}`
  } else {
    payload.display_name = displayName || payload.subject.client_name || payload.subject.service_name || payload.subject.team_name
  }
  if (roles) payload.roles = roles;
  return payload;
}

function postPrincipalUserPayload ({ firstName, lastName, displayName, emailAddress, jobTitle, accountId, externalSystem, externalId, externalUsername, platformRoleNames, accountRoleNames, genericAttributes }) {
  const userFirstName = firstName || faker.person.firstName();
  const userLastName = lastName || faker.person.lastName();
  const userEmail = emailAddress || `${userFirstName}.${userLastName}.${Date.now()}@gmail.com`;
  const payload = {
    first_name: userFirstName,
    last_name: userLastName,
    email_address: userEmail,
    external_id: externalId || userEmail,
    account_id: accountId
  };
  if (displayName) payload.display_name = displayName;
  if (jobTitle) payload.job_title = jobTitle;
  if (externalSystem) payload.external_system = externalSystem;
  if (externalUsername) payload.external_username = externalUsername;
  if (platformRoleNames) payload.platform_role_names = platformRoleNames;
  if (accountRoleNames) payload.account_role_names = accountRoleNames;
  if (genericAttributes) payload.generic_attributes = genericAttributes;
  return payload;
}

function postFederationPayload ({ principalId, registrationId, externalId }) {
  return {
    principal_id: principalId,
    registration_id: registrationId,
    external_id: externalId || `test.external_id_${faker.internet.email()}`
  }
}

function postKeyPayload ({ keyName, issuer, tenantId, principalId, startDate, endDate } = {}) {
  const payload = {
    key_name: keyName || `key_name_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`,
    issuer: issuer || `issuer_${faker.number.int({ min: 100, max: 999 })}_${Date.now()}`
  };
  if (tenantId) payload.tenant_id = tenantId;
  if (principalId) payload.principal_id = principalId;
  if (startDate) payload.start_date = startDate;
  if (endDate) payload.end_date = endDate;
  return payload;
}

function postKeyRotatePayload ({ keyName, issuer, tenantId, principalId, startDate, endDate } = {}) {
  const payload = {};
  if (keyName) payload.key_name = keyName;
  if (issuer) payload.issuer = issuer;
  if (tenantId) payload.tenant_id = tenantId;
  if (principalId) payload.principal_id = principalId;
  if (startDate) payload.start_date = startDate;
  if (endDate) payload.end_date = endDate;
  return payload;
}

async function buildSSORelyingPartyRegistrationMetadataXML (entityId = faker.string.alphanumeric(20)) {
  const template = await readFileAsync(path.join(__dirname, `./xml/SSORelyingPartyRegistrationMetadata.xml`), { encoding: 'utf-8' })
  const obj = await parseStringPromise(template);
  obj["md:EntityDescriptor"].$.entityID = `http://www.okta.com/${entityId}`;
  obj["md:EntityDescriptor"]["md:IDPSSODescriptor"]["0"]["md:KeyDescriptor"]["0"]["ds:KeyInfo"]["0"]["ds:X509Data"]["0"]["ds:X509Certificate"]["0"] = 'MIIFdjCCA14CCQD/Gydzhu6NxzANBgkqhkiG9w0BAQsFADB9MQswCQYDVQQGEwJVQTENMAsGA1UECAwES3lpdjENMAsGA1UEBwwES3lpdjEPMA0GA1UECgwGVGVzdGVyMQ0wCwYDVQQLDARjb25zMRIwEAYDVQQDDAlUZXN0IFRlc3QxHDAaBgkqhkiG9w0BCQEWDXRlc3RAdGVzdC5jb20wHhcNMjMwMTIwMTMwMTU3WhcNMjQwMTIwMTMwMTU3WjB9MQswCQYDVQQGEwJVQTENMAsGA1UECAwES3lpdjENMAsGA1UEBwwES3lpdjEPMA0GA1UECgwGVGVzdGVyMQ0wCwYDVQQLDARjb25zMRIwEAYDVQQDDAlUZXN0IFRlc3QxHDAaBgkqhkiG9w0BCQEWDXRlc3RAdGVzdC5jb20wggIiMA0GCSqGSIb3DQEBAQUAA4ICDwAwggIKAoICAQCyHooE2NiaKfVN4DxeJZmOGLknjjZGIbla6QO0Gff6cuQZqMJv7HtzVWlllsivG78zHyGRAvUSzi5feJRJs45gIOQEKQmeGvMzguPRSNTAX0i4/YRJrXsraSbAyz7xnLoQXhIAhlVQpSF3EDUIhKu4DU8Z633K+vDbuvPB32V4msHx13XM9jumXSgM6UatmpLYretqwXeKIT0egTeXnIeqGR/MKm71g3yxfjQfWA20Ha/n6ZNnamoAFZANkSdRqGFygFIrTWntRzRtbzMQYo5u/h2DCd0UJNIxywf3Kk7ktjVqx3mcq5wqA7FocoL3CYYXezwKvAHLOJXSSyOYmouzry6nHVFVKGTBlNReBRlTH/SbtCIpCdNcPXsKBuZ39ZgrWeGfegSFY/EoYWMT5kpV/AlNcpRAPhWC19FdggdvRpsDIAu3SJ+7MVM7k+hU8v2rUdZBLj/D82Smndve671/GsfJqtfjaoWIMtrfHTFapQwcEXDTVNSb4J95wusZ0Rj2j/hqcAw7Khz4nN4dLm5mFjA4ruXFvNFPxxJA54OzLe3hMUmZBWgRbmYLfJqERRWexOBx77pGNjc7YsM9sOWJ13u1NKXDcX9VQg+oUDeuX5mqa826lv422hbSD4FgrC2mkxj+RKg2aza4UGMqiEy5WCiWXg2HrmRTCC8OUvQClQIDAQABMA0GCSqGSIb3DQEBCwUAA4ICAQCt6qNFhKm5b+oFzdCM2KCRPpgd+zu3lbHN5LAX5zjT+FSLX3xqk+Lwd6vSZIQ1KrISESggynlu+Fhxlyr6PgbefOjDTj+qm+TRwLVQoE2NcLOvJreUakLup+balnIZCxeKxSbW9sMymDgXtVxmiT8WibtgZ1jPyok9YwPAvcZ6JjiUP9uu42UVamcS72Ka2PJWIQp6T9vuL6ajFpiFshNXaKIJstjhcUI5XS0DuG5VtfvxzaWf6uyuPuh0Svtyi//Kc+L4LdNqGu9vgtJVh6rShPeQYKw69AlpYFIY8EVANK+9uYTdjj9TSCkVZyGTg7ILSj8s65b4kKttH6QiyurpFBKu300ck4cD1+Z9/0JDWpiYv6dRxQ0v4/dtuwDjfxhAfcXVm+Z72ny/g5Fdh5t+qL0R3hhXH5QHJAy57axvKbmySLSuxrVV2C4AwHnVU31Dh7WwO5u9Ck58vjhVuZvzfOvUaty3BHw/rtHjw3/hAOBX/rfD89W3mgNu+ogxcqTB1JupfO/9AfNXy22JBcsoGO4ehRR2XsWEEOt331hKWHfhHBMDLj2oJiVu1jleQ1M5ie6Woborzkj8oO9kELp6tVEQ/OpXgIP0gUPOkG71O7BvE6nrbUwTx5AH1z3LQ3TLbG1ZKecSRwCoKWlM70e7Fl0ZBF6cLAA1Dsk10155VQ=='
  obj["md:EntityDescriptor"]["md:IDPSSODescriptor"]["0"]["md:SingleSignOnService"]["0"].$.Location = `https://my.okta.com/app/my-app/${entityId}/sso/saml`;
  obj["md:EntityDescriptor"]["md:IDPSSODescriptor"]["0"]["md:SingleSignOnService"]["1"].$.Location = `https://my.okta.com/app/my-app/${entityId}/sso/saml`;
  return new Builder({ xmldec: { version: '1.0', encoding: 'UTF-8' } }).buildObject(obj);
}

async function postRegistrationPayload ({
  externalSystem,
  tenantId,
  name,
  decryptionKeySsmPropertyName,
  decryptionCertSsmPropertyName,
  samlEmailAttrName,
  samlFirstnameAttrName,
  samlLastnameAttrName,
  samlAssertionConsumerServiceLocation,
  samlValidRecipientsUrl,
  samlValidAudiencesUrl,
  registrationmetadata
} = {}) {
  const randomString = faker.string.alphanumeric(20);
  const payload = {
    external_system: externalSystem || `http://www.okta.com/${randomString}`,
    tenant_id: tenantId || config.get('account_details.tenant_id'),
    name: name || `QA Test SSO Relying Party Reg ${Date.now()}`,
    saml_email_attr_name: samlEmailAttrName || `saml_email_attr_name_${Date.now()}`,
    registrationmetadata: registrationmetadata || [{
      priority: 0,
      metadata: await buildSSORelyingPartyRegistrationMetadataXML(randomString)
    }]
  };
  if (decryptionKeySsmPropertyName) payload.decryption_key_ssm_property_name = decryptionKeySsmPropertyName;
  if (decryptionCertSsmPropertyName) payload.decryption_cert_ssm_property_name = decryptionCertSsmPropertyName;
  if (samlFirstnameAttrName) payload.saml_firstname_attr_name = samlFirstnameAttrName;
  if (samlLastnameAttrName) payload.saml_lastname_attr_name = samlLastnameAttrName;
  if (samlAssertionConsumerServiceLocation) payload.saml_assertion_consumer_service_location = samlAssertionConsumerServiceLocation;
  if (samlValidRecipientsUrl) payload.saml_valid_recipients_url = samlValidRecipientsUrl;
  if (samlValidAudiencesUrl) payload.saml_valid_audiences_url = samlValidAudiencesUrl;
  return payload;
}

module.exports = {
  postPrincipalPayload,
  postPrincipalUserPayload,
  postFederationPayload,
  postKeyPayload,
  postKeyRotatePayload,
  buildSSORelyingPartyRegistrationMetadataXML,
  postRegistrationPayload
};
