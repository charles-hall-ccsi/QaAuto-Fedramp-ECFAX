module.exports = {
  title: 'Session Token Schema',
  type: 'object',
  required: [
    'sub',
    'sub_type',
    'tenant_id',
    'user',
    'accounts',
    'subscriptions',
    'platform_roles'
  ],
  properties: {
    sub: { type: 'string', format: 'uuid' },
    sub_type: { type: 'string', enum: ['user', 'service'] },
    tenant_id: { type: 'string', format: 'uuid' },
    user: {
      type: 'object',
      required: [
        'external_id',
        'first_name',
        'last_name',
        'email',
        'timezone'
      ],
      properties: {
        external_id: { type: 'string' },
        first_name: { type: 'string' },
        last_name: { type: 'string' },
        email: { type: 'string' },
        timezone: { type: 'string' }
      },
    },
    accounts: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'account_id',
          'name',
          'roles'
        ],
        properties: {
          account_id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          roles: {
            type: 'array',
            items: { type: 'string', enum: ['user', 'admin'] }
          },
        }
      }
    },
    subscriptions: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'subscription_id',
          'servicekey',
          'type',
          'account_id',
          'entitlements'
        ],
        properties: {
          subscription_id: { type: 'string', format: 'uuid' },
          servicekey: { type: 'integer' },
          type: { type: 'string' },
          account_id: { type: 'string', format: 'uuid' },
          entitlements: {
            type: 'array',
            items: { type: 'string', enum: ['CREATE', 'READ', 'UPDATE', 'DELETE'] }
          },
        }
      }
    },
    platform_roles: {
      type: 'array',
      items: { type: 'string' }
    }
  },
  additionalProperties: false
};
