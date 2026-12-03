module.exports = {
  title: 'GET Account Subscriptions Response Schema',
  type: 'array',
  items: {
    type: 'object',
    required: [
      'subscription_id',
      'servicekey',
      'service_id',
      'service_type',
      'status'
    ],
    properties: {
      subscription_id: { type: 'string', format: 'uuid' },
      servicekey: { type: 'integer' },
      service_id: { type: 'string', format: 'uuid' },
      tenant_service_id: { type: 'string', format: 'uuid' },
      service_type: { type: 'string', enum: ['FAX_INBOUND', 'FAX_OUTBOUND'] },
      status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'CLOSED', 'SUSPENDED'] },
      attributes: {
        type: 'object',
        // required: [
        //   'brand',
        //   'email_notifications_enabled',
        //   'external_email_addresses',
        //   'webhook_notifications_enabled',
        //   'webhook_data'
        // ],
        properties: {
          brand: { type: 'string' },
          fax_number: { type: 'string' },
          email_notifications_enabled: { type: 'boolean' },
          external_email_addresses: {
            type: 'array',
            items: { type: 'string'}
          },
          webhook_notifications_enabled: { type: 'boolean' },
          webhook_data: {
            type: 'array',
            items: { type: 'object' }
          }
        }
      },
    },
    additionalProperties: false
  }
};
