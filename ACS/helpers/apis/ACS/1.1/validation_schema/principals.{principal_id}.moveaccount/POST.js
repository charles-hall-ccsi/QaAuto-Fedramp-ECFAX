module.exports = {
  title: 'POST Move Principal to Another Account Response Schema',
  type: 'object',
  required: [
    'principal_id',
    'principal_name',
    'source_account_id',
    'destination_account_id'
  ],
  properties: {
    principal_id: { type: 'string', format: 'uuid' },
    principal_name: { type: 'string' },
    source_account_id: { type: 'string', format: 'uuid' },
    destination_account_id: { type: 'string', format: 'uuid' },
    subscriptions_moved: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'subscription_id',
          'service_type'
        ],
        properties: {
          subscription_id: { type: 'string', format: 'uuid' },
          service_type: { type: 'string' }
        },
        additionalProperties: false
      }
    },
    subscriptions_not_moved: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'subscription_id',
          'service_type',
          'reason'
        ],
        properties: {
          subscription_id: { type: 'string', format: 'uuid' },
          service_type: { type: 'string' },
          reason: { type: 'string' }
        },
        additionalProperties: false
      }
    }
  }
};
