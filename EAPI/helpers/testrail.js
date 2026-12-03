require('./common_libs'); // loads dotenv before config is read
const { TESTRAIL } = require('../config/constants');
const { createTestRailHelper } = require('../../shared/testrail');
const { getFullTestTitle, obfuscateSensitiveData } = require('./utils');

module.exports = createTestRailHelper({
  utils: { getFullTestTitle, obfuscateSensitiveData },
  configPaths: TESTRAIL,
  runName: 'FedRamp Enterprise API (eAPI)',
  dedup: 'errorWins',
  includeVersion: true,
  scopeMergeTest: 'equalsMerge',
  commentContextStyle: 'requestResponse',
  commentSections: ['capturedDataObjects', 'response', 'err'],
  envLabelGuard: true
});
