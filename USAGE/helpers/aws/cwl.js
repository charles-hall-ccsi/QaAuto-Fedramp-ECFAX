const AWS = require('./index');

const cwl = new AWS.CloudWatchLogs();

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

  static async filterLogEvents ({ logGroupName, filterPattern, startTime, allowEmpty = false }) {
    const params = {
      logGroupName,
      filterPattern,
      startTime
    };
    const events = await CWLUtils.getEvents(params);

    if (!events.length && !allowEmpty) {
      throw new Error(`cannot find logs using params: ${JSON.stringify(params)}`);
    }
    return events;
  }
}

module.exports = CWLUtils;
