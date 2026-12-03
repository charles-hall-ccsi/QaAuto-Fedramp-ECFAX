/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
 */
const { config } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints').acs;
const logger = require('../logger');
  
const URL = config.get('apis.acs_api.baseUrl')
 
const susbcriptionGenericAttributesEndpoint = endpoints.susbscriptiongenericattributes
const principalAttributesEndpoint = endpoints.principalAttributes
 
class ACS {
    constructor () {    
      this.URL = URL;
      
      if (!this.URL) {
        throw new Error('ACS API base URL not configured');
      }
    } 

    /**
     * Get authorization header with JWT token
     * @returns {Object} Authorization header object
     * @throws {Error} If JWT token is not configured
     */
    static authHeader() {
      const token = config.get('apis.jwt.access_token')
      if (!token) {
        throw new Error('JWT access token not configured for ACS');
      }
      return { Authorization: `Bearer ${token}` };
    }

    /**
     * Get subscription information
     * @param {Object} options - Request options
     * @param {string} options.boundSub - Subscription ID
     * @param {boolean} [options.allowErrors=false] - Allow error responses
     * @returns {Promise<Object>} API response with subscription details
     * @throws {Error} If subscription ID is invalid or request fails
     */
    async getSUBinfo({ boundSub, allowErrors = false }) {
      try {
        if (!boundSub) {
          throw new Error('Subscription ID (boundSub) is required');
        }
        
        return await request({
          method: 'GET',
          url: this.URL + endpoints.subscriptions + boundSub,
          headers: { ...ACS.authHeader() },
          allowErrors,
        })
      } catch (error) {
        logger.error('Failed to get subscription info', { error: error.message, boundSub });
        throw new Error(`Failed to get subscription info: ${error.message}`);
      }
    }

    /**
     * Update subscription generic attributes
     * @param {Object} options - Request options
     * @param {string} options.subscriptionId - Subscription ID
     * @param {Object} options.reqPayload - Attributes to update
     * @returns {Promise<Object>} API response
     * @throws {Error} If parameters are invalid or request fails
     */
    async patchSubscriptionGenericAttributes ({ subscriptionId,  reqPayload }) {
      try {
        if (!subscriptionId) {
          throw new Error('subscriptionId is required');
        }
        if (!reqPayload) {
          throw new Error('reqPayload is required');
        }
        
        const endpoint = susbcriptionGenericAttributesEndpoint.replace('{subscription_id}', subscriptionId)
        return await request({
          method: 'PATCH',
          url: this.URL + endpoint,
          headers:   { ...ACS.authHeader() },
          payload: reqPayload,
          allowErrors: false
        });
      } catch (error) {
        logger.error('Failed to patch subscription attributes', { error: error.message, subscriptionId });
        throw new Error(`Failed to patch subscription attributes: ${error.message}`);
      }
    }

    /**
     * Update principal attributes
     * @param {Object} options - Request options
     * @param {string} options.principalId - Principal ID
     * @param {Object} options.reqPayload - Attributes to update
     * @returns {Promise<Object>} API response
     * @throws {Error} If parameters are invalid or request fails
     */
    async patchPrincipalAttributes ({ principalId,  reqPayload}) {
      try {
        if (!principalId) {
          throw new Error('principalId is required');
        }
        if (!reqPayload) {
          throw new Error('reqPayload is required');
        }
        
        const endpoint = principalAttributesEndpoint.replace('{principal_id}', principalId)
        return await request({
          method: 'PATCH',
          url: this.URL + endpoint,
          headers:   { ...ACS.authHeader() },
          payload: reqPayload,
          allowErrors: false
        });
      } catch (error) {
        logger.error('Failed to patch principal attributes', { error: error.message, principalId });
        throw new Error(`Failed to patch principal attributes: ${error.message}`);
      }
    }

    /**
     * Get service-level authorization header (ACS identity token from SSM)
     * This token has elevated permissions and can modify subscriptions regardless of status
     * @returns {Object} Authorization header object
     */
    static serviceAuthHeader() {
      const token = config.get('apis.acs_identity.access_token')
      if (!token) {
        // Fall back to JWT if service token not available
        return ACS.authHeader();
      }
      return { Authorization: `Bearer ${token}` };
    }

    /**
     * Update subscription status using JSON Patch.
     * Uses the user JWT (authHeader) - the CRUD/subscription endpoints return
     * 403 for the SSM service token, but the JWT is authorized for them.
     * @param {Object} options - Request options
     * @param {string} options.subscriptionId - Subscription ID
     * @param {string} options.status - New status (e.g., 'ACTIVE', 'INACTIVE')
     * @returns {Promise<Object>} API response
     * @throws {Error} If parameters are invalid or request fails
     */
    async patchSubscriptionStatus ({ subscriptionId, status }) {
      try {
        if (!subscriptionId) {
          throw new Error('subscriptionId is required');
        }
        if (!status) {
          throw new Error('status is required');
        }
        
        return await request({
          method: 'PATCH',
          url: this.URL + endpoints.subscriptions + subscriptionId,
          headers: { ...ACS.authHeader(), 'Content-Type': 'application/json-patch+json' },
          payload: [{ path: '/status', op: 'replace', value: status }],
          allowErrors: true
        });
      } catch (error) {
        logger.error('Failed to patch subscription status', { error: error.message, subscriptionId, status, response: error.status || error.response?.body });
        throw new Error(`Failed to patch subscription status: ${error.message}`);
      }
    }

    /**
     * Throw if a CRUD response is not a 2xx. The shared request() helper is called
     * with allowErrors, which returns (rather than throws) HTTP error responses, so
     * every step must be checked explicitly or a 403/400 is silently swallowed.
     */
    static assertOk (res, label) {
      const status = res && (res.status || (res.response && res.response.status));
      if (!status || status < 200 || status >= 300) {
        const detail = res && (res.text || (res.response && res.response.text) || res.message);
        throw new Error(`${label} failed: HTTP ${status || 'no response'} ${detail || ''}`.trim());
      }
      return res;
    }

