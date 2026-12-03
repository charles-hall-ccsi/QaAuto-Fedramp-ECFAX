module.exports = {
  title: 'Key Schema',
  type: 'object',
  required: [
    'key_id',
    'key_name',
    'key_type',
    'algorithm',
    'issuer',
    'principal_id',
    'start_date',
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
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
