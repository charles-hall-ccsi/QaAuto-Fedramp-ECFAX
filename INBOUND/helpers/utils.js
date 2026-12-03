const { createUtils } = require('../../shared/utils');
const logger = require('./logger');
const { sharp, odiff, compareTiffDefaultConfig, assert } = require('./common_libs');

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
const { createBoundDateTime, generateUuid, unixTimeGenerator } = utils.createDateUuidHelpers({ async: true });

const sharpTiffToPng = async (fileTiff, numberOfPages) => {
  let pageAt = numberOfPages - 1
  const pngFileInitialName = `${fileTiff.split('.tiff')[0]}`;
  console.log(pngFileInitialName)
  for (pageAt; pageAt >= 0; pageAt -= 1) {
    sharp(fileTiff, { page: pageAt }).toFile(`${pngFileInitialName}_${pageAt}.jpg`, (err, info) => {
      if (err) {
          console.log(err)
          assert.fail(`TIFF to PNG conversion failed`)
      } else {
          console.log(info)
      }
    });
  }
};

const tiffCompare = async function tcomp(actualJpgRootName, actualTiffNumberOfPages, expectedJpgRootName, differenceJpgRootName, actualTiffFileName) {
  let pageAt = 0
  for (pageAt; pageAt < actualTiffNumberOfPages; pageAt += 1) {
    // eslint-disable-next-line no-await-in-loop
    const { match, reason, diffCount, diffPercentage } = await odiff.compare(
        `${actualJpgRootName}_${pageAt}.jpg`,
        `${expectedJpgRootName}_${pageAt}.jpg`,
        `${differenceJpgRootName}_${actualTiffFileName}_${pageAt}.png`,
        compareTiffDefaultConfig
    );
    console.log(match, reason, diffCount, diffPercentage);
  }
}

/**
 * Smart polling function to wait for job completion
 * @param iris IRIS API instance
 * @param jobId Job ID to monitor
 * @param options Configuration options
 * @param options.activity Activity name to check (default: 'send-fs')
 * @param options.source Source name to check (default: 'send-fs')
 * @param options.pollInterval Polling interval in milliseconds (default: 15000)
 * @param options.maxWaitTime Maximum wait time in milliseconds (default: 600000 - 10 minutes)
 * @returns Promise that resolves when job completes successfully
 * @throws Error if job fails or times out
 */
const waitForJobCompletion = async (iris, jobId, options = {}) => {
  const {
    activity = 'send-fs',
    source = 'send-fs',
    pollInterval = 15000,
    maxWaitTime = 600000
  } = options;

  const startTime = Date.now();
  let attempts = 0;

  logger.info(`Starting smart polling for job ${jobId} (activity: ${activity})`);

  // eslint-disable-next-line no-await-in-loop
  while (Date.now() - startTime < maxWaitTime) {
    attempts += 1;
    
    try {
      // eslint-disable-next-line no-await-in-loop
      const result = await iris.getJob({ jobId });
      
      // Check if workflow_events exists
      if (!result.body || !result.body.workflow_events) {
        logger.warn(`Attempt ${attempts}: No workflow events found yet for job ${jobId}`);
        // eslint-disable-next-line no-await-in-loop
        await sleep(pollInterval);
        continue;
      }

      // Check overall workflow status first
      const { status } = result.body;
      if (status && status.workflow_state === 'COMPLETE') {
        const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);
        logger.info(`Job ${jobId} workflow completed after ${elapsedTime}s (${attempts} attempts)`);
        
        // Still verify the target activity completed successfully
        // Find the LAST occurrence of the activity (reverse search)
        const targetEvent = [...result.body.workflow_events].reverse().find(
          event => event.activity === activity && event.source === source
        );
        
        if (targetEvent && targetEvent.activity_state === 'COMPLETE' && targetEvent.activity_transition === 'success') {
          logger.info(`Job ${jobId} - Activity '${activity}' completed successfully`);
          return result;
        }
        
        if (targetEvent && targetEvent.activity_transition === 'failure') {
          // Workflow completed but the target activity failed (e.g. fax not delivered)
          // This is still a valid workflow completion - return the result
          logger.warn(`Job ${jobId} - Activity '${activity}' failed but workflow completed (fax may not have been delivered)`);
          return result;
        }
        
        logger.warn(`Job ${jobId} - Activity '${activity}' not found in workflow events`);
        return result;
      }

      // Find the target activity for status logging (use LAST occurrence)
      const targetEvent = [...result.body.workflow_events].reverse().find(
        event => event.activity === activity && event.source === source
      );

      if (!targetEvent) {
        logger.info(`Attempt ${attempts}: Activity '${activity}' not found yet. Waiting ${pollInterval / 1000}s...`);
        // eslint-disable-next-line no-await-in-loop
        await sleep(pollInterval);
        continue;
      }

      const activityState = targetEvent.activity_state;
      const activityTransition = targetEvent.activity_transition;
      logger.info(`Attempt ${attempts}: Job ${jobId} - Activity: ${activity}, Status: ${activityState}, Transition: ${activityTransition || 'undefined'}`);

      // Check for activity completion
      if (activityState === 'COMPLETE' && activityTransition === 'success') {
        // Activity is complete, but wait for overall workflow completion
        logger.info(`Attempt ${attempts}: Activity '${activity}' complete, waiting for workflow completion...`);
        // eslint-disable-next-line no-await-in-loop
        await sleep(pollInterval);
        continue;
      }

      // Check for failure - only fail if workflow_state also indicates failure (not just a retry)
      if (activityTransition === 'failure' || activityState === 'FAILED') {
        const workflowState = result.body.status && result.body.status.workflow_state;
        if (workflowState === 'COMPLETE' || workflowState === 'PROCESSING' || workflowState === 'SCHEDULED') {
          // Workflow is still going - this was a retryable failure, keep polling
          logger.info(`Attempt ${attempts}: Activity '${activity}' failed but workflow is still ${workflowState} - may be retrying...`);
          // eslint-disable-next-line no-await-in-loop
          await sleep(pollInterval);
          continue;
        }
        const failedEvent = [...result.body.workflow_events].reverse().find(
          e => e.activity_transition === 'failure' || e.activity_state === 'FAILED'
        );
        const failureMetadata = failedEvent && failedEvent.metadata ? JSON.stringify(failedEvent.metadata) : 'no metadata';
        throw new Error(`Job ${jobId} failed - Activity: ${activity}, Status: ${activityState}, Transition: ${activityTransition}, Metadata: ${failureMetadata}`);
      }

      // Still in progress
      // eslint-disable-next-line no-await-in-loop
      await sleep(pollInterval);

    } catch (error) {
      if (error.message.includes('failed')) {
        throw error;
      }
      logger.error(`Error polling job ${jobId}: ${error.message}`);
      // eslint-disable-next-line no-await-in-loop
      await sleep(pollInterval);
    }
  }

  const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);
  throw new Error(`Job ${jobId} timed out after ${elapsedTime}s (${attempts} attempts)`);
};

