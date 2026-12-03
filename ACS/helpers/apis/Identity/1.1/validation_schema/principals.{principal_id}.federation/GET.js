module.exports = {
  title: `Principal's Federation Schema`,
  type: 'object',
  required: [
    'principal_id',
    'external_id',
    'external_system'
  ],
  properties: {
    principal_id: { type: 'string', format: 'uuid' },
    external_system: { type: 'string', format: 'uri' },
    registration_id: { type: 'string', format: 'uuid' },
    external_id: { type: 'string' },
    external_user_name: { type: 'string' },
    logout_callback_url: { type: 'string', format: 'uri' },
    login_url: { type: 'string', format: 'uri' }
  },
  additionalProperties: false
};
