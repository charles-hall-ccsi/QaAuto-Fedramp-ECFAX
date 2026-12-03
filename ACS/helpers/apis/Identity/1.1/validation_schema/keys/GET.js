const keySchema = require('../key');

module.exports = {
  title: 'GET Keys Response Schema',
  type: 'array',
  items: keySchema,
};
