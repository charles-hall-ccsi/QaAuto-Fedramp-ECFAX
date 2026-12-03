module.exports = {
  title: 'SSO Relying Party Registration Schema',
  type: 'object',
  required: [
    'registration_id',
    'registrationmetadata_id',
    'priority',
    'metadata',
    'created_ts',
    'updated_ts',
  ],
  properties: {
    registration_id: { type: 'string', format: 'uuid' },
    registrationmetadata_id: { type: 'string', format: 'uuid' },
    priority: { type: 'integer' },
    metadata: { type: 'string' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
