const principalSchema = require('../principal');

module.exports = {
  title: `GET Principals Response Schema`,
  type: 'array',
  items: principalSchema
};
