module.exports = {
  title: 'POST Keys Rotate Response Schema',
  type: 'object',
  required: [
    'key_id',
    'key_name',
    'key_type',
    'algorithm',
    'issuer',
    'start_date',
    'private_encoded_value',
    'created_ts',
    'updated_ts'
  ],
  properties: {
    key_id: { type: 'string', format: 'uuid' },
    key_name: { type: 'string' },
    key_type: { type: 'string', enum: ['USER', 'SERVICE'] },
    algorithm: { type: 'string' },
    issuer: { type: 'string' },
    principal_id: { type: 'string', format: 'uuid' },
    tenant_id: { type: 'string', format: 'uuid' },
    start_date: { type: 'string' },
    end_date: { type: ['string', 'null'] },
    private_encoded_value: { type: 'string' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' },
    rotated_keys: {
      type: 'array',
      items: {
        type: 'object',
        required: ['key_id', 'key_name', 'start_date', 'end_date'],
        properties: {
          key_id: { type: 'string', format: 'uuid' },
          key_name: { type: 'string' },
          start_date: { type: 'string' },
          end_date: { type: 'string' }
        },
        additionalProperties: false
      }
    }
  },
  additionalProperties: false
};
