module.exports = {
  title: 'Platform Service Subject',
  type: 'object',
  required: [
    'principal_id',
    'service_name',
    'created_ts',
    'updated_ts'
  ],
  properties: {
    principal_id: { type: 'string', format: 'uuid' },
    service_name: { type: 'string' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
