const controlPoint = require('./controlPoint');

module.exports = {
  title: 'Role Permissions Schema',
  type: 'object',
  required: [
    'role_id',
    'role_name',
    'permissions'
  ],
  properties: {
    role_id: { type: 'string', format: 'uuid' },
    role_name: { type: 'string' },
    permissions: {
      type: 'array',
      items: controlPoint
    }
  },
  additionalProperties: false
};
