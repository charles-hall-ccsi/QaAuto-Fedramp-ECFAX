const passwordAlgoSchema = require('../passowordalgorithms');

module.exports = {
  title: 'GET Password Algorithm Schema',
  type: 'object',
  items: passwordAlgoSchema,
};


