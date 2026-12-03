module.exports = {
  title: 'GET FaxNumbers by Area Code',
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
          tenant_id: { type: 'string', format: 'uuid' },
          did_number: { type: 'integer' },
          country_calling_code: { type: 'integer' },
          area_code: { type: 'integer' },
          is_tollfree: { type: 'boolean' },
          status: { type: 'string', enum: ['AVAILABLE', 'ASSIGNED', 'RECYCLING', 'DECOMMED'] },
          subscription: {
            type: 'object',
            required: [
              'subscription_id',
              'account_id',
              'account_name',
              'status',
              'service_id',
              'service_name',
              'service_type'

            ],
            properties: {
              subscription_id: { type: 'string', format: 'uuid' },
              account_id: { type: 'string', format: 'uuid' },
              account_name: { type: 'string' },
              status: { type: 'string' },
              service_id: { type: 'string', format: 'uuid' },
              service_name: { type: 'string' },
              service_type: { type: 'string' }

            },
            additionalProperties: false
          }
        },
        additionalProperties: false
      }
    }
  },
  additionalProperties: false
};
