/* eslint-disable no-await-in-loop, no-plusplus, no-bitwise */
// Sequential awaits in polling loops are intentional (each iteration waits for
// the previous check); the ++ counters and bitwise ops are deliberate and safe.
const { createUtils } = require('../../shared/utils');
const logger = require('./logger');

const utils = createUtils({
  defaultErrorMessages: ['Missing credentials in config'],
  waitUntilStyle: 'timer',
  replacer: { arrayLimit: 5, base64: 'simple' },
  pagesCountStyle: 'bytes',
  isTrue: 'strict',
  randomIntStyle: 'plain'
});

const {
  waitUntil,
  randomInt,
  randomCase,
  obfuscateSensitiveData,
  logObject,
  sleep,
  generateBase64StringOfSize,
  generateBase64StringWithPagesCount,
  parseUrlencodedToObject,
  objectKeysToLowerCase,
  getJsonFromString,
  skip,
  getFullTestTitle,
  isTrue
} = utils;
const { createBoundDateTime, generateUuid, unixTimeGenerator } = utils.createDateUuidHelpers({ async: false });

/**
 * Poll IRIS job status until complete or timeout
 * @param {Function} getJobFn - Function that returns job status (should call iris.getJob)
 * @param {number} maxTimeout - Maximum time to wait in milliseconds (default: 300000ms = 5 minutes)
 * @param {number} checkInterval - Interval between checks in milliseconds (default: 10000ms = 10 seconds)
 * @param {boolean} allowFailure - If true, return result even if job fails (default: false)
 * @returns {Promise<Object>} Job result when complete
 * @throws {Error} If job doesn't complete within timeout or encounters error (unless allowFailure is true)
 */
// eslint-disable-next-line consistent-return
const pollJobStatus = async (getJobFn, maxTimeout = 300000, checkInterval = 10000, allowFailure = false) => {
  const startTime = Date.now();
  let attempt = 0;
  
  // eslint-disable-next-line no-constant-condition
  while (true) {
    attempt += 1;
    const elapsed = Date.now() - startTime;
    
    try {
      // eslint-disable-next-line no-await-in-loop
      const result = await getJobFn();
      // Use the overall WORKFLOW state, not an individual activity_state.
      // An early activity (e.g. send-account) can report COMPLETE while the
      // workflow is still PROCESSING and metadata like send_fstor/send_error_status
      // is not yet populated.
      const workflowState = result?.body?.status?.workflow_state;
      
      logger.debug(`Job status check attempt ${attempt}: workflow_state=${workflowState} (elapsed: ${Math.round(elapsed/1000)}s)`);
      
      if (workflowState === 'COMPLETE') {
        logger.info(`Job workflow completed after ${Math.round(elapsed/1000)}s (${attempt} attempts)`);
        return result;
      }
      
      if (workflowState === 'FAILED' || workflowState === 'ERROR') {
        if (allowFailure) {
          logger.info(`Job completed with ${workflowState} status after ${Math.round(elapsed/1000)}s (${attempt} attempts)`);
          return result;
        }
        throw new Error(`Job failed with status: ${workflowState}`);
      }
      
      // Check if we've exceeded timeout
      if (elapsed + checkInterval > maxTimeout) {
        throw new Error(`Job polling timeout after ${Math.round(elapsed/1000)}s. Last status: ${workflowState}`);
      }
      
      // Wait before next check
      // eslint-disable-next-line no-await-in-loop
      await sleep(checkInterval);
      
    } catch (error) {
      // If we're within timeout and it's a retriable error, continue polling
      if (elapsed + checkInterval <= maxTimeout && !error.message.includes('Job failed') && !error.message.includes('timeout')) {
        logger.debug(`Retriable error during polling: ${error.message}. Retrying...`);
        // eslint-disable-next-line no-await-in-loop
        await sleep(checkInterval);
      } else {
        throw error;
      }
    }
  }
};

/**
 * Poll OpenSearch until at least `minHits` matching logs are found, instead of
 * a single query that may run before all logs are indexed. Defaults to 1 hit
 * (backward compatible). Use a higher minHits when a test expects a known
 * number of log entries (e.g. one per notification recipient) so the poll does
 * not return early with a partial set that has not finished indexing.
 * @param {Function} queryFn - Function that returns the OpenSearch dashboard response
 * @param {number} maxTimeout - Maximum time to poll in ms (default: 60000ms = 1 min)
 * @param {number} checkInterval - Interval between checks in ms (default: 5000ms = 5s)
 * @param {number} minHits - Minimum number of hits to wait for (default: 1)
 * @returns {Promise<Object>} The response once at least minHits are found
 * @throws {Error} If fewer than minHits logs are found within maxTimeout
 */
const pollOpenSearchLogs = async (queryFn, maxTimeout = 60000, checkInterval = 5000, minHits = 1) => {
  const startTime = Date.now();
  let attempt = 0;
  let lastHitCount = 0;

  while (true) {
    attempt++;
    const elapsed = Date.now() - startTime;

    try {
      const result = await queryFn();
      const hitCount = result?.body?.rawResponse?.hits?.total || 0;
      lastHitCount = hitCount;

      if (hitCount >= minHits) {
        logger.info(`OpenSearch logs found after ${Math.round(elapsed/1000)}s (${attempt} attempts, ${hitCount} hits, min ${minHits})`);
        return result;
      }

      logger.debug(`OpenSearch attempt ${attempt}: ${hitCount}/${minHits} hits so far (elapsed: ${Math.round(elapsed/1000)}s), retrying in ${checkInterval/1000}s...`);

      if (elapsed + checkInterval > maxTimeout) {
        throw new Error(`OpenSearch logs not found after ${Math.round(elapsed/1000)}s (${attempt} attempts, ${lastHitCount}/${minHits} hits)`);
      }

      await sleep(checkInterval);
    } catch (error) {
      if (error.message.includes('not found after')) {
        throw error;
      }
      if (elapsed + checkInterval <= maxTimeout) {
        logger.debug(`OpenSearch query error: ${error.message}. Retrying...`);
        await sleep(checkInterval);
      } else {
        throw error;
      }
    }
  }
};

module.exports = {
  waitUntil,
  pollJobStatus,
  pollOpenSearchLogs,
  randomInt,
  randomCase,
  obfuscateSensitiveData,
  logObject,
  sleep,
  generateBase64StringOfSize,
  generateBase64StringWithPagesCount,
  parseUrlencodedToObject,
  objectKeysToLowerCase,
  getJsonFromString,
  skip,
  getFullTestTitle,
  isTrue,
  createBoundDateTime,
  generateUuid,
  unixTimeGenerator
};
