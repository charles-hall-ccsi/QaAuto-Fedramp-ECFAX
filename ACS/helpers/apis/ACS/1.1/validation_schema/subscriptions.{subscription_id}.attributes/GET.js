const entityAttributeSchema = require('../entityAttribute');

module.exports = {
  title: 'GET Subscription Attributes Response Schema',
  type: 'array',
  items: entityAttributeSchema
};
