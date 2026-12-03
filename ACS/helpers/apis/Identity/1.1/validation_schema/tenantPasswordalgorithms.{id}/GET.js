const passwordAlgoSchema = require('../tenantPassowordalgorithms');

module.exports = {
  title: 'GET Password Algorithm Schema',
  type: 'object',
  items: passwordAlgoSchema,
};


