module.exports = {
  title: 'GET Account Principals Response Schema',
  type: 'array',
  items: {
    type: 'object',
    required: [
      "principal_id",
      "name",
      "type",
      "roles"
    ],
    properties: {
      principal_id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      type: { type: 'string', enum: ['USER', 'SERVICE'] },
      roles: {
        type: 'array',
        items: {
          type: 'string'
          // TODO: add valid enum values
          // , enum: ['USER']
        }
      }
    },
    additionalProperties: false
  }
};
