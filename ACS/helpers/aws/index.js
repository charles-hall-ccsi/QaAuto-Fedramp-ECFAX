const AWS = require('aws-sdk');
const { config } = require('../common_libs');

AWS.config.update({ region: config.get('aws.region') });
AWS.config.logger = console;

module.exports = AWS;
