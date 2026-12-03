process.env.ALLOW_CONFIG_MUTATIONS = "y";
require('dotenv').config();
const chai = require('chai');
const {assert, expect, AssertionError} = require('chai');

chai.use(require('chai-arrays'));
chai.use(require('chai-uuid'));
chai.use(require('chai-string'));
chai.use(require('chai-subset'));
chai.use(require('chai-datetime'));
chai.use(require('chai-json-schema-ajv').withOptions({ verbose: true }));

const config = require('config');
const importFresh = require('import-fresh');
const moment = require('moment-timezone');
const addContext = require('mochawesome/addContext');
const isBase64 = require('is-base64');
const faker = require('faker');
const lodash = require('lodash');
const fs = require('fs');
const util = require('util');

const readFileAsync = util.promisify(fs.readFile);
const writeFileAsync = util.promisify(fs.writeFile);
const format = require('string-template');
const querystring = require('querystring');
const jwtDecode = require('jwt-decode');

const jwt = require('jsonwebtoken')

const uuid = require('uuid');

module.exports = {
  assert,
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
  importFresh,
  uuid,
  jwt
};
