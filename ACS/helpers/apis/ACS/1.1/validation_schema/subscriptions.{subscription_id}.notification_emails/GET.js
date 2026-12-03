module.exports = {
  title: 'GET Subscription Email Addresses Response Schema',
  type: 'object',
  required: [
    "emails"
  ],
  properties: {
    emails: {
      type: 'array',
      items: { type: 'string', format: 'email' }
    }
  },
  additionalProperties: false
};
