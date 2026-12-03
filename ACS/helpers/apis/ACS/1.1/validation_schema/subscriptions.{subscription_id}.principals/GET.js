module.exports = {
  title: 'GET Subscription Subscribers Response Schema',
  type: 'array',
  items: {
    type: 'object',
    required: [
      'principal_id',
      'name',
      'entitlements'
    ],
    properties: {
      principal_id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      entitlements: {
        type: 'array',
        items: { type: 'string', enum: ['CREATE', 'READ', 'UPDATE', 'DELETE'] }
      }
    }
  }
};
