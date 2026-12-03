const { createUtils } = require('../../shared/utils');
const { config } = require('./common_libs');

const utils = createUtils({
  defaultErrorMessages: [
    'Missing credentials in config',
    'The security token included in the request is expired'
  ],
  waitUntilStyle: 'timer',
  replacer: { arrayLimit: 10, base64: 'simple' },
  pagesCountStyle: 'bytes',
  isTrue: 'strict'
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

/**
 * Whether AWS resources (CloudWatch Logs, S3, SQS) are reachable in the target
 * environment, per config `aws.available`. Defaults to true when unset.
 */
const hasAwsAccess = () => config.get('aws.available') !== false;

/**
 * Skip the current test/hook when AWS is not available in the target environment
 * (e.g. preprod has no AWS access). Returns true if the test was skipped so callers
 * can early-return.
 * @param context the Mocha `this` of the test or hook
 * @returns {boolean} true if skipped
 */
const skipIfNoAws = (context) => {
  if (!hasAwsAccess()) {
    skip(context, `AWS is not available in '${config.get('pure_env') || process.env.NODE_ENV}' — AWS-dependent tests (CloudWatch/S3/SQS) are skipped in this environment`);
    return true;
  }
  return false;
};

module.exports = {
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
  hasAwsAccess,
  skipIfNoAws,
  getFullTestTitle,
  isTrue,
  multipleTimesExecute
};
