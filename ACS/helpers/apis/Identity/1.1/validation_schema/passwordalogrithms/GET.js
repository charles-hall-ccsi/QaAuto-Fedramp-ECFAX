const passwordAlgoSchema = require('../passowordalgorithms');

module.exports = {
  title: 'PATCH Password Algorithm Schema',
  type: 'array',
  items: passwordAlgoSchema,
};


