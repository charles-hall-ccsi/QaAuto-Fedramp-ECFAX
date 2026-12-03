module.exports = {
  title: 'Federation Schema',
  type: 'object',
  required: [
    'federation_id',
    'principal_id',
    'tenant_id',
    'external_id',
    'created_ts',
    'updated_ts'
  ],
  properties: {
    federation_id: { type: 'string', format: 'uuid' },
    principal_id: { type: 'string', format: 'uuid' },
    tenant_id: { type: 'string', format: 'uuid' },
    external_system: { type: 'string', format: 'uri' },
    registration_id: { type: 'string', format: 'uuid' },
    external_id: { type: 'string' },
    external_username: { type: 'string' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
