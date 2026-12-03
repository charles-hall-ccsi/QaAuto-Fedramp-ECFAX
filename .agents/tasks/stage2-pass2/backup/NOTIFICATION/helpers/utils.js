const querystring = require('querystring');
/* eslint-disable no-await-in-loop, no-plusplus, no-bitwise */
// Sequential awaits in polling loops are intentional (each iteration waits for
// the previous check); the ++ counters and bitwise ops (UUID generation) are
// deliberate and safe.
const moment = require('moment');
const logger = require('./logger');
const { isBase64, lodash: { transform } } = require('./common_libs');

const defaultErrorMessages = [
  'Missing credentials in config'
];
/**
 * Wait until expected condition function meets expectations and returns its result
 * @param expectedConditionFn Function with expected condition
 * @param maxWaitTimeout max wait timeout
 * @param checkInterval interval to check expected condition function
 * @param unlessErrorMessages reject promise immediately if expected condition function return exception message of certain text
 */
const waitUntil = async (expectedConditionFn, maxWaitTimeout = 10000, checkInterval = 5000, unlessErrorMessages = defaultErrorMessages) => {
  let timedOut;
  const timerId = setTimeout(() => { timedOut = true; }, maxWaitTimeout);
  return new Promise((resolve, reject) => {
    (async function run () {
      try {
        const result = await expectedConditionFn();
        clearTimeout(timerId);
        resolve(result);
      } catch (e) {
        if (timedOut) {
          reject(e);
        } else if (unlessErrorMessages.length && e.message && unlessErrorMessages.some(m => e.message.includes(m))) {
          clearTimeout(timerId);
          reject(e);
        } else {
          setTimeout(() => run(), checkInterval);
        }
      }
    })();
  });
};

const sleep = (ms) => new Promise(resolve => {
  setTimeout(resolve, ms);
});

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

const randomInt = (min, max) =>  Math.floor(Math.random() * (Math.floor(max) - Math.ceil(min) + 1)) + min;

const randomCase = (string) => [...string].reduce((sum, char) => sum + ((Math.random() < 0.5) ? char.toUpperCase() : char.toLowerCase()), '');

const replacer = (key, value) => {
  if (['document_content', 'content', 'access_pwd'].includes(key) || key.includes('sFileContent')) {
    return '**********';
  }
  if (['access_token', 'token'].includes(key)) {
    return `**********${value.slice(-10)}`;
  }
  if (['image_content', 'image', 'Result'].includes(key) && value && isBase64(value)) {
    return `${value.slice(0, 20)  }....`;
  }
  if (Array.isArray(value) && value.length > 5) {
    const slicedArray = value.slice(0, 5);
    slicedArray.push(`... ${value.length - 5} more items`);
    return slicedArray;
  }
  if (key.toLowerCase() === 'authorization' && value !== '') {
    const [authTypeStr, token] = value.split(' ');
    return `${authTypeStr} **********${token.slice(-10)}`;
  }
  if (['payload', 'data'].includes(key) && value && value.length > 2000) {
    return `${value.slice(0, 2000)  }....`;
  }
  return value;
};

const obfuscateSensitiveData = (obj, repl = replacer, space = 4) => {
  const object = obj;
  try {
    object.text = JSON.parse(object.text);
  } catch (e) {
    // do nothing
  }
  return JSON.stringify(object, repl, space);
};

const logObject = (message, obj) => logger.info(`\n${message}:\n ${obfuscateSensitiveData(obj)}`);

const generateBase64StringOfSize = (bytesAmount) =>
  Buffer.from('a'.repeat(Math.round(bytesAmount / 1.33333336))).toString('base64');

const generateBase64StringWithPagesCount = (pagesCount) => generateBase64StringOfSize(pagesCount * 6120);

const parseUrlencodedToObject = (urlencodedStr) => {
  const obj = querystring.parse(urlencodedStr);
  for (const [key, value] of Object.entries(obj)) {
    try {
      obj[key] = JSON.parse(value);
    } catch (e) {
      // do nothing
    }
  }
  return obj;
};

const objectKeysToLowerCase = (obj) => transform (obj, (result, val, key) => {
    if (typeof val === 'object') {
      // eslint-disable-next-line no-param-reassign
      result[key] = objectKeysToLowerCase(val);
    } else {
      // eslint-disable-next-line no-param-reassign
      result[key.charAt(0).toLowerCase() + key.slice(1)] = val;
    }
  });

const getJsonFromString = (string) => {
  const startIndex = string.indexOf('{');
  const endIndex = string.lastIndexOf('}') + 1;
  return JSON.parse(string.substring(startIndex, endIndex));
};

/**
 * Skips test or hook and adds skip reason string to context
 * @param context test or hook context
 * @param skipReason skip reason that will be added to Testrail comment for test run
 */
const skip =  (context, skipReason = '') => {
  context.skipReason = skipReason;
  context.skip();
};

/**
 * Return the full title generated by recursively concatenating the parent's full title.
 * @param test test context
 * @param childTitle parameter for child title to add it to full title recursively
 */
const getFullTestTitle = (test, childTitle = '') => {
  let fullTitle = test.title;
  if (childTitle) {
    fullTitle += ` > ${childTitle}`;
  }
  if (test.parent && test.parent.title) {
    return getFullTestTitle(test.parent, fullTitle);
  }
  return fullTitle;
};

const isTrue = (val) => {
  if (typeof val === 'boolean') {
    return val;
  }
  return val === 'true';
};

const createBoundDateTime = (input, unit) => {
  const newDate = moment.utc().subtract(input, unit)
  return `${newDate.format('YYYY')  }-${  newDate.format('MM')  }-${  newDate.format('DD')  }T${  newDate.format('HH') }:${  newDate.format('mm')  }:${  newDate.format('ss')  }.${  newDate.format('SSS') }Z`
};

const generateUuid = () => 
   'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      // eslint-disable-next-line no-bitwise
      const r = Math.random() * 16 | 0;
      // eslint-disable-next-line no-bitwise
      const v = c === 'x' ? r : ((r & 0x3) | 0x8);
      return v.toString(16);
  });

const unixTimeGenerator = (minusMinutes) => {
  const dt = new Date()
  dt.setMinutes(dt.getMinutes() - minusMinutes)
  const n = dt.toUTCString()
  const date = new Date(n)
  return date.getTime()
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
