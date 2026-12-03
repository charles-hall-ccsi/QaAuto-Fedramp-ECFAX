const { createUtils } = require('../../shared/utils');

const utils = createUtils({
  defaultErrorMessages: [
    'Missing credentials in config',
    'The security token included in the request is expired'
  ],
  waitUntilStyle: 'loop',
  replacer: { arrayLimit: 10, base64: 'sizeAware' },
  safeSerialize: true,
  pagesCountStyle: 'newlines',
  isTrue: 'strict',
  randomIntStyle: 'ceilMin'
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
  getJsonFromString,
  skip,
  getFullTestTitle,
  isTrue,
  parseUrlencodedToObject
} = utils;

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
