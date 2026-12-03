const { config, lodash: { sample }, format, faker } = require('../../../common_libs');
const { request } = require('../../../http');
const endpoints = require('./endpoints');
const dataGenerator = require('./datasource/payloadGenerator');

const URL = config.get('apis.acs_api.baseUrl');
const AREA_CODES = config.get('apis.acs_api.area_codes');

class ACS {
  constructor () {
    this.url = URL;
    this.created_account_ids = []
    this.created_principal_ids = []
    this.created_subscription_ids = [];
    this.created_attribute_ids = [];
    this.created_faxnumber_ids = [];
    this.created_service_ids = [];
    this.used_faxnumber_dids = [];
  }

  static authHeader () {
    const token = config.get('apis.jwt.access_token');
    return { authorization: `Bearer ${token}` };
  }

  async getTenant ({ tenantId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.tenants_tenantId, { tenant_id: tenantId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getTenantsServices ({ tenantId, status, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.tenants_tenantId_services, { tenant_id: tenantId }),
      parameters: {
        ...(status !== undefined ? { status } : {}),
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getTenantsServicesAttribute ({ tenantId, tenantServiceId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.tenants_tenantId_services_tenant_service_id_attribute, { tenant_id: tenantId, tenant_service_id: tenantServiceId }),      
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }  

  async getTenantServiceDetails({ tenantId,tenantServiceId,payload, additionalHeaders, authorized = true, allowErrors = false, }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.tenants_tenantId_services_tenant_service_id, { tenant_id: tenantId, tenant_service_id: tenantServiceId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getTenantAttribute({ tenantId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.tenants_tenantId_attributes, { tenant_id: tenantId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
    });
  }

  async patchTenantAttribute({ tenantId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.tenants_tenantId_attributes, { tenant_id: tenantId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
    });
  }
  
  async patchTenantServiceAttribute({ tenantId,tenantServiceId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.tenants_tenantId_services_tenant_service_id_attribute, { tenant_id: tenantId, tenant_service_id: tenantServiceId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
    });
  } 

  async postAccount ({ payload, tenantId, parentId, name, status, withAttributes, orgLevel, billingCode, createOutboundSubs, allowSubaccountAutocreate, additionalHeaders, authorized = true, allowErrors = false } = {}) {
    const response = await request({
      method: 'POST',
      url: this.url + endpoints.accounts,
      payload: payload || dataGenerator.postAccountPayload({ tenantId, parentId, name, status, withAttributes, orgLevel, billingCode, createOutboundSubs, allowSubaccountAutocreate }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.account_id) {
      this.created_account_ids.push(response.body.account_id);
    }
    return response;
  }

  async patchAccountServiceAttribute({ accountId,accountServiceId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.accounts_accountId_services_account_service_id_attributes, { account_id: accountId, account_service_id: accountServiceId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
    });
  } 

  async postAccountServcies ({ payload,serviceId, accountId, additionalHeaders, authorized = true, allowErrors = false }) {
    const response = await request({
      method: 'POST',
      url: format(this.url + endpoints.accounts_accountId_services, { account_id: accountId }),
      payload: payload || {
        ...(serviceId !== undefined ? { service_id: serviceId } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.account_id) {
      this.created_account_ids.push(response.body.account_id);
    }
    return response;
  }

  async getAccount ({ accountId, includeFqdn, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.accounts_accountId, { account_id: accountId }),
      parameters: {
        ...(includeFqdn !== undefined ? { include_fqdn: includeFqdn } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getAccountSearch({
    filters,
    sorting,
    additionalHeaders,
    authorized = true,
    allowErrors = false,
  }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.accounts_search),
      parameters: {
        ...(filters !== undefined ? { filter: filters } : {}),
        ...(sorting !== undefined ? { sort: sorting } : {}),
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
    });
  }

  async getAccountLineage ({ accountId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.accounts_accountId_lineage, { account_id: accountId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getAccountsByName ({ searchText, parentId, tenantId, includeFqdn, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.accounts_byname_accountName, { account_name: searchText }),
      parameters: {
        ...(parentId ? { parent_id: parentId } : {}),
        ...(tenantId ? { tenant_id: tenantId } : {}),
        ...(includeFqdn !== undefined ? { include_fqdn: includeFqdn } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async patchAccount ({ accountId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.accounts_accountId, { account_id: accountId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async deleteAccount ({ accountId, forceDelete, additionalHeaders, logs, authorized = true, allowErrors = false } = {}) {
    return request({
      method: 'DELETE',
      url: format(this.url + endpoints.accounts_accountId, { account_id: accountId }),
      parameters: {
        ...(forceDelete ? { force_delete: forceDelete } : {} )
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
      logs
    });
  }

  async postAccountsMerge ({ sourceAccountId, destinationAccountId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: this.url + endpoints.accounts_merge,
      payload: payload || {
        ...(sourceAccountId !== undefined ? { source_account_id: sourceAccountId } : {}),
        ...(destinationAccountId !== undefined ? { destination_account_id: destinationAccountId } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postAccountPrincipal ({ accountId, principalId, roles, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: format(this.url + endpoints.accounts_accountId_principals, { account_id: accountId }),
      payload: {
        ...(principalId ? { principal_id: principalId } : {}),
        ...(roles ? { roles } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getAccountPrincipals ({ accountId, page, size, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.accounts_accountId_principals, { account_id: accountId }),
      parameters: {
        ...(page ? { page } : {}),
        ...(size ? { size } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async deleteAccountPrincipal ({ accountId, principalId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(this.url + endpoints.accounts_accountId_principals, { account_id: accountId }),
      parameters: {
        ...(principalId ? { principal_id: principalId } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postPrincipalMoveaccount ({ principalId, sourceAccountId, destinationAccountId, moveSubscriptions, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: format(this.url + endpoints.principals_principalId_moveaccount, { principal_id: principalId }),
      payload: {
        ...(sourceAccountId ? { source_account_id: sourceAccountId } : {}),
        ...(destinationAccountId ? { destination_account_id: destinationAccountId } : {}),
        ...(moveSubscriptions !== undefined ? { move_subscriptions: moveSubscriptions } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getAccountSubscriptions ({ accountId, page, size, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.accounts_accountId_subscriptions, { account_id: accountId }),
      parameters: {
        ...(page ? { page } : {}),
        ...(size ? { size } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getAccountSubaccounts ({ accountId, includeAccountInfo, includeInactiveAccounts, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.accounts_accountId_subaccounts, { account_id: accountId }),
      parameters: {
        ...(includeAccountInfo !== undefined ? { include_account_info: includeAccountInfo } : {}),
        ...(includeInactiveAccounts !== undefined ? { include_inactive_accounts: includeInactiveAccounts } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getAccountAttributes ({ accountId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.accounts_accountId_attributes, { account_id: accountId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getAccountServcies ({ accountId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.accounts_accountId_services, { account_id: accountId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getAccountServiceDetails({ accountId, accountServiceId, payload, additionalHeaders, authorized = true, allowErrors = false, }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.accounts_accountId_services_account_service_id, { account_id: accountId, account_service_id: accountServiceId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getAccountServiceAttribute({ accountId, accountServiceId, payload, additionalHeaders, authorized = true, allowErrors = false, }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.accounts_accountId_services_account_service_id_attributes, { account_id: accountId, account_service_id: accountServiceId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async patchAccountAttribute ({ accountId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.accounts_accountId_attributes, { account_id: accountId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async putPrincipalShallowcopy ({ principalId = faker.string.uuid(), payload, tenantId, principalType, name, emailAddress, status, additionalHeaders, authorized = true, allowErrors = false } = {}) {
    const response = await request({
      method: 'PUT',
      url: format(this.url + endpoints.principals_principalId_shallowcopy, { principal_id: principalId }),
      payload: payload || dataGenerator.putPrincipalShallowcopyPayload({ principalId, tenantId, principalType, name, emailAddress, status }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.principal_id) {
      this.created_principal_ids.push(response.body.principal_id);
    }
    return response;
  }

  async getPrincipalAttribute({ principalId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.principals_principalId_attributes, { principal_id: principalId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
    });
  }

  async patchPrincipalAttribute ({ principalId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.principals_principalId_attributes, { principal_id: principalId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getPrincipalById ({ principalId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.principals_byid_principalId, { principal_id: principalId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getPrincipalByEmailAddress ({ emailAddress, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.principals_byemail_emailAddress, { email_address: emailAddress }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getPrincipalSubscriptions ({ principalId, page, size, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.principals_principalId_subscriptions, { principal_id: principalId }),
      parameters: {
        ...(page ? { page } : {}),
        ...(size ? { size } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getPrincipals ({ name, tenantId, accountId, status, page, size, sort, additionalHeaders, authorized = true, allowErrors = false } = {}) {
    return request({
      method: 'GET',
      url: this.url + endpoints.principals,
      parameters: {
        ...(name ? { name } : {}),
        ...(tenantId ? { tenant_id: tenantId } : {}),
        ...(accountId ? { account_id: accountId } : {}),
        ...(status ? { status } : {}),
        ...(page ? { page } : {}),
        ...(size ? { size } : {}),
        ...(sort ? { sort } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async putPrincipalRolesInAccount ({ accountId, principalId, payload, roleNames, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PUT',
      url: format(this.url + endpoints.accounts_accountId_principals_principalId_roles, { account_id: accountId, principal_id: principalId }),
      payload: payload || {
        ...(roleNames ? { role_names: roleNames } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postSubscription ({ payload, accountId, serviceId, subscribers, attributes, faxNumber, additionalHeaders, authorized = true, allowErrors = false }) {
    const response = await request({
      method: 'POST',
      url: format(this.url + endpoints.accounts_accountId_subscriptions, { account_id: accountId }),
      payload: payload || dataGenerator.postSubscriptionPayload({
        serviceId,
        subscribers,
        attributes,
        faxNumber
      }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && response.body.subscription_id) {
      this.created_subscription_ids.push(response.body.subscription_id);
    }
    if (response.body && response.body.attributes && response.body.attributes.fax_number) {
      this.used_faxnumber_dids.push(response.body.attributes.fax_number.toString());
    }
    return response;
  }

  async deleteSubscription ({ subscriptionId, additionalHeaders, authorized = true, allowErrors = false, logs }) {
    return request({
      method: 'DELETE',
      url: format(this.url + endpoints.subscriptions_subscriptionId, { subscription_id: subscriptionId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
      logs
    });
  }

  async getSubscriptionNotificationEmails ({ subscriptionId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.subscriptions_subscriptionId_notification_emails, { subscription_id: subscriptionId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getSubscriptionByFaxNumber ({ faxNumber, additionalHeaders, authorized = true, allowErrors = false, logs = true }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.subscriptions_faxInbound_faxNumber, { fax_number: faxNumber }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
      logs
    });
  }

  async getSubscription ({ subscriptionId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.subscriptions_subscriptionId, { subscription_id: subscriptionId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getAllServices ({ additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.services),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getAllServicesByParams ({ params, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.services),
      parameters: params,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postService({
    payload,
    serviceTypeId,
    brandCode,
    additionalHeaders,
    authorized = true,
    allowErrors = false,
  } = {}) {
    const response = await request({
      method: 'POST',
      url: this.url + endpoints.services,
      payload: payload || dataGenerator.postServicePayload({ serviceTypeId, brandCode }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
    });
    if (response.body && response.body.service_id) {
      this.created_service_ids.push(response.body.service_id);
    }
    return response;
  }

  async patchService({
    serviceId,
    payload,
    additionalHeaders,
    authorized = true,
    allowErrors = false,
  }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.services_serviceId, { service_id: serviceId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
    });
  }

  async deleteService({
    serviceId,
    additionalHeaders,
    authorized = true,
    allowErrors = false,
  }) {
    return request({
      method: 'DELETE',
      url: format(this.url + endpoints.services_serviceId, { service_id: serviceId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getSingleServiceRecord({
    serviceId,
    additionalHeaders,
    authorized = true,
    allowErrors = false,
  }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.services_serviceId, { service_id: serviceId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
    });
  }

  async getServiceAttributes({
    serviceId,
    additionalHeaders,
    authorized = true,
    allowErrors = false,
  }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.services_serviceId_attributes, { service_id: serviceId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
    });
  }

  async patchServiceGenericAttribute({ serviceId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.services_serviceId_attributes, { service_id: serviceId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
    });
  }

  async getSubscriptionByServiceKey ({ servicekey, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.subscriptions_byservicekey_servicekey, { servicekey }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async patchSubscription ({ subscriptionId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.subscriptions_subscriptionId, { subscription_id: subscriptionId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getSubscriptionAttributes ({ subscriptionId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.subscriptions_subscriptionId_attributes, { subscription_id: subscriptionId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async patchSubscriptionAttribute ({ subscriptionId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.subscriptions_subscriptionId_attributes, { subscription_id: subscriptionId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getSubscriptionPrincipals ({ subscriptionId, additionalHeaders, authorized = true, allowErrors = false, logs = true }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.subscriptions_subscriptionId_principals, { subscription_id: subscriptionId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
      logs
    });
  }

  async putSubscriptionPrincipalEntitlements ({ subscriptionId, principalId, entitlementNames, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PUT',
      url: format(this.url + endpoints.subscriptions_subscriptionId_principals_principalId_entitlements, { subscription_id: subscriptionId, principal_id: principalId }),
      payload: {
        ...(entitlementNames ? { entitlement_names: entitlementNames } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async postSubscriptionPrincipal ({ subscriptionId, payload, principalId, entitlements, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'POST',
      url: format(this.url + endpoints.subscriptions_subscriptionId_principals, { subscription_id: subscriptionId }),
      payload: payload || {
        principal_id: principalId,
        entitlements: entitlements || ['CREATE', 'READ', 'UPDATE', 'DELETE']
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async deleteSubscriptionPrincipal ({ subscriptionId, principalId, additionalHeaders, authorized = true, allowErrors = false, logs }) {
    return request({
      method: 'DELETE',
      url: format(this.url + endpoints.subscriptions_subscriptionId_principals, { subscription_id: subscriptionId }),
      parameters: {
        ...(principalId ? { principal_id: principalId } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
      logs
    });
  }

  async postFaxnumber ({ payload, didNumber, countryCallingCode, areaCode, isTollfree, origin, tenantId, additionalHeaders, authorized = true, allowErrors = false } = {}) {
    const response = await request({
      method: 'POST',
      url: this.url + endpoints.faxnumbers,
      payload: payload || dataGenerator.postFaxnumberPayload({ didNumber, countryCallingCode, areaCode, isTollfree, origin, tenantId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
    if (response.body && (response.body.faxnumber_id || response.body.fax_number_id)) {
      this.created_faxnumber_ids.push(response.body.faxnumber_id || response.body.fax_number_id);
    }
    return response;
  }

  async postFaxnumberReset ({ faxnumberId, additionalHeaders, authorized = true, allowErrors = false, logs } = {}) {
    return request({
      method: 'POST',
      url: format(this.url + endpoints.faxnumbers_faxnumberId_reset, { faxnumber_id: faxnumberId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
      logs
    });
  }

  async getFaxnumbersByAreacode ({ areacode, status, numberToReturn, includeSubscriptionInfo, retrieveUntenanted, additionalHeaders, logs, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.faxnumbers_byAreacode_areacode, { areacode }),
      parameters: {
        ...(status !== undefined ? { status } : {}),
        ...(numberToReturn !== undefined ? { number_to_return: numberToReturn } : {}),
        ...(includeSubscriptionInfo !== undefined ? { include_subscription_info: includeSubscriptionInfo } : {}),
        ...(retrieveUntenanted !== undefined ? { retrieve_untenanted: retrieveUntenanted } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors,
      logs
    });
  }

  async getFaxnumbersByTenantId ({ status, page, size, includeSubscriptionInfo, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: this.url + endpoints.faxnumbers,
      parameters: {
        ...(status !== undefined ? { status } : {}),
        ...(includeSubscriptionInfo !== undefined ? { include_subscription_info: includeSubscriptionInfo } : {}),
        ...(page !== undefined ? { pageNum: page } : {}),
        ...(size !== undefined ? { size } : {})
      },
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getFaxnumberByDid ({ didNumber, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.faxnumbers_byDid_didNumber, { did_number: didNumber }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  // Reset every fax number that was assigned to a subscription during the test run
  // (DIDs are tracked in `used_faxnumber_dids` at subscription creation time). This
  // returns the number back to AVAILABLE so it can be reused, preventing DID leakage
  // across runs. Intended for use in `after` cleanup hooks; failures are swallowed so
  // one un-resettable number does not abort the rest of the cleanup.
  async resetUsedFaxnumbers () {
    for (const didNumber of this.used_faxnumber_dids) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const { body } = await this.getFaxnumberByDid({ didNumber, allowErrors: true });
        if (body && (body.faxnumber_id || body.fax_number_id)) {
          // eslint-disable-next-line no-await-in-loop
          await this.postFaxnumberReset({ faxnumberId: body.faxnumber_id || body.fax_number_id, allowErrors: true });
        }
      } catch (e) { /* ignore individual reset failures during cleanup */ }
    }
  }

  async getFaxnumberById ({ faxnumberId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'GET',
      url: format(this.url + endpoints.faxnumbers_faxnumberId, { faxnumber_id: faxnumberId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async deleteFaxnumberById ({ faxnumberId, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'DELETE',
      url: format(this.url + endpoints.faxnumbers_faxnumberId, { faxnumber_id: faxnumberId }),
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async patchFaxnumberById ({ faxnumberId, payload, additionalHeaders, authorized = true, allowErrors = false }) {
    return request({
      method: 'PATCH',
      url: format(this.url + endpoints.faxnumbers_faxnumberId, { faxnumber_id: faxnumberId }),
      payload,
      headers: authorized ? { ...ACS.authHeader(), ...additionalHeaders } : additionalHeaders,
      allowErrors
    });
  }

  async getFaxNumber ({ areacodes = [...AREA_CODES], status, authorized = true, allowErrors = false }) {
    const areacode = areacodes.shift();
    const { body: { fax_numbers: faxNumbers} } = await this.getFaxnumbersByAreacode({
      status,
      areacode,
      numberToReturn: 100,
      authorized,
      allowErrors
    });
    if (!faxNumbers.length) {
      return this.getFaxNumber({ areacodes, status })
    }
    return sample(faxNumbers).did_number.toString();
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
}

module.exports = ACS;
