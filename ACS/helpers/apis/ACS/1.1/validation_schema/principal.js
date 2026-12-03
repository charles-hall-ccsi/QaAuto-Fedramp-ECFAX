module.exports = {
  title: 'Principal Schema',
  type: 'object',
  required: [
    "principal_id",
    "principal_type",
    "name",
    "accounts",
    "subscriptions",
    "status",
    "created_ts",
    "updated_ts"
  ],
  properties: {
    principal_id: { type: 'string', format: 'uuid' },
    principal_type: { type: 'string', enum: ['USER', 'SERVICE', 'TEAM'] },
    name: { type: 'string' },
    email_address: { type: 'string', format: 'email' },
    tenant_id: { type: 'string', format: 'uuid' },
    attributes: {
      type: 'object',
      required: [
        'fax_inbound_file_type',
        'primary_outbound_subscription',
        'timezone',
        'default_cover_page',
        'notifications_enabled'
      ],
      properties: {
        fax_inbound_file_type: { type: 'string' },
        primary_outbound_subscription: { type: 'string' },
        timezone: { type: 'string' },
        default_cover_page: { type: 'string' },
        notifications_enabled: { type: 'boolean' },        
        fax_back_number: { type:'string' }
      }
    },
    accounts: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          "account_id",
          "name",
          "roles"
        ],
        properties: {
          account_id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          roles: {
            type: 'array',
            items: {
              type: 'string',
              enum: [
                'ACCOUNT_ADMIN',
                'REPORT_VIEWER',
                'USER'
              ]
            }
          }
        }
      }
    },
    subscriptions: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          "subscription_id",
          "servicekey",
          "service_id",
          "service_name",
          "service_type",
          "account_id",
          "account_name",
          "entitlements"
        ],
        properties: {
          subscription_id: { type: 'string', format: 'uuid' },
          servicekey: { type: 'integer' },
          service_id: { type: 'string', format: 'uuid' },
          service_name: { type: 'string' },
          service_type: { type: 'string' },
          account_id: { type: 'string', format: 'uuid' },
          account_name: { type: 'string' },
          entitlements: {
            type: 'array',
            items: {
              type: 'string',
              enum: [
                'CREATE',
                'READ',
                'UPDATE',
                'DELETE'
                // TODO: remove when sample data is fixed
                ,'WRITE'
              ]
            }
          }
        }
      }
    },
    status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
