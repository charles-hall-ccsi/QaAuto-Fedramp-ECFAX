module.exports = {
  title: 'Generic Error Response Schema',
  type: 'array',
  minItems: 1,
  items: {
    type: 'object',
    required: [
      'error_message'
    ],
    properties: {
      error_message: { type: 'string' },
      element_name: { type: 'string' }
    },
    additionalProperties: false
  }
};
