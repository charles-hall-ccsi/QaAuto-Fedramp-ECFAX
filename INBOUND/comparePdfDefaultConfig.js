const base = require('../shared/comparePdfDefaultConfig');

module.exports = {
  ...base,
  settings: { ...base.settings, matchPageCount: true }
};
