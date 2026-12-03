module.exports = {
  title: '400 404 500 Error response body schema',
  type: 'object',
  required: ['developer_message', 'user_message'],
  properties: {
    error_code: { type: 'string' },
    developer_message: { type: 'string' },
    user_message: { type: 'string' },
    element_name: { type: 'string' }
  },
  additionalProperties: false
};
