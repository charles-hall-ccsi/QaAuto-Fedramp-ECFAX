module.exports = {
  title: 'Subscription and Subscribers Schema',
  type: 'object',
  required: [
    'subscription_id',
    'service_id',
    'tenant_service_id',
    'servicekey',
    'account_id',
    'account_name',
    'tenant_id',
    'service_type',
    'service_name',
    'status',
    'start_date',
    // 'end_date',
    'subscribers',
    'created_ts',
    'updated_ts'
  ],
  properties: {
    subscription_id: { type: 'string', format: 'uuid' },
    service_id: { type: 'string', format: 'uuid' },
    tenant_service_id: { type: 'string', format: 'uuid' },
    servicekey: { type: 'integer' },
    account_id: { type: 'string', format: 'uuid' },
    account_name: { type: 'string' },
    tenant_id: { type: 'string', format: 'uuid' },
    service_type: { type: 'string', enum: ['FAX_INBOUND', 'FAX_OUTBOUND']},
    service_name: { type: 'string' },
    status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'CLOSED', 'SUSPENDED'] },
    start_date: { type: 'string', format: 'date-time' },
    end_date: { type: 'string', format: 'date-time' },
    subscribers: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'principal_id',
          'name',
          'entitlements'
        ],
        properties: {
          principal_id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          entitlements: {
            type: 'array',
            items: { type: 'string', enum: ['CREATE', 'READ', 'UPDATE', 'DELETE'] }
          }
        }
      }
    },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
