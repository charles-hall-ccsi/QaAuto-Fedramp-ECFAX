const { CloudWatchLogsClient, FilterLogEventsCommand } = require('@aws-sdk/client-cloudwatch-logs');
const { fromIni } = require('@aws-sdk/credential-provider-ini');
const config = require('config');
const logger = require('../logger');

// Lazily initialize the CloudWatch Logs client so that simply requiring this
// module does not throw when AWS config (e.g. region) is absent for an env
// like prod. The client is only built the first time it is actually needed.
let cwlClient;

function getClient () {
  if (!cwlClient) {
    const region = config.has('aws.region') ? config.get('aws.region') : undefined;
    if (!region) {
      throw new Error('AWS region is not configured for this environment (aws.region)');
    }
    const awsProfile = config.has('aws.profile') ? config.get('aws.profile') : undefined;
    cwlClient = new CloudWatchLogsClient({
      region,
      ...(awsProfile ? { credentials: fromIni({ profile: awsProfile }) } : {})
    });
  }
  return cwlClient;
}

class CWLUtils {
  /**
   * Recursively get all log events matching the filter
   * @param {Object} params - CloudWatch Logs filter parameters
   * @param {Array} [events=[]] - Accumulated events array
   * @returns {Promise<Array>} Array of log events
   * @throws {Error} If retrieval fails
   */
  static async getEvents (params, events = []) {
    try {
      const command = new FilterLogEventsCommand(params);
      const response = await getClient().send(command);
      
      if (response.events && response.events.length) {
        events.push(...response.events);
      }
      
      if (response.nextToken) {
        // eslint-disable-next-line no-param-reassign
        params.nextToken = response.nextToken;
        return CWLUtils.getEvents(params, events);
      }
      
      return events;
    } catch (error) {
      logger.error('Failed to get CloudWatch log events', { 
        error: error.message, 
        logGroupName: params.logGroupName 
      });
      throw new Error(`Failed to get CloudWatch log events: ${error.message}`);
    }
  }

  /**
   * Filter CloudWatch log events
   * @param {Object} options - Filter options
   * @param {string} options.logGroupName - Log group name
   * @param {string} options.filterPattern - Filter pattern
   * @param {number} options.startTime - Start time (Unix timestamp in milliseconds)
   * @param {boolean} [options.allowEmpty=false] - Allow empty results
   * @returns {Promise<Array>} Array of matching log events
   * @throws {Error} If required parameters are missing or no logs found (when allowEmpty is false)
   */
  static async filterLogEvents ({ logGroupName, filterPattern, startTime, allowEmpty = false }) {
    try {
      if (!logGroupName) {
        throw new Error('logGroupName is required');
      }
      if (!filterPattern) {
        throw new Error('filterPattern is required');
      }
      if (!startTime) {
        throw new Error('startTime is required');
      }
      
      const params = {
        logGroupName,
        filterPattern,
        startTime
      };
      
      const events = await CWLUtils.getEvents(params);

      if (!events.length && !allowEmpty) {
        throw new Error(`No logs found using params: ${JSON.stringify(params)}`);
      }
      
      return events;
    } catch (error) {
      logger.error('Failed to filter CloudWatch log events', { 
        error: error.message, 
        logGroupName, 
        filterPattern 
      });
      throw error; // Re-throw to preserve original error message
    }
  }
}

module.exports = CWLUtils;
