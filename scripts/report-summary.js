/**
 * Print a clean pass/fail/skip summary for a module's most recent run.
 *
 * Usage: node scripts/report-summary.js <MODULE>
 */
const summarize = require('./report-summary-lib');

const name = (process.argv[2] || '').toUpperCase();
if (!name) {
  console.error('Usage: node scripts/report-summary.js <ACS|EAPI|INBOUND|IRIS|NOTIFICATION|USAGE>');
  process.exit(2);
}

summarize(name);
