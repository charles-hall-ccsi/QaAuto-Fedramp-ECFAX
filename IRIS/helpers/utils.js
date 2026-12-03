const { createUtils } = require('../../shared/utils');
const logger = require('./logger');
const { TimeoutError, retryWithBackoff } = require('./error-handler');

const utils = createUtils({
  defaultErrorMessages: ['Missing credentials in config'],
  waitUntilStyle: 'timer',
  replacer: { arrayLimit: 5, base64: 'simple' },
  pagesCountStyle: 'bytes',
  isTrue: 'extended'
});

const {
  waitUntil,
  randomCase,
  obfuscateSensitiveData,
  logObject,
  sleep,
  generateBase64StringOfSize,
  generateBase64StringWithPagesCount,
  parseUrlencodedToObject,
  getJsonFromString,
  skip,
  getFullTestTitle,
  isTrue,
  multipleTimesExecute
} = utils;

const logHeader = (message, delimiterSymbol, amountOfSymbols) => logger.info(`\n${delimiterSymbol.repeat(amountOfSymbols || message.length)}\n${message}\n${delimiterSymbol.repeat(amountOfSymbols || message.length)}`);

/**
 * Intelligent polling function that waits for a job to complete
 * @param getJobFn Function that fetches job status (should return response with body.status.workflow_state)
 * @param jobId Job ID to poll
 * @param maxWaitTime Maximum time to wait in milliseconds (default: 400000ms = 6.6 minutes)
 * @param pollInterval How often to check status in milliseconds (default: 5000ms = 5 seconds)
 * @returns Job response when complete
 */
const waitForJobCompletion = async (getJobFn, jobId, maxWaitTime = 400000, pollInterval = 5000) => {
  const startTime = Date.now();
  const terminalStates = ['COMPLETE', 'FAILED', 'ERROR', 'INCOMPLETE'];
  
  logger.info(`Waiting for job ${jobId} to complete (max wait: ${maxWaitTime / 1000}s, poll interval: ${pollInterval / 1000}s)`);
  
  let lastState = null;
  
  // eslint-disable-next-line no-await-in-loop
  while (Date.now() - startTime < maxWaitTime) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const response = await getJobFn(jobId);
      
      const workflowState = response?.body?.status?.workflow_state || response?.body?.metadata?.workflow_state;
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      
      if (workflowState !== lastState) {
        logger.info(`Job ${jobId} state changed: ${lastState || 'N/A'} → ${workflowState} (${elapsed}s elapsed)`);
        lastState = workflowState;
      }
      
      // Terminal state - job is done
      if (workflowState && terminalStates.includes(workflowState)) {
        logger.info(`Job ${jobId} reached terminal state: ${workflowState} (took ${elapsed}s)`);
        return response;
      }
      
      logger.info(`Job ${jobId} status: ${workflowState || 'UNKNOWN'} (${elapsed}s elapsed) - continuing to poll...`);
    } catch (error) {
      logger.warn(`Error polling job ${jobId}: ${error.message} - will retry`);
    }
    
    // eslint-disable-next-line no-await-in-loop
    await sleep(pollInterval);
  }
  
  throw new TimeoutError(
    `Job ${jobId} did not complete within ${maxWaitTime / 1000} seconds`,
    maxWaitTime,
    { jobId }
  );
};

/**
 * Polls a job until a custom predicate is satisfied, then returns the response.
 * Unlike waitForJobCompletion (which only returns on a terminal workflow_state),
 * this returns as soon as `predicate(response)` is truthy. Use it for scenarios
 * where the job intentionally does NOT reach a terminal state within the test
 * window - e.g. an invalid-DID send that fails and parks in SCHEDULED while the
 * watchdog schedules a retry.
 *
 * It still short-circuits on terminal states so a job that unexpectedly ends is
 * returned immediately (letting the test's assertions decide pass/fail) rather
 * than waiting out the full timeout.
 *
 * @param getJobFn Function that fetches job status
 * @param jobId Job ID to poll
 * @param predicate Function (response) => boolean; polling stops when it returns true
 * @param maxWaitTime Maximum time to wait in milliseconds (default: 400000ms)
 * @param pollInterval How often to check in milliseconds (default: 5000ms)
 * @returns Job response once the predicate (or a terminal state) is met
 */
const waitForJobCondition = async (getJobFn, jobId, predicate, maxWaitTime = 400000, pollInterval = 5000) => {
  const startTime = Date.now();
  const terminalStates = ['COMPLETE', 'FAILED', 'ERROR', 'INCOMPLETE'];

  logger.info(`Waiting for job ${jobId} to satisfy condition (max wait: ${maxWaitTime / 1000}s, poll interval: ${pollInterval / 1000}s)`);

  let lastState = null;

  // eslint-disable-next-line no-await-in-loop
  while (Date.now() - startTime < maxWaitTime) {
    let response;
    try {
      // eslint-disable-next-line no-await-in-loop
      response = await getJobFn(jobId);
    } catch (error) {
      logger.warn(`Error polling job ${jobId}: ${error.message} - will retry`);
      // eslint-disable-next-line no-await-in-loop
      await sleep(pollInterval);
      continue;
    }

    const workflowState = response?.body?.status?.workflow_state || response?.body?.metadata?.workflow_state;
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    if (workflowState !== lastState) {
      logger.info(`Job ${jobId} state changed: ${lastState || 'N/A'} → ${workflowState} (${elapsed}s elapsed)`);
      lastState = workflowState;
    }

    // Condition met - return immediately
    let conditionMet = false;
    try {
      conditionMet = Boolean(predicate(response));
    } catch (e) {
      // predicate referenced a field not present yet; keep polling
      conditionMet = false;
    }
    if (conditionMet) {
      logger.info(`Job ${jobId} satisfied condition (took ${elapsed}s)`);
      return response;
    }

    // Terminal state reached without the condition - return so assertions can run
    if (workflowState && terminalStates.includes(workflowState)) {
      logger.info(`Job ${jobId} reached terminal state ${workflowState} before condition met (took ${elapsed}s)`);
      return response;
    }

    logger.info(`Job ${jobId} status: ${workflowState || 'UNKNOWN'} (${elapsed}s elapsed) - condition not met, continuing to poll...`);
    // eslint-disable-next-line no-await-in-loop
    await sleep(pollInterval);
  }

  throw new TimeoutError(
    `Job ${jobId} did not satisfy condition within ${maxWaitTime / 1000} seconds`,
    maxWaitTime,
    { jobId }
  );
};

/**
 * @deprecated Use waitForJobCompletion instead for intelligent polling
 * Simple wait function - waits for a fixed amount of time
 */
const waitForAPIResponse = async (waitTime) => {
  logger.warn(`Using deprecated waitForAPIResponse with fixed wait of ${waitTime / 1000}s. Consider using waitForJobCompletion instead.`);
  return new Promise(wait => {
    setTimeout(wait, waitTime);
  });
};

const consoleWait = (message = 'Please wait for IRIS API response') => {
  console.log(`-------------- ${message} -------------------`);
};

module.exports = {
  waitUntil,
  randomCase,
  obfuscateSensitiveData,
  logObject,
  logHeader,
  sleep,
  generateBase64StringOfSize,
  generateBase64StringWithPagesCount,
  parseUrlencodedToObject,
  getJsonFromString,
  skip,
  getFullTestTitle,
  isTrue,
  multipleTimesExecute,
  waitForAPIResponse,
  waitForJobCompletion,
  waitForJobCondition,
  consoleWait,
  retryWithBackoff
};
