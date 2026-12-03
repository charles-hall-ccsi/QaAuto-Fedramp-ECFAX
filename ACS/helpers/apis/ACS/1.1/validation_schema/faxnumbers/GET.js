module.exports = {
  title: 'GET FaxNumbers by TenantId',
  type: 'object',
  required: [
    'fax_numbers'
  ],
  properties: {
    fax_numbers: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'fax_number_id',
          'did_number',
          'country_calling_code',
          'area_code',
          'status'
        ],
        properties: {
          fax_number_id: { type: 'string', format: 'uuid' },
          tenant_id: { type: 'string' },
          did_number: { type: 'integer' },
          country_calling_code: { type: 'integer' },
          area_code: { type: 'integer' },
          is_tollfree: { type: 'boolean' },
          status: { type: 'string', enum: ['AVAILABLE', 'ASSIGNED', 'RECYCLING', 'DECOMMED'] },
          subscription: {
            oneOf: [
              {
                // Empty object when fax number is AVAILABLE (not assigned)
                type: 'object',
                properties: {},
                additionalProperties: false,
                maxProperties: 0
              },
              {
                // Partial subscription object when fax number is ASSIGNED
                // Note: service_name and service_type are not included in this endpoint
                type: 'object',
                required: [
                  'subscription_id',
                  'account_id',
                  'account_name',
                  'status',
                  'service_id'
                ],
                properties: {
                  subscription_id: { type: 'string', format: 'uuid' },
                  account_id: { type: 'string', format: 'uuid' },
                  account_name: { type: 'string' },
                  status: { type: 'string' },
                  service_id: { type: 'string', format: 'uuid' }
                },
                additionalProperties: false
              }
            ]
          }
        },
        additionalProperties: false
      }
    }
  },
  additionalProperties: false
};
