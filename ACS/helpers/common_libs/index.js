process.env.ALLOW_CONFIG_MUTATIONS = "true"
require('dotenv').config();
const chai = require('chai');
const Ajv = require('ajv');
const addFormats = require('ajv-formats');

// Create AJV instance with formats
const ajv = new Ajv({ allErrors: true, verbose: true });
addFormats(ajv);

chai.use(require('chai-arrays'));
chai.use(require('chai-uuid'));
chai.use(require("chai-sorted"));
chai.use(require('chai-string'));
chai.use(require('chai-subset'));
chai.use(require('chai-datetime'));
chai.use(require('chai-json-schema-ajv').withOptions({ 
  verbose: true,
  ajv
}));

chai.config.truncateThreshold = 4000;
const config = require('config');
const importFresh = require('import-fresh');
const moment = require('moment-timezone');
const addContext = require('mochawesome/addContext');
const isBase64 = require('is-base64');
const { faker } = require('@faker-js/faker');
const lodash = require('lodash');
const fs = require('fs');
const util = require('util');
const format = require('string-template');
const querystring = require('querystring');
const jwtDecode = require('jwt-decode');

const { expect } = chai;
const { AssertionError } = chai;
const readFileAsync = util.promisify(fs.readFile);
const writeFileAsync = util.promisify(fs.writeFile);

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
  querystring,
  jwtDecode,
  importFresh
};
