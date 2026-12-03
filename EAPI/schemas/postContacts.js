module.exports = {
    title: 'POST contacts schema',
    description: 'POST contacts response',
            type: 'object',
            required: [
                'addressbook_id', 'results_summary', 'results'
            ],
            properties: {
                addressbook_id: { type: 'string', format: 'uuid' },
                results_summary: {
                  type: 'object',
                  required: ['total', 'created', 'updated', 'duplicate', 'failed'],
                  properties: {
                    total: { type: 'integer'},
                    created: { type: 'integer'},
                    updated: { type: 'integer'},
                    duplicate: { type: 'integer'},
                    failed: { type: 'integer'}
                  }
                },
                results: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      contact: {
                        type: 'object',
                        properties: {
                          contact_id: { type: 'string', format: 'uuid' },
                          first_name: { type: 'string' },
                          last_name: { type: 'string' },
                          fax_number: { type: 'string' }
                        }
                      },
                      result: { type: 'string', enum: ['INSERTED', 'FAILED', 'UPDATED', 'DUPLICATE'] },
                      errors: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: {
                            error_code: { type: 'string' },
                            element_name: { type: 'string' },
                            developer_message: { type: 'string' },
                            user_message: { type: 'string' }
                          },
                          additionalProperties: false
                        },
                        minItems: 0
                      }
                    },
                    additionalProperties: false
                  },
                  minItems: 0
                }
            },
  additionalProperties: false
};