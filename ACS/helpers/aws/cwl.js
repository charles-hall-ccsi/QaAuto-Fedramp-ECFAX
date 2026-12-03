const AWS = require('./index');
const { config } = require('../common_libs');
const { getJsonFromString } = require('../utils');

const cwl = new AWS.CloudWatchLogs();

const env = config.get('pure_env');

class CWLUtils {
  static async getEvents (params, events = []) {
    const response = await cwl.filterLogEvents(params).promise();
    if (response.events.length) {
      events.push(...response.events);
    }
    if (response.nextToken) {
      // eslint-disable-next-line no-param-reassign
      params.nextToken = response.nextToken;
      return CWLUtils.getEvents(params, events);
    }
    return events;
  }

  static getLogStreamNamePrefix (serviceName) {
    switch (serviceName) {
      case 'account-config-api':
        return `api/${env}_account-config_api`;
      case 'identity-api':
        return `api/${env}_identity_api`;
      default:
        throw new Error(`Cannot find LogStreamNamePrefix mapping for provided service name: ${serviceName}`);
    }
  }

  static getLogGroupName (serviceName) {
    switch (serviceName) {
      case 'account-config-api':
        return `/${env}/account-config/api`;
      case 'identity-api':
        return `/${env}/identity/api`;
      default:
        throw new Error(`Cannot find LogGroupName mapping for provided service name: ${serviceName}`);
    }
  }

  static async filterLogEvents ({ serviceName, filterPattern, startTime, allowEmpty = false, messageOnly = true }) {
    const logStreamNamePrefix = CWLUtils.getLogStreamNamePrefix(serviceName);
    const logGroupName = CWLUtils.getLogGroupName(serviceName);
    const params = {
      logGroupName,
      logStreamNamePrefix,
      filterPattern,
      startTime,
      interleaved: true
    };
    const events = await CWLUtils.getEvents(params);

    if (!events.length && !allowEmpty) {
      throw new Error(`cannot find logs using params: ${JSON.stringify(params)}`);
    }
    if (messageOnly) {
      return events.map(event => getJsonFromString(event.message));
    }
    return events;
  }
}

module.exports = CWLUtils;
