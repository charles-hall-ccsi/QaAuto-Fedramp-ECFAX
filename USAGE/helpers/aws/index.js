const AWS = require('aws-sdk');
const { config } = require('../common_libs');

AWS.config.update({ region: config.get('aws.region') });

// Only log AWS SDK errors, not all operations
if (process.env.AWS_SDK_DEBUG === 'true') {
  AWS.config.logger = console;
}

module.exports = AWS;