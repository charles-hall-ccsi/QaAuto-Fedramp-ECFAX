module.exports = {
  title: 'POST Account Principal Response Schema',
  type: 'object',
  required: [
    'account_id',
    'principal'
  ],
  properties: {
    account_id: { type: 'string', format: 'uuid' },
    principal: {
      type: 'object',
      required: [
        "principal_id",
        "name",
        "roles"
      ],
      properties: {
        principal_id: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        roles: {
          type: 'array',
          // TODO: add enum values
          items: { type: 'string' }
        }
      },
      additionalProperties: false
    }
  },
  additionalProperties: false
};
