require('./common_libs'); // loads dotenv before config is read
const { createTestRailHelper } = require('../../shared/testrail');
const { getFullTestTitle, obfuscateSensitiveData } = require('./utils');

module.exports = createTestRailHelper({
  utils: { getFullTestTitle, obfuscateSensitiveData },
  runName: 'ECFAX Notifications',
  dedup: 'errorWins',
  includeVersion: true,
  scopeMergeTest: 'equalsMerge',
  clearResultsAfterUpload: true,
  trackSummaryCounts: true,
  commentContextStyle: 'requestResponse',
  commentSections: ['context', 'err']
});
