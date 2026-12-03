const roleSchema = require('../role');

module.exports = {
  title: 'GET Roles Response Schema',
  type: 'array',
  minItems: 1,
  items: roleSchema
};
