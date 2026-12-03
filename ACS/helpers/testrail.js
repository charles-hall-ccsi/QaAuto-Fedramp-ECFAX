require('./common_libs'); // loads dotenv before config is read
const { createTestRailHelper } = require('../../shared/testrail');
const { getFullTestTitle, obfuscateSensitiveData } = require('./utils');

module.exports = createTestRailHelper({
  utils: { getFullTestTitle, obfuscateSensitiveData },
  runName: 'FedRamp Account Configuration System (ACS)',
  dedup: 'none',
  includeVersion: true,
  ignoreRunVersion: true,
  scopeMergeTest: 'notReplace',
  commentContextStyle: 'structured',
  commentSections: ['context', 'logs', 'response', 'err'],
  addResultLength: 1
});
