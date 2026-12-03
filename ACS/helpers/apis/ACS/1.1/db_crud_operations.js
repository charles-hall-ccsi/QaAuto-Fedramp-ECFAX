const { format, config } = require('../../../common_libs');
const { request } = require('../../../http');
const { waitUntil } = require('../../../utils');
const logger = require('../../../logger');

const URL = config.get('apis.acs_api.baseUrl');

// Force-delete can transiently return 4xx while child records (subscriptions) are still
// being torn down. Poll the delete until it succeeds rather than sleeping a fixed interval.
const FORCE_DELETE_MAX_WAIT_MS = 10000;
const FORCE_DELETE_CHECK_INTERVAL_MS = 2000;

class AcsDbCrud {
  constructor () {
    this.url = URL;
  }

  static authHeader () {
    const token = config.get('apis.jwt.access_token');
    return { authorization: `Bearer ${token}` };
  }

  async getSubscriptionsByAccountId ({ accountId }) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_subscriptions/search/findAllByAccountId`,
      parameters: {
        account_id: accountId
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getPrincipalById ({ principalId }) {
    return request({
      method: 'GET',
      url: format(`${this.url}/api/crud/db_principals/{id}`, { id: principalId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getPrincipalSubscriptionsBySubscriptionId ({ subscriptionId }) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_principal_subscriptions/search/findAllBySubscriptionId`,
      parameters: {
        subscription_id: subscriptionId
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getActivePrincipalSubscriptionsBySubscriptionId (subscriptionId) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_principal_subscriptions/search/findAllBySubscriptionIdActive`,
      parameters: {
        subscription_id: subscriptionId
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getPrincipalSubscriptionsByPrincipalId ({ principalId }) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_principal_subscriptions/search/findAllByPrincipalId`,
      parameters: {
        principal_id: principalId
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deletePrincipalSubscriptionById ({ principalSubscriptionId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_principal_subscriptions/{id}`, { id: principalSubscriptionId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getPrincipalAccountsByAccountId ({ accountId }) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_principal_accounts/search/findAllByAccountId`,
      parameters: {
        account_id: accountId
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getAccountsServiceByAccountId ({ accountId }) {
    return request({
      method: 'GET',
      url: format(`${this.url}/api/crud/db_accounts/{account_id}/accountServices`, { account_id: accountId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getPrincipalAccountsByPrincipalId ({ principalId }) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_principal_accounts/search/findAllByPrincipalId`,
      parameters: {
        principal_id: principalId
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deletePrincipalAccountById ({ principalAccountId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_principal_accounts/{id}`, { id: principalAccountId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deleteAccountServicesById ({ accountServiceId }) {    
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_account_services/{id}`, { id: accountServiceId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getServiceAttributeBundleId ({ serviceId }) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_service_attribute_bundles`,
      parameters: {
        service_id: serviceId
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deleteServiceAttributeBundleById ({ serviceAttributeBundleId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_service_attribute_bundles/{id}`, { id: serviceAttributeBundleId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getSubscriptionById ({ subscriptionId }) {
    return request({
      method: 'GET',
      url: format(`${this.url}/subscriptions/{id}`, { id: subscriptionId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getSubscriptionFaxnumbersBySubscriptionId ({ subscriptionId }) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_subscription_faxnumbers/search/findAllBySubscriptionId`,
      parameters: {
        subscription_id: subscriptionId
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getActiveSubscriptionFaxnumbersBySubscriptionId (subscriptionId) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_subscription_faxnumbers/search/findAllBySubscriptionIdActive`,
      parameters: {
        subscription_id: subscriptionId
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getSubscriptionFaxnumbersByDID (didNumber) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_subscription_faxnumbers/search/findAllByFaxnumber`,
      parameters: {
        faxnumber: didNumber
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getSubscriptionFaxnumbersByFaxnumberId ({ faxnumberId }) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_subscription_faxnumbers/search/findAllByFaxnumberId`,
      parameters: {
        faxnumber_id: faxnumberId
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deleteServiceId ({ serviceId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_services/{id}`, { id: serviceId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getServiceType () {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_service_types`,
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getAttributeBundle () {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_attribute_bundles`,
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async patchFaxnumberById ({ faxnumberId, payload }) {
    return request({
      method: 'PATCH',
      url: format(`${this.url}/api/crud/db_faxnumbers/{id}`, { id: faxnumberId }),
      payload,
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deleteSubscriptionFaxnumberById ({ subscriptionFaxnumberId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_subscription_faxnumbers/{id}`, { id: subscriptionFaxnumberId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deleteSubscriptionById ({ subscriptionId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_subscriptions/{id}`, { id: subscriptionId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deleteAccountById ({ accountId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_accounts/{id}`, { id: accountId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async patchAccountById ({ accountId, payload }) {
    return request({
      method: 'PATCH',
      url: format(`${this.url}/api/crud/db_accounts/{id}`, { id: accountId }),
      payload,
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deletePrincipalById ({ principalId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_principals/{id}`, { id: principalId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deleteFaxnumberById ({ faxnumberId }) {
    return request({
      method: 'DELETE',
      url: format(`${this.url}/api/crud/db_faxnumbers/{id}`, { id: faxnumberId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getAllFaxnumbers ({ faxNumbers = [], page = 0, size = 1000 } = {}) {
    const response = await this.getFaxnumbers({ page, size });
    // eslint-disable-next-line no-underscore-dangle
    faxNumbers.push(...response.body._embedded.db_faxnumbers);
    if (page < (response.body.page.total_pages - 1)) {
      return this.getAllFaxnumbers({ faxNumbers, page: page + 1 })
    }
    return faxNumbers;
  }

  async getFaxnumbers ({ page, size }) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_faxnumbers`,
      parameters: {
        ...(size ? { size } : {}),
        ...(page ? { page } : {})
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getSubscriptionsByFaxnumberId ({ faxnumberId }) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_subscriptions/search/findAllByFaxnumberId`,
      parameters: {
        faxnumber_id: faxnumberId
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getTenants () {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_tenants`,
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getAccounts ({ size } = {}) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_accounts`,
      parameters: {
        ...(size ? { size } : {})
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getSubscriptions ({ size } = {}) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_subscriptions`,
      parameters: {
        ...(size ? { size } : {})
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getPrincipals ({ size } = {}) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_principals`,
      parameters: {
        ...(size ? { size } : {})
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getAccountById ({ accountId }) {
    return request({
      method: 'GET',
      url: format(`${this.url}/api/crud/db_accounts/{id}`, { id: accountId }),
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async patchSubscription ({ subscriptionId, payload}) {
    return request({
      method: 'PATCH',
      url: format(`${this.url}/api/crud/db_subscriptions/{id}`, { id: subscriptionId }),
      payload,
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getFaxnumberByStatus (status) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_faxnumbers/search/findAllByStatus`,
      parameters: {
        ...(status ? { status } : {})
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getFaxnumberBySubscriptionId (subscriptionId) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_faxnumbers/search/findAllBySubscriptionId`,
      parameters: {
        ...(subscriptionId ? { subscription_id: subscriptionId } : {})
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getSubscriptionsByFaxnumber (faxNumber) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_subscriptions/search/findAllByFaxnumber`,
      parameters: {
        faxnumber: faxNumber
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async getActiveSubscriptionsByFaxnumber (faxNumber) {
    return request({
      method: 'GET',
      url: `${this.url}/api/crud/db_subscriptions/search/findAllByFaxnumberActive`,
      parameters: {
        faxnumber: faxNumber
      },
      headers: AcsDbCrud.authHeader(),
      allowErrors: true,
      logs: false
    });
  }

  async deleteAccountsAndRelatedData (accountIds = []) {
      // Create a copy and reverse to avoid mutating the original array
      const accountIdsToDelete = [...accountIds].reverse();
      const results = { success: [], failed: [] };
      
      logger.info(`[CLEANUP] Starting cleanup of ${accountIdsToDelete.length} accounts`);
      
      for (const accountId of accountIdsToDelete) {
        try {
          logger.info(`[CLEANUP] Processing account: ${accountId}`);

          // Before deleting, find fax numbers assigned to this account's subscriptions so we can reset them
          // eslint-disable-next-line no-await-in-loop
          const getAccountSubsResponse = await request({
            method: 'GET',
            url: format(`${this.url}/accounts/{account_id}/subscriptions`, { account_id: accountId }),
            headers: AcsDbCrud.authHeader(),
            allowErrors: true,
            logs: false
          });
          const faxNumbersToReset = [];
          if (getAccountSubsResponse && getAccountSubsResponse.body && Array.isArray(getAccountSubsResponse.body)) {
            for (const sub of getAccountSubsResponse.body) {
              if (sub.attributes && sub.attributes.fax_number) {
                // eslint-disable-next-line no-await-in-loop
                const faxLookup = await request({
                  method: 'GET',
                  url: format(`${this.url}/faxnumbers/by_did/{did_number}`, { did_number: sub.attributes.fax_number }),
                  headers: AcsDbCrud.authHeader(),
                  allowErrors: true,
                  logs: false
                });
                if (faxLookup && faxLookup.body && (faxLookup.body.faxnumber_id || faxLookup.body.fax_number_id)) {
                  faxNumbersToReset.push(faxLookup.body.faxnumber_id || faxLookup.body.fax_number_id);
                }
              }
              // Delete each subscription via API (moves fax number to RECYCLING)
              if (sub.subscription_id) {
                // eslint-disable-next-line no-await-in-loop
                await request({
                  method: 'DELETE',
                  url: format(`${this.url}/subscriptions/{subscription_id}`, { subscription_id: sub.subscription_id }),
                  headers: AcsDbCrud.authHeader(),
                  allowErrors: true,
                  logs: false
                });
              }
            }
          }
          
          // Use force_delete via ACS API - this is the only reliable way to delete accounts.
          // Poll the delete until it succeeds: force_delete can transiently return 4xx while
          // child records (subscriptions) are still being torn down on the server side.
          // eslint-disable-next-line no-await-in-loop
          await waitUntil(async () => {
            const deleteResponse = await request({
              method: 'DELETE',
              url: format(`${this.url}/accounts/{account_id}`, { account_id: accountId }),
              parameters: { force_delete: true },
              headers: AcsDbCrud.authHeader(),
              allowErrors: true,
              logs: false
            });
            if (deleteResponse && deleteResponse.status && deleteResponse.status >= 400) {
              throw new Error(`Force delete returned status ${deleteResponse.status}`);
            }
            return deleteResponse;
          }, FORCE_DELETE_MAX_WAIT_MS, FORCE_DELETE_CHECK_INTERVAL_MS);

          // Also physically remove the DB record (force_delete sets account to INACTIVE but doesn't remove it)
          // eslint-disable-next-line no-await-in-loop
          await this.deleteAccountById({ accountId });

          // Reset fax numbers back to AVAILABLE
          for (const faxnumberId of faxNumbersToReset) {
            // eslint-disable-next-line no-await-in-loop
            await request({
              method: 'POST',
              url: format(`${this.url}/faxnumbers/{faxnumber_id}/reset`, { faxnumber_id: faxnumberId }),
              headers: AcsDbCrud.authHeader(),
              allowErrors: true,
              logs: false
            });
          }
          
          results.success.push(accountId);
          logger.info(`[CLEANUP] ✓ Successfully deleted account: ${accountId}`);
        } catch (error) {
          logger.error(`[CLEANUP] ✗ Failed to delete account ${accountId}: ${error.message}`);
          results.failed.push({ accountId, error: error.message });
          // Continue with next account instead of stopping
        }
      }
      
      logger.info(`[CLEANUP] Account cleanup complete: ${results.success.length} succeeded, ${results.failed.length} failed`);
      if (results.failed.length > 0) {
        logger.error(`[CLEANUP] Failed accounts: ${JSON.stringify(results.failed.map(f => f.accountId))}`);
        // Retry all failed accounts (parent accounts may now succeed after children were deleted)
        const retryIds = results.failed.map(f => f.accountId);
        results.failed = [];
        for (const accountId of retryIds) {
          try {
            // eslint-disable-next-line no-await-in-loop
            const retryResponse = await request({
              method: 'DELETE',
              url: format(`${this.url}/accounts/{account_id}`, { account_id: accountId }),
              parameters: { force_delete: true },
              headers: AcsDbCrud.authHeader(),
              allowErrors: true,
              logs: false
            });
            if (retryResponse && retryResponse.status && retryResponse.status >= 400) {
              throw new Error(`Retry force delete returned status ${retryResponse.status}`);
            }
            results.success.push(accountId);
            logger.info(`[CLEANUP] ✓ Retry succeeded for account: ${accountId}`);
          } catch (retryError) {
            logger.error(`[CLEANUP] ✗ Retry failed for account ${accountId}: ${retryError.message}`);
            results.failed.push({ accountId, error: retryError.message });
          }
        }
      }
      return results;
  }

  async deletePrincipalsAndRelatedData (principalIds = []) {
    const results = { success: [], failed: [] };
    
    for (const principalId of principalIds) {
      try {
        logger.info(`Cleaning up principal: ${principalId}`);
        
        // Use HAL resource links (direct on the principal) instead of unreliable search endpoints
        // eslint-disable-next-line no-await-in-loop
        const getPrincipalSubscriptionsResponse = await request({
          method: 'GET',
          url: format(`${this.url}/api/crud/db_principals/{id}/subscriptions`, { id: principalId }),
          headers: AcsDbCrud.authHeader(),
          allowErrors: true,
          logs: false
        });
        // eslint-disable-next-line no-underscore-dangle
        const principalSubscriptions = getPrincipalSubscriptionsResponse.body && getPrincipalSubscriptionsResponse.body._embedded && getPrincipalSubscriptionsResponse.body._embedded.db_principal_subscriptions;
        if (principalSubscriptions && principalSubscriptions.length) {
          for (const { principal_subscription_id: principalSubscriptionId } of principalSubscriptions) {
            // eslint-disable-next-line no-await-in-loop
            await this.deletePrincipalSubscriptionById({ principalSubscriptionId });
          }
        }
        // eslint-disable-next-line no-await-in-loop
        const getPrincipalAccountsResponse = await request({
          method: 'GET',
          url: format(`${this.url}/api/crud/db_principals/{id}/accounts`, { id: principalId }),
          headers: AcsDbCrud.authHeader(),
          allowErrors: true,
          logs: false
        });
        // eslint-disable-next-line no-underscore-dangle
        const principalAccounts = getPrincipalAccountsResponse.body && getPrincipalAccountsResponse.body._embedded && getPrincipalAccountsResponse.body._embedded.db_principal_accounts;
        if (principalAccounts && principalAccounts.length) {
          for (const { principal_account_id: principalAccountId } of principalAccounts) {
            // eslint-disable-next-line no-await-in-loop
            await this.deletePrincipalAccountById({ principalAccountId });
          }
        }
        // eslint-disable-next-line no-await-in-loop
        await this.deletePrincipalById({ principalId });
        
        results.success.push(principalId);
        logger.info(`Successfully deleted principal: ${principalId}`);
      } catch (error) {
        logger.error(`Failed to delete principal ${principalId}: ${error.message}`);
        results.failed.push({ principalId, error: error.message });
        // Continue with next principal instead of stopping
      }
    }
    
    logger.info(`Principal cleanup complete: ${results.success.length} succeeded, ${results.failed.length} failed`);
    return results;
  }

  async deleteFaxnumbersAndRelatedData (faxnumberIds = []) {
    const results = { success: [], failed: [] };
    
    for (const faxnumberId of faxnumberIds) {
      try {
        logger.info(`Cleaning up faxnumber: ${faxnumberId}`);
        
        // eslint-disable-next-line no-await-in-loop
        const getSubscriptionFaxnumbersByFaxnumberIdResponse = await this.getSubscriptionFaxnumbersByFaxnumberId({ faxnumberId });
        // eslint-disable-next-line no-underscore-dangle
        const subscriptionFaxnumbers = getSubscriptionFaxnumbersByFaxnumberIdResponse.body && getSubscriptionFaxnumbersByFaxnumberIdResponse.body._embedded && getSubscriptionFaxnumbersByFaxnumberIdResponse.body._embedded.db_subscription_faxnumbers;
        if (subscriptionFaxnumbers && subscriptionFaxnumbers.length) {
          for (const { subscription_faxnumber_id: subscriptionFaxnumberId, subscription_id: subscriptionId } of subscriptionFaxnumbers) {
            // eslint-disable-next-line no-await-in-loop
            const getPrincipalSubscriptionsBySubscriptionIdResponse = await this.getPrincipalSubscriptionsBySubscriptionId({ subscriptionId });
            // eslint-disable-next-line no-underscore-dangle
            const principalSubscriptions = getPrincipalSubscriptionsBySubscriptionIdResponse.body && getPrincipalSubscriptionsBySubscriptionIdResponse.body._embedded && getPrincipalSubscriptionsBySubscriptionIdResponse.body._embedded.db_principal_subscriptions;
            if (principalSubscriptions && principalSubscriptions.length) {
              for (const { principal_subscription_id: principalSubscriptionId } of principalSubscriptions) {
                // eslint-disable-next-line no-await-in-loop
                await this.deletePrincipalSubscriptionById({ principalSubscriptionId });
              }
            }
            // eslint-disable-next-line no-await-in-loop
            await this.deleteSubscriptionById({ subscriptionId });
            // eslint-disable-next-line no-await-in-loop
            await this.deleteSubscriptionFaxnumberById({ subscriptionFaxnumberId });
          }
        }
        // eslint-disable-next-line no-await-in-loop
        await this.deleteFaxnumberById({ faxnumberId });
        
        results.success.push(faxnumberId);
        logger.info(`Successfully deleted faxnumber: ${faxnumberId}`);
      } catch (error) {
        logger.error(`Failed to delete faxnumber ${faxnumberId}: ${error.message}`);
        results.failed.push({ faxnumberId, error: error.message });
        // Continue with next faxnumber instead of stopping
      }
    }
    
    logger.info(`Faxnumber cleanup complete: ${results.success.length} succeeded, ${results.failed.length} failed`);
    return results;
  }

  // async deleteServicesAndRelatedData (serviceIds = []) {
  //   for (const serviceId of serviceIds) {      
  //     // eslint-disable-next-line no-await-in-loop
  //     const getServiceAttributeBundlesResponse = await this.getServiceAttributeBundleId({ serviceId });      
  //         // eslint-disable-next-line no-underscore-dangle
  //         const subscriptionsBundles = getServiceAttributeBundlesResponse.body && getServiceAttributeBundlesResponse.body._embedded && getServiceAttributeBundlesResponse.body._embedded.db_service_attribute_bundles;
  //         if (subscriptionsBundles && subscriptionsBundles.length) {
  //           for (const { service_attribute_bundle_id: serviceAttributeBundleId } of subscriptionsBundles) {
  //             // eslint-disable-next-line no-await-in-loop
  //             await this.deleteServiceAttributeBundleById({ serviceAttributeBundleId });
  //           }
  //         }
  //     // eslint-disable-next-line no-await-in-loop      
  //     await this.deleteAccountServicesById({ serviceId });
  //   }
  // }

}

module.exports = AcsDbCrud;
