const entityAttributeSchema = require('../entityAttribute');

module.exports = {
  title: 'GET Tenant Attributes Response Schema',
  type: 'array',
  items: entityAttributeSchema
};
