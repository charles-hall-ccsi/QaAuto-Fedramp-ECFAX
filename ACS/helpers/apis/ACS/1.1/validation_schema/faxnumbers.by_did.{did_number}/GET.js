const faxNumberSchema = require('../faxNumber');

module.exports = {
  ...faxNumberSchema,
  title: 'GET FaxNumber by its DID number'
};
