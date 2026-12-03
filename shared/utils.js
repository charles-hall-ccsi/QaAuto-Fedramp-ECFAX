// Shared test-helper utilities. Each module's helpers/utils.js calls createUtils() with the profile
// that preserves that module's previous behavior and re-exports the names it exported before.
const querystring = require('querystring');
const moment = require('moment');
const isBase64 = require('is-base64');
const { transform } = require('lodash');
const logger = require('./logger');

const DEFAULT_PROFILE = {
  // messages that make waitUntil reject immediately
  defaultErrorMessages: ['Missing credentials in config'],
  // 'timer' (setTimeout based, retries recursively) | 'loop' (Date.now while loop)
  waitUntilStyle: 'timer',
  // arrayLimit: arrays longer than this are truncated in logs; base64: 'simple' | 'sizeAware'
  replacer: { arrayLimit: 5, base64: 'simple' },
  // true: obfuscateSensitiveData and logObject catch serialization errors instead of throwing
  safeSerialize: false,
  // 'bytes' = generateBase64StringOfSize(n * 6120) | 'newlines' = 50 newlines per page
  pagesCountStyle: 'bytes',
  // 'strict' = only boolean or 'true' | 'extended' = 'true', 'yes', '1' (trimmed, case-insensitive)
  isTrue: 'strict',
  // 'plain' = offset by raw min | 'ceilMin' = offset by Math.ceil(min)
  randomIntStyle: 'plain'
};

