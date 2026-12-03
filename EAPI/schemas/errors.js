module.exports = {
  title: 'Errors schema',
  type: 'object',
  required: ['errors'],
  properties: {
    correlation_id: { type: 'string' },
    errors: {
      type: 'array',
      items: {
        type: 'object',
        required: ['error_code', 'developer_message', 'user_message'],
        properties: {
          error_code: { type: 'string' },
          element_name: { type: 'string' },
          developer_message: { type: 'string' },
          user_message: { type: 'string' }
        },
        additionalProperties: false
      },
      minItems: 0
    },
    additionalProperties: false
  }
};
