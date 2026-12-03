const { createUtils } = require('../../shared/utils');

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
  unixTimeGenerator
};
