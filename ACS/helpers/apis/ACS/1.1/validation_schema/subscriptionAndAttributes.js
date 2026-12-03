module.exports = {
  title: 'Subscription and Attributes Schema',
  type: 'object',
  required: [
    'subscription_id',
    'servicekey',
    'service_id',
    'service_type',
    'service_name',
    'account_id',
    'account_name',
    'tenant_id',
    'status',
    'start_date',
    // 'end_date',
    'attributes',
    'created_ts',
    'updated_ts'
  ],
  properties: {
    subscription_id: { type: 'string', format: 'uuid' },
    servicekey: { type: 'integer' },
    service_id: { type: 'string', format: 'uuid' },
    service_type: { type: 'string', enum: ['FAX_INBOUND', 'FAX_OUTBOUND']},
    service_name: { type: 'string' },
    account_id: { type: 'string', format: 'uuid' },
    account_name: { type: 'string' },
    tenant_id: { type: 'string', format: 'uuid' },
    status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'CLOSED', 'SUSPENDED'] },
    start_date: { type: 'string', format: 'date-time' },
    end_date: { type: 'string', format: 'date-time' },
    attributes: {
      type: 'object',
      required: [
        'brand',
        'email_notifications_enabled',
        'external_email_addresses',
        'webhook_notifications_enabled',
        'webhook_data'
      ],
      properties: {
        brand: { type: 'string' },
        fax_number: { type: 'string' },
        email_notifications_enabled: { type: 'boolean' },
        external_email_addresses: {
          type: 'array',
          items: { type: 'string', format: 'email' }
        },
        webhook_notifications_enabled: { type: 'boolean' },
        webhook_data: {
          type: 'array',
          items: { type: 'object' }
        }
      }
    },
    fax_number: { type: 'integer' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  }
};
