module.exports = {
  title: 'POST Accounts Merge Response Schema',
  type: 'object',
  required: [
    'source_account_id',
    'destination_account_id',
    'principals_transferred',
    'subscriptions_transferred',
  ],
  properties: {
    source_account_id: { type: 'string', format: 'uuid' },
    destination_account_id: { type: 'string', format: 'uuid' },
    principals_transferred: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'principal_id',
          'principal_name'
        ],
        properties: {
          principal_id: { type: 'string', format: 'uuid' },
          principal_name: { type: 'string' }
        },
        additionalProperties: false
      }
    },
    subscriptions_transferred: {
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
    }
  },
  additionalProperties: false
};
