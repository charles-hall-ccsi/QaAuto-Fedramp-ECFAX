module.exports = {
  title: 'Account Schema',
  type: 'object',
  required: [
    'account_id',
    'tenant_id',
    'name',
    'status',
    'attributes',
    'created_ts',
    'updated_ts'
  ],
  properties: {
    account_id: { type: 'string', format: 'uuid' },
    tenant_id: { type: 'string', format: 'uuid' },
    parent_id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    parent_name: { type: 'string' },
    status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'CLOSED'] },
    fqdn: { type: 'string' },
    attributes: {
      type: 'object',
      required: [
        'org_level',
        'billing_code',
        'create_outbound_subs',
        'allow_subaccount_autocreate',
        'external_id'
      ],
      properties: {
        org_level: { type: 'string' },
        billing_code: { type: 'string' },
        create_outbound_subs: { type: 'boolean' },
        allow_subaccount_autocreate: { type: 'boolean' },
        external_id: { type: 'string' }
      },
      additionalProperties: false
    },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
