const entityAttributeSchema = require('../entityAttribute');

module.exports = {
  title: 'GET Account Attributes Response Schema',
  type: 'array',
  items: entityAttributeSchema
};
