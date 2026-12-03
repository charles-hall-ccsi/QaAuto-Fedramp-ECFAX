const controlPointSchema = require('./controlPoint');
const roleSchema = require('./role');

module.exports = {
  title: 'Control Point Permissions Schema',
  type: 'object',
  required: [
    'controlpoint',
    'permitted_roles'
  ],
  properties: {
    controlpoint: controlPointSchema,
    permitted_roles: {
      type: 'array',
      items: roleSchema
    }
  },
  additionalProperties: false
};
