const entityAttributeSchema = require('../entityAttribute');

module.exports = {
  title: 'GET Principal Attributes Response Schema',
  type: 'array',
  items: entityAttributeSchema
};
