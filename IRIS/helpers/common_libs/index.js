process.env.NODE_TLS_REJECT_UNAUTHORIZED=0
process.env.AWS_SDK_LOAD_CONFIG=true
process.env.ALLOW_CONFIG_MUTATIONS=true

require('dotenv').config();
const fs = require('fs');
const util = require('util');
const querystring = require('querystring');
const chai = require('chai');
chai.use(require('chai-arrays'));
chai.use(require('chai-uuid'));
chai.use(require('chai-string'));
chai.use(require('chai-subset'));
chai.use(require('chai-datetime'));
chai.use(require('chai-json-schema-ajv').withOptions({ verbose: true }));
const importFresh = require('import-fresh')

const {assert} = chai;
const {expect} = chai;
const { AssertionError } = chai;
const config = require('config');

const moment = require('moment-timezone');
const addContext = require('mochawesome/addContext');
const isBase64 = require('is-base64');
const { faker } = require('@faker-js/faker');
const lodash = require('lodash');


const readFileAsync = util.promisify(fs.readFile);
const writeFileAsync = util.promisify(fs.writeFile);
const format = require('string-template');
const jwtDecode = require('jwt-decode');
const odiff = require("odiff-bin");
// eslint-disable-next-line import/no-extraneous-dependencies
const ComparePdf = require("compare-pdf");
const comparePdfConfig = require("../../comparePdfDefaultConfig");
const compareTiffDefaultConfig = require("../../compareTiffDefaultConfig");

module.exports = {
  expect,
  assert,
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
  ComparePdf,
  comparePdfConfig,
  odiff,
  compareTiffDefaultConfig,
  importFresh
};
