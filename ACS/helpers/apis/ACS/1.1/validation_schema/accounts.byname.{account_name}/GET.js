const accountSchema = require('../account');

module.exports = {
  title: 'GET Accounts By Name Response Schema',
  type: 'array',
  items: accountSchema
};
