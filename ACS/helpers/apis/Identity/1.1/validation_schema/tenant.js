module.exports = {
  title: 'Tenant Schema',
  type: 'object',
  required: [
    'tenant_id',
    'name',
    'created_ts',
    'updated_ts'
  ],
  properties: {
    tenant_id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
