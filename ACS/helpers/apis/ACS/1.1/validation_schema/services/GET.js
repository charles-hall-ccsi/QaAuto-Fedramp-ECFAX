const servicesSchema = require('../services');

module.exports = {
  title: `GET Services Response Schema`,
  type: 'array',
  items: servicesSchema
};