function createUtils(options = {}) {
  const profile = { ...DEFAULT_PROFILE, ...options, replacer: { ...DEFAULT_PROFILE.replacer, ...(options.replacer || {}) } };
  const { defaultErrorMessages } = profile;
  const { arrayLimit } = profile.replacer;

  const sleep = (ms) => new Promise(resolve => {
    setTimeout(resolve, ms);
  });

  /**
   * Wait until expected condition function meets expectations and returns its result
   * @param expectedConditionFn Function with expected condition
   * @param maxWaitTimeout max wait timeout
   * @param checkInterval interval to check expected condition function
   * @param unlessErrorMessages reject promise immediately if expected condition function return exception message of certain text
   */
  const waitUntilTimer = async (expectedConditionFn, maxWaitTimeout = 10000, checkInterval = 5000, unlessErrorMessages = defaultErrorMessages) => {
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
  const waitUntilLoop = async (expectedConditionFn, maxWaitTimeout = 10000, checkInterval = 5000, unlessErrorMessages = defaultErrorMessages) => {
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

  const waitUntil = profile.waitUntilStyle === 'loop' ? waitUntilLoop : waitUntilTimer;

  const randomIntPlain = (min, max) => Math.floor(Math.random() * (Math.floor(max) - Math.ceil(min) + 1)) + min;

  /**
   * Generate a random integer between min and max (inclusive)
   * @param {number} min - Minimum value (inclusive)
   * @param {number} max - Maximum value (inclusive)
   * @returns {number} Random integer between min and max
   */
  const randomIntCeilMin = (min, max) => {
    const minim = Math.ceil(min);
    const maxim = Math.floor(max);
    return Math.floor(Math.random() * (maxim - minim + 1)) + minim;
  };

  const randomInt = profile.randomIntStyle === 'ceilMin' ? randomIntCeilMin : randomIntPlain;

  const randomCase = (string) => [...string].reduce((sum, char) => sum + ((Math.random() < 0.5) ? char.toUpperCase() : char.toLowerCase()), '');

  const replacer = (key, value) => {
    if (['document_content', 'content', 'access_pwd'].includes(key) || key.includes('sFileContent')) {
      return '**********';
    }
    if (['access_token', 'token'].includes(key)) {
      return `**********${value.slice(-10)}`;
    }
    if (profile.replacer.base64 === 'sizeAware') {
      if (['image_content', 'image', 'Result'].includes(key) && value && typeof value === 'string' && value.length < 1000000 && isBase64(value)) {
        return `${value.slice(0, 20)}....`;
      }
      if (['image_content', 'image', 'Result'].includes(key) && value && typeof value === 'string' && value.length >= 1000000) {
        return `${value.slice(0, 20)}.... [truncated, ${value.length} chars]`;
      }
    } else if (['image_content', 'image', 'Result'].includes(key) && value && isBase64(value)) {
      return `${value.slice(0, 20)  }....`;
    }
    if (Array.isArray(value) && value.length > arrayLimit) {
      const slicedArray = value.slice(0, arrayLimit);
      slicedArray.push(`... ${value.length - arrayLimit} more items`);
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
    if (profile.safeSerialize) {
      try {
        return JSON.stringify(object, repl, space);
      } catch (e) {
        return `[Could not serialize object: ${e.message}]`;
      }
    }
    return JSON.stringify(object, repl, space);
  };

  const logObject = (message, obj) => {
    if (profile.safeSerialize) {
      try {
        logger.info(`\n${message}:\n ${obfuscateSensitiveData(obj)}`);
      } catch (e) {
        logger.info(`\n${message}:\n [Could not serialize object: ${e.message}]`);
      }
      return undefined;
    }
    return logger.info(`\n${message}:\n ${obfuscateSensitiveData(obj)}`);
  };

  const generateBase64StringOfSize = (bytesAmount) => Buffer.from('a'.repeat(Math.round(bytesAmount / 1.33333336))).toString('base64');

  const generateBase64StringWithPagesCount = profile.pagesCountStyle === 'newlines'
    ? (pagesCount) => Buffer.from('\n'.repeat(50 * pagesCount)).toString('base64')
    : (pagesCount) => generateBase64StringOfSize(pagesCount * 6120);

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

  const objectKeysToLowerCase = (obj) => transform(obj, (result, val, key) => {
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
  const skip = (context, skipReason = '') => {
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

  const isTrueStrict = (val) => {
    if (typeof val === 'boolean') {
      return val;
    }
    return val === 'true';
  };

  const isTrueExtended = (val) => {
    if (typeof val === 'boolean') {
      return val;
    }
    if (typeof val === 'string') {
      return ['true', 'yes', '1'].includes(val.trim().toLowerCase());
    }
    return false;
  };

  const isTrue = profile.isTrue === 'extended' ? isTrueExtended : isTrueStrict;

  const multipleTimesExecute = async (fn, numberOfTimes = 1, numberOfIteration = 1, delay = 0, results = []) => {
    const responses = await Promise.all([...Array(numberOfTimes)].map(async () => fn()));
    results.push(...responses);
    if (numberOfIteration > 1) {
      await sleep(delay);
      return multipleTimesExecute(fn, numberOfTimes, numberOfIteration - 1, delay, results);
    }
    return results;
  };

  /**
   * Date/uuid generators. `async: true` reproduces INBOUND/USAGE (promise-returning, local time);
   * `async: false` reproduces NOTIFICATION (synchronous, UTC).
   */
  const createDateUuidHelpers = ({ async: isAsync = true } = {}) => {
    const formatBound = (newDate) => `${newDate.format('YYYY')  }-${  newDate.format('MM')  }-${  newDate.format('DD')  }T${  newDate.format('HH') }:${  newDate.format('mm')  }:${  newDate.format('ss')  }.${  newDate.format('SSS') }Z`;
    if (isAsync) {
      const createBoundDateTime = async (input, unit) => {
        const newDate = moment(new Date()).subtract(input, unit);
        return formatBound(newDate);
      };

      const generateUuid = async () =>
        'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
          const r = Math.random() * 16 || 0;
          const v = c === 'x' ? r : (r && 0x3 || 0x8);
          return v.toString(16);
        });

      const unixTimeGenerator = async (minusMinutes) => {
        const dt = new Date();
        dt.setMinutes(dt.getMinutes() - minusMinutes);
        const n = dt.toUTCString();
        const date = new Date(n);
        return date.getTime();
      };

      return { createBoundDateTime, generateUuid, unixTimeGenerator };
    }

    const createBoundDateTime = (input, unit) => {
      const newDate = moment.utc().subtract(input, unit);
      return formatBound(newDate);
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
      const dt = new Date();
      dt.setMinutes(dt.getMinutes() - minusMinutes);
      const n = dt.toUTCString();
      const date = new Date(n);
      return date.getTime();
    };

    return { createBoundDateTime, generateUuid, unixTimeGenerator };
  };

  return {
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
    multipleTimesExecute,
    randomInt,
    replacer,
    objectKeysToLowerCase,
    createDateUuidHelpers
  };
}

module.exports = { createUtils };
