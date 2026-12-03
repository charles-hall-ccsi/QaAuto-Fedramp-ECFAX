const querystring = require('querystring');
const logger = require('./logger');
const { isBase64 } = require('./common_libs');

const defaultErrorMessages = [
  'Missing credentials in config',
  'The security token included in the request is expired'
];

/**
 * Sleep for a specified duration
 * @param {number} ms - Duration to sleep in milliseconds
 * @returns {Promise<void>} Promise that resolves after the specified duration
 */
const sleep = (ms) => new Promise(resolve => {
  setTimeout(resolve, ms);
});

/**
 * Wait until expected condition function meets expectations and returns its result
 * Uses polling to check the condition periodically until it succeeds or times out
 * @param {Function} expectedConditionFn - Async function with expected condition to check
 * @param {number} maxWaitTimeout - Maximum wait timeout in milliseconds (default: 10000)
 * @param {number} checkInterval - Interval to check expected condition in milliseconds (default: 5000)
 * @param {Array<string>} unlessErrorMessages - Reject immediately if error message contains these strings
 * @returns {Promise<*>} Result from expectedConditionFn when condition is met
 * @throws {Error} When timeout is reached or unlessErrorMessages condition is met
 */
const waitUntil = async (expectedConditionFn, maxWaitTimeout = 10000, checkInterval = 5000, unlessErrorMessages = defaultErrorMessages) => {
  const startTime = Date.now();
  const endTime = startTime + maxWaitTimeout;

  // eslint-disable-next-line no-await-in-loop
  while (Date.now() < endTime) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const result = await expectedConditionFn();
      return result;
    } catch (error) {
      // Check if error message matches any of the "unless" conditions
      if (unlessErrorMessages.length && error.message && unlessErrorMessages.some(msg => error.message.includes(msg))) {
        throw error;
      }

      // Check if we've exceeded the timeout
      const timeRemaining = endTime - Date.now();
      if (timeRemaining <= 0) {
        throw error;
      }

      // Wait before next attempt (but don't wait longer than remaining time)
      const waitTime = Math.min(checkInterval, timeRemaining);
      // eslint-disable-next-line no-await-in-loop
      await sleep(waitTime);
    }
  }

  // This should not be reached, but throw error if it is
  throw new Error(`waitUntil timed out after ${maxWaitTimeout}ms`);
};

/**
 * Generate a random integer between min and max (inclusive)
 * @param {number} min - Minimum value (inclusive)
 * @param {number} max - Maximum value (inclusive)
 * @returns {number} Random integer between min and max
 */
const randomInt = (min, max) => {
  const minim = Math.ceil(min);
  const maxim = Math.floor(max);
  return Math.floor(Math.random() * (maxim - minim + 1)) + minim;
};

/**
 * Randomly convert each character in a string to uppercase or lowercase
 * @param {string} string - Input string to randomize case
 * @returns {string} String with randomized character casing
 */
const randomCase = (string) => [...string].reduce((sum, char) => sum + ((Math.random() < 0.5) ? char.toUpperCase() : char.toLowerCase()), '');

/**
 * Replacer function for JSON.stringify to obfuscate sensitive data
 * Used to hide tokens, passwords, and large content in logs
 * @param {string} key - Object key being stringified
 * @param {*} value - Value being stringified
 * @returns {*} Obfuscated or original value
 */
const replacer = (key, value) => {
  if (['document_content', 'content', 'access_pwd'].includes(key) || key.includes('sFileContent')) {
    return '**********';
  }
  if (['access_token', 'token'].includes(key)) {
    return `**********${value.slice(-10)}`;
  }
  if (['image_content', 'image', 'Result'].includes(key) && value && typeof value === 'string' && value.length < 1000000 && isBase64(value)) {
    return `${value.slice(0, 20)}....`;
  }
  if (['image_content', 'image', 'Result'].includes(key) && value && typeof value === 'string' && value.length >= 1000000) {
    return `${value.slice(0, 20)}.... [truncated, ${value.length} chars]`;
  }
  if (Array.isArray(value) && value.length > 10) {
    const slicedArray = value.slice(0, 10);
    slicedArray.push(`... ${value.length - 10} more items`);
    return slicedArray;
  }
  if (key.toLowerCase() === 'authorization' && value !== '') {
    const [authTypeStr, token] = value.split(' ');
    return `${authTypeStr} **********${token.slice(-10)}`;
  }
  if (['payload', 'data'].includes(key) && value && value.length > 2000) {
    return `${value.slice(0, 2000)}....`;
  }
  return value;
};

