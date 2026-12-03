const path = require('path');
const { createDb } = require('../../shared/db');

module.exports = createDb({ certPath: path.resolve(__dirname, '../certs/us-gov-west-1-bundle.pem'), wrapErrors: true });
