const { format, config } = require('../../../common_libs');
const { request } = require('../../../http');
const logger = require('../../../logger');

const URL = config.get('apis.acs_identity.baseUrl');

class IdentityDbCrud {
  constructor () {
    this.url = URL;
  }

  static authHeader () {
    const token = config.get('apis.jwt.access_token');
    return { authorization: `Bearer ${token}` };
  }

  async patchPrincipalUserName ({ principalId, payload }) {
    return request({
      method: 'PATCH',
      url: format(`${this.url}/api/crud/db_principals/{principal_id}`, { principal_id: principalId }),
      payload,
      headers: IdentityDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deletePrincipalById ({ principalId }) {   
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_principals/{principal_id}`, { principal_id: principalId }),
      headers: IdentityDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getFederationByPrincipalId ({ principalId }) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_federations/search/findAllByPrincipalId`,
      parameters: {
        principal__id: principalId,
        principal_id: principalId
      },
      headers: IdentityDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deleteFederationById ({ federationId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_federations/{federation_id}`, { federation_id: federationId }),
      headers: IdentityDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getSsoRelyingPartyRegistrations () {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_sso_relying_party_registrations`,
      headers: IdentityDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getPrincipalRoles ({ size = 1000, sort ='created,desc' } = {}) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_principal_roles`,
      parameters: {
        ...(size ? { size } : {}),
        ...(sort ? { sort } : {})
      },
      headers: IdentityDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deletePrincipalRoleById ({ principalRoleId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_principal_roles/{id}`, { id: principalRoleId }),
      headers: IdentityDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getKeyStores ({ size, page } = {}) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_key_stores`,
      parameters: {
        ...(page ? { page } : {}),
        ...(size ? { size } : {})
      },
      headers: IdentityDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getAllKeyStores ({ keys: keyStores = [], size = 1000, page } = {}) {
    const response = await this.getKeyStores({ page, size });
    // eslint-disable-next-line no-underscore-dangle
    keyStores.push(...response.body._embedded.db_key_stores);
    if (response.body.page.number < response.body.page.total_pages) {
      return this.getAllKeyStores({ keys: keyStores, page: response.body.page.number + 1 })
    }
    return keyStores;
  }

  async deleteKeyStore ({ keyStoreId } = {}) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_key_stores/{id}`, { id: keyStoreId }),
      headers: IdentityDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }  

  async deleteKeyStores (keyStoreIds = []) {
    for (const keyStoreId of keyStoreIds) {
      // eslint-disable-next-line no-await-in-loop
      await this.deleteKeyStore({ keyStoreId });
    }
  }
  
  async deletePasswordAlgo ({ passwordAlgoId } = {}) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_password_algorithms/{id}`, { id: passwordAlgoId }),
      headers: IdentityDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }
  
  async deletePasswordAlgos (passwordAlgorithmIds = []) {
    for (const passwordAlgoId of passwordAlgorithmIds) {      
      // eslint-disable-next-line no-await-in-loop
      await this.deletePasswordAlgo({ passwordAlgoId });
    }
  }

  async deleteRegistration ({ registrationId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_sso_relying_party_registrations/{id}`, { id: registrationId }),
      headers: IdentityDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deleteRegistrations (registrationIds = []) {
    for (const registrationId of registrationIds) {
      // eslint-disable-next-line no-await-in-loop
      await this.deleteRegistration({ registrationId });
    }
  }

  async deleteRegistrationmetadata ({ registrationmetadataId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_sso_relying_party_registration_metadata/{id}`, { id: registrationmetadataId }),
      headers: IdentityDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deleteRegistrationmetadatas (registrationmetadataIds = []) {
    for (const registrationmetadataId of registrationmetadataIds) {
      // eslint-disable-next-line no-await-in-loop
      await this.deleteRegistrationmetadata({ registrationmetadataId });
    }
  }

  async deletePrincipalsAndRelatedData (principalIds = []) {
    const results = { success: [], failed: [] };
    
    for (const principalId of principalIds) {
      try {
        logger.info(`Cleaning up Identity principal: ${principalId}`);
        
        // eslint-disable-next-line no-await-in-loop     
        const getFederationByPrincipalIdResponse = await this.getFederationByPrincipalId({ principalId });
        // eslint-disable-next-line no-underscore-dangle
        const federations = getFederationByPrincipalIdResponse.body && getFederationByPrincipalIdResponse.body._embedded && getFederationByPrincipalIdResponse.body._embedded.db_federations;
        if (federations && federations.length) {
          for (const { federation_id: federationId } of federations) {
            // eslint-disable-next-line no-await-in-loop
            await this.deleteFederationById({ federationId });
          }
        }
        // eslint-disable-next-line no-await-in-loop
        const getPrincipalRolesResponse = await this.getPrincipalRoles();
        // eslint-disable-next-line no-underscore-dangle
        const principalRoles = getPrincipalRolesResponse.body && getPrincipalRolesResponse.body._embedded && getPrincipalRolesResponse.body._embedded.db_principal_roles;
        if (principalRoles) {
          const relatedToPrincipalPrincipalRoles = principalRoles.filter(i => i.principal_id === principalId);
          if (relatedToPrincipalPrincipalRoles && relatedToPrincipalPrincipalRoles.length) {
            for (const { principal_role_id: principalRoleId } of relatedToPrincipalPrincipalRoles) {
              // eslint-disable-next-line no-await-in-loop
              await this.deletePrincipalRoleById({ principalRoleId });
            }
          }
        }
        // eslint-disable-next-line no-await-in-loop
        const allKeyStores = await this.getAllKeyStores();
        const relatedToPrincipalKeyStores = allKeyStores.filter(key => key.principal_id === principalId);
        if (relatedToPrincipalKeyStores && relatedToPrincipalKeyStores.length) {
          for (const { key_store_id: keyStoreId } of relatedToPrincipalKeyStores) {
            // eslint-disable-next-line no-await-in-loop
            await this.deleteKeyStore({ keyStoreId });
          }
        }
        // TODO: delete principal_principal_teams?
        // eslint-disable-next-line no-await-in-loop
        await this.deletePrincipalById({ principalId });
        
        results.success.push(principalId);
        logger.info(`Successfully deleted Identity principal: ${principalId}`);
      } catch (error) {
        logger.error(`Failed to delete Identity principal ${principalId}: ${error.message}`);
        results.failed.push({ principalId, error: error.message });
        // Continue with next principal instead of stopping
      }
    }
    
    logger.info(`Identity principal cleanup complete: ${results.success.length} succeeded, ${results.failed.length} failed`);
    return results;
  }
}

module.exports = IdentityDbCrud;
