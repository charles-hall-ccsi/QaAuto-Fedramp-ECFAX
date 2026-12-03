require('./common_libs'); // loads dotenv before config is read
const { createTestRailHelper } = require('../../shared/testrail');
const { getFullTestTitle, obfuscateSensitiveData } = require('./utils');

// NOTE: INBOUND and IRIS still carry the ACS run name (copy-paste leftover from ACS).
module.exports = createTestRailHelper({
  utils: { getFullTestTitle, obfuscateSensitiveData },
  runName: 'FedRamp Account Configuration System (ACS)',
  dedup: 'errorAndSkipWins',
  includeVersion: false,
  scopeMergeTest: 'notReplace',
  commentContextStyle: 'requestResponse',
  commentSections: ['capturedDataObjects', 'response', 'err'],
  addResultLength: 1,
  buildResultLength: 2
});
