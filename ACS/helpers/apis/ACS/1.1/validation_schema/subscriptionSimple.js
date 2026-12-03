module.exports = {
  title: 'Simple Subscription Schema',
  type: 'object',
  required: [
    'subscription_id',
    'servicekey',
    'service_id',
    'account_id',
    'account_name',
    'tenant_id',
    'service_type',
    'status',
    'start_date',
    'end_date',
    'created_ts',
    'updated_ts'
  ],
  properties: {
    subscription_id: { type: 'string', format: 'uuid' },
    servicekey: { type: 'integer' },
    service_id: { type: 'string', format: 'uuid' },
    account_id: { type: 'string', format: 'uuid' },
    account_name: { type: 'string' },
    tenant_id: { type: 'string', format: 'uuid' },
    service_type: { type: 'string' },
    status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'CLOSED', 'SUSPENDED'] },
    start_date: { type: 'string', format: 'date-time' },
    end_date: { type: 'string', format: 'date-time' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
