module.exports = {
  title: 'Notifications schema',
  type: 'object',
  required: ['count', 'items'],
  properties: {
    count: { type: 'integer' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'fax_id', 'notify_id', 'fax_direction', 'fax_completed_timestamp', 'notify_type', 'notify_destination', 'sent_status'
        ],
        properties: {
          fax_id: {
            type: 'string',
            format: 'uuid'
          },
          notify_id: {
            type: 'string',
            format: 'uuid'
          },
          fax_direction: {
            type: 'string',
            enum: ['INBOUND', 'OUTBOUND']
          },
          fax_completed_timestamp: { type: 'string' },
          notify_type: {
            type: 'string',
            enum: ['EMAIL', 'WEBHOOK', 'ROUTER']
          },
          notify_destination: { type: 'string' },
          sent_status: {
            type: 'string',
            enum: ['NEW', 'QUEUED', 'SUCCESSFUL', 'FAILED', 'SENT', 'NOT_SENT', 'PUBLISHED']
          }
        },
        additionalProperties: false
      },
      minItems: 0
    }
  }
};
