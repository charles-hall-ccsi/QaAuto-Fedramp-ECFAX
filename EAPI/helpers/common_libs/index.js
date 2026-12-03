const chai = require('chai');
const Ajv = require('ajv');
const addFormats = require('ajv-formats');

// Configure AJV with format validators
const ajv = new Ajv({ allErrors: true, verbose: true });
addFormats(ajv);

chai.use(require('chai-uuid'));
chai.use(require('chai-string'));
chai.use(require('chai-subset'));
chai.use(require('chai-datetime'));
chai.use(require('chai-json-schema-ajv').create({ ajv, verbose: true }));

const {expect} = chai;
const {AssertionError} = chai;
process.env.ALLOW_CONFIG_MUTATIONS="y"
const config = require('config');
const importFresh = require('import-fresh');

const moment = require('moment-timezone');
const addContext = require('mochawesome/addContext');
const isBase64 = require('is-base64');
const faker = require('faker');
const lodash = require('lodash');
const fs = require('fs');
const util = require('util');
const jwtDecode = require('jwt-decode')

const readFileAsync = util.promisify(fs.readFile);
const writeFileAsync = util.promisify(fs.writeFile);
const format = require('string-template');
const querystring = require('querystring');

module.exports = {
  expect,
  AssertionError,
  moment,
  config,
  addContext,
  isBase64,
  faker,
  lodash,
  readFileAsync,
  writeFileAsync,
  format,
  jwtDecode,
  importFresh,
  querystring
};
