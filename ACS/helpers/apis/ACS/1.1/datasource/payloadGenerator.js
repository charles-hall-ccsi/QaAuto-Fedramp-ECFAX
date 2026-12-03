const { config, faker, lodash: { sample } } = require('../../../../common_libs');


function postAccountPayload ({ tenantId = config.get('account_details.tenant_id'), parentId = config.get('account_details.tenant_id'), name, status, withAttributes = false, orgLevel, billingCode,externalId, createOutboundSubs, allowSubaccountAutocreate } = {}) {
  const payload = {
    tenant_id: tenantId,
    name: name ?? `ACS Test Account (can be deleted) ${faker.string.uuid()}`
  };
  if (status) {
    payload.status = status;
  }
  if (parentId) {
    payload.parent_id = parentId;
  }
  if (withAttributes) {
    payload.attributes = {
      org_level: faker.commerce.department(),
      billing_code: faker.string.alphanumeric(10),
      create_outbound_subs: false,
      allow_subaccount_autocreate: true,
      external_id: faker.string.alphanumeric(10)
    };
  }
  if (orgLevel || billingCode || createOutboundSubs !== undefined || allowSubaccountAutocreate !== undefined || externalId !==undefined) {
    payload.attributes = {
      ...(orgLevel ? { org_level: orgLevel } : {}),
      ...(billingCode ? { billing_code: billingCode } : {}),
      ...(createOutboundSubs !== undefined ? { create_outbound_subs: createOutboundSubs } : {}),
      ...(allowSubaccountAutocreate !== undefined ? { allow_subaccount_autocreate: allowSubaccountAutocreate } : {}),
      ...(externalId ? { external_id: externalId } : {})
    }
  }
  return payload;
}

function postSubscriptionPayload ({ serviceId, subscribers, faxNumber, attributes } = {}) {
  const payload = {
    ...(serviceId ? { service_id: serviceId } : {})
  };
  if (faxNumber) {
    payload.fax_inbound = {
      fax_number: faxNumber
    };
  }
  if (subscribers) {
    payload.subscribers = subscribers;
  }
  if (attributes) {
    payload.attributes = attributes;
  }
  return payload;
}

function putPrincipalShallowcopyPayload ({ principalId, tenantId = config.get('account_details.tenant_id'), principalType = 'USER', name, emailAddress, status = 'ACTIVE' } = {}) {
  const payload = {
    tenant_id: tenantId,
    principal_type: principalType, // ['USER', 'SERVICE', 'TEAM']
    status
  };
  if (principalType === 'USER') {
    const defaultFirstName = faker.person.firstName();
    const defaultLastName = faker.person.lastName();
    payload.name = name || `${defaultFirstName} ${defaultLastName}`
    payload.email_address = emailAddress || `${defaultFirstName}.${defaultLastName}.${Date.now()}@gmail.com`
  }
  if (principalType === 'SERVICE') {
    payload.name = name || `Service Name ${Date.now()}`
  }
  // TODO: remove hack
  payload.principal_id = principalId;
  return payload;
}

function postFaxnumberPayload ({
  didNumber,
  countryCallingCode = '8',
  areaCode = '999',
  isTollfree = sample([true, false]),
  origin = sample(['PURCHASED', 'PORTED']),
  tenantId = config.get('account_details.tenant_id')
} = {}) {
  const generatedDid = `${countryCallingCode}${areaCode}${faker.number.int({ min: 1000000, max: 9999999 })}`;
  return {
    did_number: didNumber || parseInt(generatedDid),
    country_calling_code: parseInt(countryCallingCode),
    area_code: parseInt(areaCode),
    is_tollfree: isTollfree,
    origin,
    tenant_id: tenantId
  };
}

function postServicePayload({ serviceTypeId, brandCode,attributeBundleId, serviceName, serviceDescription } = {}) {
  const payload = {
    service_type_id: serviceTypeId,
    brand_code: brandCode,
    service_name: serviceName ?? `${faker.company.companyName()}`,
    description: serviceDescription ?? `${faker.word.words(5)}`,
    product_sku: `${faker.string.alphanumeric(25)}`,
    attribute_bundles: [
      {
        attributebundle_id:  attributeBundleId,
      },
    ],
  };
  return payload;
}

module.exports = {
  postAccountPayload,
  postSubscriptionPayload,
  putPrincipalShallowcopyPayload,
  postFaxnumberPayload,
  postServicePayload
};
