module.exports = {
  title: 'Tenant Schema',
  type: 'object',
  required: [
    'id',
    'name',
    'status',   
    'created_ts',
    'updated_ts'
  ],
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    customer_id: { type: ['string', 'null'] },
    reseller_id: { type: ['string', 'null'] },
    status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'CLOSED'] },
    attributes: {
      type: 'object',
      required: [
        'time_format',            
        'datetime_format',
        'date_format',
        'notification_email_from_name',
        'notification_email_from_address',
        'usage_report_enabled',    
        'fax_back_enabled'
      ],
      properties: {        
        time_format: { type: 'string' },
        datetime_format: { type: 'string' },
        date_format: { type: 'string' },
        timezone: { type: 'string' },
        notification_email_from_name: { type: 'string' },
        notification_email_from_address: { type: 'string' },
        usage_report_bucket: { type: 'string' },
        usage_report_enabled: { type: 'boolean' },
        welcome_mail_config : {  type: 'object' },
        fax_back_enabled: { type: 'boolean' },
        image_download_enabled: { type: 'boolean' }
      }
    },
    services: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'tenant_id',
          'tenant_service_id',
          'service_id',
          'name',
          'type',
          'status',
          'max_subscriptions',
          'SKU'
        ],
      properties:{
        tenant_id: { type: 'string', format: 'uuid' },
        tenant_service_id: { type: 'string', format: 'uuid' },
        service_id: { type: 'string', format: 'uuid' },        
        name: { type: 'string' },
        type: { type: 'string' },
        status: { type: 'string' },
        max_subscriptions: { type: 'number' },
        SKU: { type: 'string' }
      }
      }
    },
    sso_landing_page_url: { type: 'string', format: 'uri' },
    session_timeout_mins: { type: 'integer' },
    root_account_id: { type: 'string', format: 'uuid' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
