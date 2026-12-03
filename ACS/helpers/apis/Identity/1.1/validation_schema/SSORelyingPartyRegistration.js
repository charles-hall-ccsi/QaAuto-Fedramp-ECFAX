const SSORelyingPartyRegistrationMetadata = require('./SSORelyingPartyRegistrationMetadata');

module.exports = {
  title: 'SSO Relying Party Registration Schema',
  type: ['object','array'],
  required: [
    'registration_id',
    'name',
    'external_system',
    'tenant_id',
    'registrationmetadata',
    'saml_email_attr_name'
  ],
  properties: {
    registration_id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    external_system: { type: 'string' },
    tenant_id: { type: 'string', format: 'uuid' },
    metadata: { type: 'string' },
    registrationmetadata: {
      type: 'array',
      items: SSORelyingPartyRegistrationMetadata
    },
    saml_email_attr_name: { type: 'string' },
    decryption_key_ssm_property_name: { type: 'string' },
    decryption_cert_ssm_property_name: { type: 'string' },
    saml_firstname_attr_name: { type: 'string' },
    saml_lastname_attr_name: { type: 'string' },
    saml_assertion_consumer_service_location: { type: 'string' },
    saml_valid_recipients_url: { type: 'string' },
    saml_valid_audiences_url: { type: 'string' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  }
};
