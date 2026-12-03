const { config, format } = require('../../../common_libs');
const { request } = require('../../../http');
const endpoints = require('./endpoints');
const dataGenerator = require('./datasource/payloadGenerator');
const authentication = require("../../../authentication");

const URL = config.get('apis.acs_identity.baseUrl');

class Identity {
  constructor () {
    this.url = URL;
    this.created_principal_ids = [];
    this.created_key_ids = [];
    this.created_registration_ids = [];
    this.created_registrationmetadata_ids = [];
    this.created_passwordAlgo_ids = [];
  }

  static authHeader () {
    const token = config.get('apis.jwt.access_token');
    return { authorization: `Bearer ${token}` };
  }

  static authHeader2 () {
    const token = config.get('apis.acs_identity.access_token');
    console.log("token in authHeader2", token)
    return { authorization: `Bearer ${token}` };
  }

  async getTenant ({ tenantId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.tenants_tenantId, { tenant_id: tenantId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async putTenant ({ tenantId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PUT',
      url: format(this.url + endpoints.tenants_tenantId, { tenant_id: tenantId }),
      payload,
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getFullAuthToken({ additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.fullauthtoken), 
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postLoginJWT ({ subject, key, loginAs, loginAsEmail, loginAsExternalId, issueLiteToken = false, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: this.url + endpoints.login_jwt,
      type: 'text',
      parameters: {
        ...(issueLiteToken ? { issue_lite_token: issueLiteToken } : {})       
      },
      payload: authentication.identityAuthentication({ subject, key, loginAs, loginAsEmail, loginAsExternalId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getFederations ({ parameters = {}, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: this.url + endpoints.federations,
      parameters,
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postFederation ({ payload, principalId, registrationId, externalId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: this.url + endpoints.federations,
      payload: payload || dataGenerator.postFederationPayload({ principalId, registrationId, externalId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getFederation ({ federationId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.federations_federationId, { federation_id: federationId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async deleteFederation ({ federationId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(this.url + endpoints.federations_federationId, { federation_id: federationId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getFederationByPrincipal ({ principalId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.principals_federations, { principal_id: principalId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async putPrincipalRoles ({ principalId, roleNames, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PUT',
      url: format(this.url + endpoints.principals_principalId_roles, { principal_id: principalId }),
      payload: {
        role_names: roleNames
      },
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getRoles ({ additionalHeaders, authorized = true, allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: this.url + endpoints.roles,
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getRolePermissions ({ roleId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.roles_roleId_permissions, { role_id: roleId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postRolePermission ({ roleId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: format(this.url + endpoints.roles_roleId_permissions, { role_id: roleId }),
      payload,
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async deleteRolePermission ({ roleId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(this.url + endpoints.roles_roleId_permissions, { role_id: roleId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getControlpoints ({ additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: this.url + endpoints.controlpoints,
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postPrincipal ({
    payload,
    tenantId,
    tenanted,
    status,
    subjectType,
    jobTitle,
    displayName,
    email,
    firstName,
    lastName,
    externalSystemUrl,
    externalId,
    externalUsername,
    clientName,
    serviceName,
    teamName,
    roles,
    additionalHeaders, authorized = true, allowErrors = false
  } = {}) {
    const response = await request({
      method: 'POST',
      url: this.url + endpoints.principals,
      payload: payload || dataGenerator.postPrincipalPayload({ tenantId, tenanted, status, subjectType,jobTitle, displayName, email, firstName, lastName, externalSystemUrl, externalId, externalUsername, clientName, serviceName, teamName, roles }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.principal_id) {
      this.created_principal_ids.push(response.body.principal_id);
    }
    return response;
  }

  async postPrincipalsUsers ({
    payload,
    firstName,
    lastName,
    displayName,
    emailAddress,
    jobTitle,
    accountId,
    externalSystem,
    externalId,
    externalUsername,
    platformRoleNames,
    accountRoleNames,
    genericAttributes,
    additionalHeaders, authorized = true, allowErrors = false
  } = {}) {
    const response = await request({
      method: 'POST',
      url: this.url + endpoints.principals_users,
      payload: payload || dataGenerator.postPrincipalUserPayload({ firstName, lastName, displayName, emailAddress, jobTitle, accountId, externalSystem, externalId, externalUsername, platformRoleNames, accountRoleNames, genericAttributes }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,     
      allowErrors
    });
    if (response.body && response.body.principal_id) {
      this.created_principal_ids.push(response.body.principal_id);
    }
    return response;
  }

  async getPrincipal ({ principalId, additionalHeaders, authorized = true, allowErrors = false, logs = true }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.principals_principalId, { principal_id: principalId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
      logs
    });
  }

  async getPrincipals ({ tenantId, name, subjectType, page, size, sort, status, additionalHeaders, authorized = true, allowErrors = false } = {}) {
      return request({          
      method: 'GET',
      url: this.url + endpoints.principals,
      parameters: {
        ...(tenantId ? { tenant_id: tenantId } : {}),
        ...(name ? { name } : {}),
        ...(subjectType ? { subject_type: subjectType } : {}),
        ...(page ? { page } : {}),
        ...(size ? { size } : {}),
        ...(sort ? { sort } : {}),
        ...(status ? { status } : {})
      },
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async patchPrincipal ({ principalId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.principals_principalId, { principal_id: principalId }),
      payload,
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postMintUserToken ({ principalId, emailAddress, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: this.url + endpoints.services_mintUserToken,
      payload: {
        ...(principalId !== undefined ? { principal_id: principalId } : {}),
        ...(emailAddress !== undefined ? { email_address: emailAddress } : {})
      },
      headers: authorized ? { ...Identity.authHeader2(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async sendWelcomeMail ({ principalId,additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: format(this.url + endpoints.principals_send_welcome_email, { principal_id: principalId }),
      headers: authorized ? { ...Identity.authHeader2(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }
  
  async postKeysGenerate ({ keyName, issuer, tenantId, principalId, startDate, endDate, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    const response = await request({
      method: 'POST',
      url: this.url + endpoints.keys_generate,
      payload: payload || dataGenerator.postKeyPayload({ keyName, issuer, tenantId, principalId, startDate, endDate }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.key_id) {
      this.created_key_ids.push(response.body.key_id);
    }
    return response;
  }

  async postKeysRotate ({ keyName, issuer, tenantId, principalId, startDate, endDate, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    const response = await request({
      method: 'POST',
      url: this.url + endpoints.keys_rotate,
      payload: payload || dataGenerator.postKeyRotatePayload({ keyName, issuer, tenantId, principalId, startDate, endDate }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.key_id) {
      this.created_key_ids.push(response.body.key_id);
    }
    return response;
  }

  async getKey ({ keyId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.keys_keyId, { key_id: keyId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getKeys ({ parameters, issuer, keyName, principalId, tenantId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: this.url + endpoints.keys,
      parameters: parameters || {
        ...(issuer ? { issuer } : {}),
        ...(keyName ? { key_name: keyName } : {}),
        ...(principalId ? { principal_id: principalId } : {}),
        ...(tenantId ? { tenant_id: tenantId } : {})
      },
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postKeyDeactivate ({ keyId, endDate, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: format(this.url + endpoints.keys_keyId_deactivate, { key_id: keyId }),
      payload: {
        ...(endDate ? { end_date: endDate } : {})
      },
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postKeyReactivate ({ keyId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: format(this.url + endpoints.keys_keyId_reactivate, { key_id: keyId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postSSORelyingPartyRegistration ({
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
    registrationmetadata,
    payload,
    additionalHeaders, authorized = true, allowErrors = false
  } = {}) {
    const response = await request({
      method: 'POST',
      url: this.url + endpoints.registrations,
      payload: payload || await dataGenerator.postRegistrationPayload({ externalSystem, tenantId, name, decryptionKeySsmPropertyName, decryptionCertSsmPropertyName, samlEmailAttrName, samlFirstnameAttrName, samlLastnameAttrName, samlAssertionConsumerServiceLocation, samlValidRecipientsUrl, samlValidAudiencesUrl, registrationmetadata }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.registration_id) {
      this.created_registration_ids.push(response.body.registration_id);
      response.body.registrationmetadata.forEach(metadata => {
        this.created_registrationmetadata_ids.push(metadata.registrationmetadata_id);
      });
    }
    return response;
  }

  async getSSORelyingPartyRegistrationById ({ registrationId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.registrations_registrationId, { registration_id: registrationId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getSSORelyingPartyRegistrations ({ tenantId, pageNum, size, sort, additionalHeaders, authorized = true, allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: this.url + endpoints.registrations,
      parameters: {
        ...(tenantId ? { tenant_id: tenantId } : {}), 
        ...(pageNum ? { pageNum } : {}),
        ...(size ? { size } : {}),
        ...(sort ? { sort } : {})
      },
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async patchSSORelyingPartyRegistration ({ registrationId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.registrations_registrationId, { registration_id: registrationId }),
      payload,
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async deleteSSORelyingPartyRegistration ({ registrationId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(this.url + endpoints.registrations_registrationId, { registration_id: registrationId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postRegistrationmetadata ({ registrationId, priority, metadata, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    const response = await request({
      method: 'POST',
      url: this.url + endpoints.registrationmetadatas,
      payload: payload || {
        ...(registrationId ? { registration_id: registrationId } : {}),
        ...(priority ? { priority } : {}),
        ...(metadata ? { metadata } : {}),
      },
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.registration_id) {
      if (this.created_registration_ids.indexOf(response.body.registration_id) === -1) {
        this.created_registration_ids.push(response.body.registration_id);
      }
      response.body.registrationmetadata.forEach(registrationMetadata => {
        if (this.created_registrationmetadata_ids.indexOf(registrationMetadata.registrationmetadata_id) === -1) {
          this.created_registrationmetadata_ids.push(registrationMetadata.registrationmetadata_id);
        }
      });
    }
    return response;
  }

  async getRegistrationmetadata ({ registrationmetadataId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.registrationmetadatas_registrationmetadataId, { registrationmetadata_id: registrationmetadataId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async patchRegistrationmetadata ({ registrationmetadataId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.registrationmetadatas_registrationmetadataId, { registrationmetadata_id: registrationmetadataId }),
      payload,
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async deleteRegistrationmetadata ({ registrationmetadataId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(this.url + endpoints.registrationmetadatas_registrationmetadataId, { registrationmetadata_id: registrationmetadataId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getRegistration ({ tenantId, pageNum, size, sort, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({          
      method: 'GET',
      url: this.url + endpoints.principals,
      parameters: {
        ...(tenantId ? { tenant_id: tenantId } : {}),      
        ...(pageNum ? { pageNum } : {}),
        ...(size ? { size } : {}),
        ...(sort ? { sort } : {})
      },
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postPrincipalsCredentials({ payload, newPassowrd, expirationOverlap,expirationDays,principalId, additionalHeaders, authorized = true, allowErrors = false }) {
    const response = await request({
      method: 'POST',
      url: format(this.url + endpoints.principals_principalId_credentials, { principal_id: principalId }),      
      payload: payload || {        
        ...(newPassowrd ? { new_password: newPassowrd } : {}),
        ...(expirationOverlap ? { expiration_overlap: expirationOverlap } : {}),
        ...(expirationDays ? { expiration_days: expirationDays } : {}),
      },
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    })
    return response;
  }

  async patchPrincipalCredentials({ principalId, credentialId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.principals_principalId_credentials_credentialId, { principal_id: principalId, credential_id: credentialId }),
      payload,
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getPrincipalsCredentials({ principalId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.principals_principalId_credentials, { principal_id: principalId }), 
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getPrincipalsCurrentCredentials({ principalId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.principals_principalId_credentials_current, { principal_id: principalId }), 
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postPasswordAlgorithms({ payload, algorithm, active, additionalHeaders, authorized = true, allowErrors = false, isRemove = true }) {
    const response = await request({
      method: 'POST',
      url: this.url + endpoints.password_algorithms,
      payload: payload || {        
        ...(algorithm ? { algorithm } : {}),
        ...(active ? { active } : {}),
      },
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.password_algorithm_id && isRemove) {      
      this.created_passwordAlgo_ids.push(response.body.password_algorithm_id);  
    }
    return response;
  }

  async patchPasswordAlgorithms ({ passwordAlgoId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.password_algorithms_id, { id: passwordAlgoId }),
      payload,
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getPasswordAlgorithms ({ page, size, sort, additionalHeaders, authorized = true, allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: this.url + endpoints.password_algorithms,
      parameters: {
        ...(page ? { page } : {}),
        ...(size ? { size } : {}),
        ...(sort ? { sort } : {})
      },
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getPasswordAlgorithmsdata ({ passwordAlgoId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.password_algorithms_id, { id: passwordAlgoId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getTenantPasswordAlgorithmsdata ({ tenantId, passwordAlgoId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.tenants_tenantId_password_algorithms_id, { tenant_id: tenantId, id: passwordAlgoId }),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getTenantPasswordAlgorithms ({ tenantId,page, size, sort, additionalHeaders, authorized = true, allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.tenants_tenantId_password_algorithms, { tenant_id: tenantId }),
      parameters: {
        ...(page ? { page } : {}),
        ...(size ? { size } : {}),
        ...(sort ? { sort } : {})
      },
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postTenantPasswordAlgorithms({ tenantId, payload, algorithm, active, additionalHeaders, authorized = true, allowErrors = false }) {
    const response = await request({
      method: 'POST',
      url: format(this.url + endpoints.tenants_tenantId_password_algorithms,{ tenant_id: tenantId }),
      payload: payload || {        
        ...(algorithm ? { algorithm } : {}),
        // Send `active` whenever explicitly provided (including false) so callers can
        // create INACTIVE algorithms; the tenant allows only one ACTIVE algorithm.
        ...(active !== undefined ? { active } : {}),
      },
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.password_algorithm_id) {      
      this.created_passwordAlgo_ids.push(response.body.password_algorithm_id);  
    }
    return response;
  }

  async patchTenantPasswordAlgorithms ({ tenantId, passwordAlgoId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.tenants_tenantId_password_algorithms_id, { tenant_id: tenantId, id: passwordAlgoId }),
      payload,
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }
  
  static async getStatusInfo ({ additionalHeaders, allowErrors = false, logs } = {}) {
    return request({
      method: 'GET',
      url: URL + endpoints.statusInfo,
      headers: additionalHeaders,
      allowErrors,
      logs
    });
  }

  async getAuthenticationState ({ principalId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.principals_principalId_authentication_state, {principal_id : principalId}),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postAuthenticationStateUnlock ({ principalId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: format(this.url + endpoints.principals_principalId_authentication_state_unlock, {principal_id : principalId}),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postAuthenticationStateLock ({ principalId, dateLockedUntil, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: format(this.url + endpoints.principals_principalId_authentication_state_lock, {principal_id : principalId}),
      headers: authorized ? { ...Identity.authHeader(), ...additionalHeaders } : additionalHeaders,
      payload: payload || {
        locked_until_ts: dateLockedUntil
      },
      allowErrors
    });
  }
}

module.exports = Identity;
