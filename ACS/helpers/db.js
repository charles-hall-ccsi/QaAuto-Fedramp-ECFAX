const path = require('path');
const { createDb, POOL_TUNING } = require('../../shared/db');

module.exports = createDb({ certPath: path.resolve(__dirname, '../certs/us-gov-west-1-bundle.pem'), pool: POOL_TUNING });
