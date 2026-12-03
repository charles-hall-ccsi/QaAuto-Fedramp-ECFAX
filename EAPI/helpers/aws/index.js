const AWS = require('aws-sdk');
const { config } = require('../common_libs');
const CONFIG = require('../../config/constants');

AWS.config.update({ region: config.get(CONFIG.AWS.REGION) });
AWS.config.logger = console;

module.exports = AWS;