/**
 * Generate a base64 string of approximately the specified size
 * @param {number} bytesAmount - Target size in bytes
 * @returns {string} Base64 encoded string
 */
const generateBase64StringOfSize = (bytesAmount) =>
  Buffer.from('a'.repeat(Math.round(bytesAmount / 1.33333336))).toString('base64');

/**
 * Generate a base64 string with specified number of pages (50 newlines per page)
 * @param {number} pagesCount - Number of pages to generate
 * @returns {string} Base64 encoded string with newlines
 */
const generateBase64StringWithPagesCount = (pagesCount) =>
  Buffer.from('\n'.repeat(50 * pagesCount)).toString('base64');

/**
 * Extract and parse JSON from a string that may contain other text
 * @param {string} string - String containing JSON
 * @returns {Object} Parsed JSON object
 */
const getJsonFromString = (string) => {
  const startIndex = string.indexOf('{');
  const endIndex = string.lastIndexOf('}') + 1;
  return JSON.parse(string.substring(startIndex, endIndex));
};

/**
 * Skips test or hook and adds skip reason string to context
 * @param {Object} context - Test or hook context from Mocha
 * @param {string} skipReason - Skip reason that will be added to Testrail comment for test run
 */
const skip = (context, skipReason = '') => {
  context.skipReason = skipReason;
  context.skip();
};

/**
 * Skips a @100MB-tagged test unless the run was explicitly invoked with the @100MB grep filter.
 * This keeps the large-payload tests out of normal regression runs (they only run via `npm run 100MB`).
 * @param {Object} context - Test context from Mocha
 */
const skipUnless100MB = (context) => {
  const runningHundredMB = process.argv.some(arg => arg.includes('@100MB'));
  if (!runningHundredMB) {
    skip(context, 'Skipped - large payload test, run only via the @100MB suite');
  }
};

/**
 * Return the full title generated by recursively concatenating the parent's full title
 * @param {Object} test - Test context from Mocha
 * @param {string} childTitle - Parameter for child title to add it to full title recursively
 * @returns {string} Full hierarchical test title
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

/**
 * Check if a value is true (handles both boolean and string 'true')
 * @param {boolean|string} val - Value to check
 * @returns {boolean} True if value is boolean true or string 'true'
 */
const isTrue = (val) => {
  if (typeof val === 'boolean') {
    return val;
  }
  return val === 'true';
};

/**
 * Parse URL-encoded string to object and attempt to parse JSON values
 * @param {string} urlencodedStr - URL-encoded string
 * @returns {Object} Parsed object with JSON values parsed where possible
 */
const parseUrlencodedToObject = (urlencodedStr) => {
  const obj = querystring.parse(urlencodedStr);
  for (const [key, value] of Object.entries(obj)) {
    try {
      obj[key] = JSON.parse(value);
    } catch (e) {
      // Value is not JSON, keep as string
    }
  }
  return obj;
};

/**
 * Obfuscate sensitive data in an object for logging
 * @param {Object} obj - Object to obfuscate
 * @param {Function} repl - Replacer function (default: replacer)
 * @param {number} space - Number of spaces for JSON formatting (default: 4)
 * @returns {string} JSON string with sensitive data obfuscated
 */
const obfuscateSensitiveData = (obj, repl = replacer, space = 4) => {
  const object = obj;
  try {
    object.text = JSON.parse(object.text);
  } catch (e) {
    // Text is not JSON, keep as is
  }
  try {
    return JSON.stringify(object, repl, space);
  } catch (e) {
    return `[Could not serialize object: ${e.message}]`;
  }
};

/**
 * Log an object with obfuscated sensitive data
 * @param {string} message - Log message prefix
 * @param {Object} obj - Object to log
 */
const logObject = (message, obj) => {
  try {
    logger.info(`\n${message}:\n ${obfuscateSensitiveData(obj)}`);
  } catch (e) {
    logger.info(`\n${message}:\n [Could not serialize object: ${e.message}]`);
  }
};

module.exports = {
  waitUntil,
  randomInt,
  randomCase,
  obfuscateSensitiveData,
  logObject,
  sleep,
  generateBase64StringOfSize,
  generateBase64StringWithPagesCount,
  getJsonFromString,
  skip,
  skipUnless100MB,
  getFullTestTitle,
  isTrue,
  parseUrlencodedToObject
};
