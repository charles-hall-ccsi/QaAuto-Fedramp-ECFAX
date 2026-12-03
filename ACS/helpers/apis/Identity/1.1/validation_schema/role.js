module.exports = {
  title: 'Role Schema',
  type: 'object',
  required: [
    'role_id',
    'role_type',
    'name'
  ],
  properties: {
    role_id: { type: 'string', format: 'uuid' },
    role_type: { type: 'string', enum: ['PLATFORM', 'ACCOUNT'] },
    name: { type: 'string' }
  },
  additionalProperties: false
};