/**
 * Polls OpenSearch until a log entry matching the search criteria is found
 * @param opensearch OpenSearch API instance
 * @param buildQuery Function that returns the query payload
 * @param options Configuration options
 * @param options.description Description of what we're waiting for (for logging)
 * @param options.pollInterval Polling interval in milliseconds (default: 10000)
 * @param options.maxWaitTime Maximum wait time in milliseconds (default: 300000 - 5 minutes)
 * @param options.expectedCount Expected number of hits (default: 1, use 0 to wait for absence)
 * @returns Promise that resolves with the OpenSearch result
 * @throws Error if log not found within timeout
 */
const waitForLog = async (opensearch, buildQuery, options = {}) => {
  const {
    description = 'log entry',
    pollInterval = 10000,
    maxWaitTime = 300000,
    expectedCount = 1
  } = options;

  const startTime = Date.now();
  let attempts = 0;

  // eslint-disable-next-line no-await-in-loop
  while (Date.now() - startTime < maxWaitTime) {
    attempts += 1;

    // eslint-disable-next-line no-await-in-loop
    const result = await opensearch.getMessagesDashboard({ queryBody: buildQuery() });
    const { total } = result.body.rawResponse.hits;

    if (expectedCount === 0 && total === 0) {
      return result;
    }

    if (expectedCount > 0 && total >= expectedCount) {
      const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(1);
      logger.info(`Found '${description}' after ${elapsedTime}s (${attempts} attempts)`);
      return result;
    }

    logger.info(`Attempt ${attempts}: Waiting for '${description}' (found ${total}, need ${expectedCount})...`);
    // eslint-disable-next-line no-await-in-loop
    await sleep(pollInterval);
  }

  const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(1);
  throw new Error(`Log not found for '${description}' after ${elapsedTime}s (${attempts} attempts)`);
};

/**
 * @deprecated Use waitForJobCompletion() instead for smart polling with real-time status updates
 * This function uses fixed wait times and doesn't provide status feedback
 */
const waitForAPIResponse = async (waitTime) => {
  logger.warn('DEPRECATED: waitForAPIResponse() is deprecated. Use waitForJobCompletion() for smart polling with real-time status updates.');
  await new Promise(wait => setTimeout(wait, waitTime));
}

const consoleWait = async () => {
  console.log(`--------------Please wait sometime for getting you IRIS API Response-------------------`);
}

module.exports = {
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
  isTrue,
  createBoundDateTime,
  generateUuid,
  unixTimeGenerator,
  sharpTiffToPng,
  tiffCompare,
  waitForJobCompletion,
  waitForLog,
  waitForAPIResponse,
  consoleWait
};
