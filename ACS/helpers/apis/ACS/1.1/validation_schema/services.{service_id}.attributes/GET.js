const entityAttributeSchema = require('../entityAttribute');

module.exports = {
  title: 'GET Service Attributes Response Schema',
  type: 'array',
  items: entityAttributeSchema
};