    /**
     * Manual recovery steps for a subscription stranded INACTIVE (printed when the
     * automated restore cannot authenticate to /api/crud).
     */
    static manualRestoreInstructions (subscriptionId, rowId) {
      const row = rowId || '<principal_subscription_id from step 1>';
      return [
        `MANUAL RECOVERY REQUIRED for subscription ${subscriptionId} (run with a token authorized for /api/crud):`,
        `  1. GET   ${URL}${endpoints.crudFindPrincipalSubscriptionsBySub.replace('{subscription_id}', subscriptionId)}`,
        `  2. PATCH ${URL}${endpoints.crudPrincipalSubscription.replace('{row_id}', row)}  body: {"end_date": null}`,
        `  3. PATCH ${URL}${endpoints.crudSubscription.replace('{subscription_id}', subscriptionId)}  body: {"status": "ACTIVE"}`
      ].join('\n');
    }

    /**
     * Read the state used to decide whether a subscription is really ACTIVE:
     * db_subscriptions.status and the db_principal_subscriptions row end_date.
     * @param {Object} [options.headers] - Auth header to use (defaults to the current JWT)
     * @returns {Promise<{status: string, endDate: *, rowId: string, row: Object}>}
     */
    async getSubscriptionCrudState ({ subscriptionId, principalId, headers = ACS.authHeader() }) {
      const rowsRes = ACS.assertOk(await request({
        method: 'GET',
        url: this.URL + endpoints.crudFindPrincipalSubscriptionsBySub.replace('{subscription_id}', subscriptionId),
        headers,
        allowErrors: true
      }), 'GET db_principal_subscriptions');

      const body = rowsRes.body || {};
      let records = [];
      if (body._embedded) {
        records = Object.values(body._embedded).find(Array.isArray) || [];
      } else if (Array.isArray(body)) {
        records = body;
      } else if (body.principal_subscription_id) {
        records = [body];
      }
      const row = records.find(r => r.principal_id === principalId || r.principal === principalId)
        || (records.length === 1 ? records[0] : undefined);
      if (!row) {
        throw new Error(`No db_principal_subscriptions row found for subscription ${subscriptionId} / principal ${principalId} (${records.length} rows returned)`);
      }

      const subRes = ACS.assertOk(await request({
        method: 'GET',
        url: this.URL + endpoints.crudSubscription.replace('{subscription_id}', subscriptionId),
        headers,
        allowErrors: true
      }), 'GET db_subscriptions');

      return {
        status: subRes.body && subRes.body.status,
        endDate: row.end_date,
        rowId: row.principal_subscription_id,
        row
      };
    }

    /**
     * Restore subscription to ACTIVE after it was set to INACTIVE
     * 1. Find the db_principal_subscriptions row (findAllBySubscriptionId)
     * 2. PATCH the row with end_date: null
     * 3. PATCH db_subscriptions/{id} with status ACTIVE
     * 4. Re-read both and verify status ACTIVE and end_date null
     * Throws (after logging) on any failure so callers cannot miss it.
     * @param {Object} options - Request options
     * @param {string} options.subscriptionId - Subscription ID to restore
     * @param {string} options.principalId - Principal ID associated with the subscription
     * @param {Object} [options.headers] - Auth header captured while the subscription was
     *   still ACTIVE. A JWT minted after deactivation gets 403 on /api/crud, so callers
     *   that deactivate must capture the header first and pass it here.
     * @param {string} [options.rowId] - principal_subscription_id captured before deactivating
     * @returns {Promise<boolean>} true when verified ACTIVE with end_date null
     * @throws {Error} If any step fails or verification does not match
     */
    async restoreSubscriptionToActive ({ subscriptionId, principalId, headers = ACS.authHeader(), rowId: knownRowId }) {
      try {
        if (!subscriptionId) throw new Error('subscriptionId is required');

        const rowId = knownRowId || (await this.getSubscriptionCrudState({ subscriptionId, principalId, headers })).rowId;
        if (!rowId) throw new Error('db_principal_subscriptions row has no principal_subscription_id');

        // end_date must be null, not '' - an empty string does not clear it.
        ACS.assertOk(await request({
          method: 'PATCH',
          url: this.URL + endpoints.crudPrincipalSubscription.replace('{row_id}', rowId),
          headers,
          payload: { end_date: null },
          allowErrors: true
        }), 'PATCH db_principal_subscriptions end_date');

        ACS.assertOk(await request({
          method: 'PATCH',
          url: this.URL + endpoints.crudSubscription.replace('{subscription_id}', subscriptionId),
          headers,
          payload: { status: 'ACTIVE' },
          allowErrors: true
        }), 'PATCH db_subscriptions status');

        const after = await this.getSubscriptionCrudState({ subscriptionId, principalId, headers });
        if (after.status !== 'ACTIVE' || (after.endDate !== null && after.endDate !== undefined)) {
          throw new Error(`Verification failed: status=${after.status}, end_date=${after.endDate} (expected ACTIVE / null)`);
        }
        return true;
      } catch (error) {
        logger.error('Failed to restore subscription to ACTIVE', { error: error.message, subscriptionId, principalId });
        console.error(`RESTORE FAILED for subscription ${subscriptionId}: ${error.message}`);
        console.error(ACS.manualRestoreInstructions(subscriptionId, knownRowId));
        throw new Error(`Failed to restore subscription ${subscriptionId} to ACTIVE: ${error.message}`);
      }
    }
}
 
module.exports = ACS;