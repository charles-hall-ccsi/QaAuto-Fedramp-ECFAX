/**
 * Reusable summary printer: reads a module's latest mochawesome JSON and
 * testrail.json and prints a clean pass/fail/skip table plus the HTML path.
 * Used by scripts/report-summary.js (CLI) and scripts/run-module.js (auto).
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');

function summarize(name) {
  const reportsDir = path.join(root, name, 'reports');
  const mochawesomeJson = path.join(reportsDir, 'mochawesome', 'mochawesome.json');
  const mochawesomeHtml = path.join(reportsDir, 'mochawesome', 'mochawesome.html');
  const testrailJson = path.join(reportsDir, 'testrail.json');

  console.log(`\n===== ${name} test summary =====`);

  let printed = false;

  if (fs.existsSync(mochawesomeJson)) {
    try {
      const data = JSON.parse(fs.readFileSync(mochawesomeJson, 'utf8'));
      const s = data.stats || {};
      console.table({
        [name]: {
          suites: s.suites,
          tests: s.tests,
          passes: s.passes,
          failures: s.failures,
          pending: s.pending,
          'pass %': s.tests ? `${Math.round((s.passes / s.tests) * 100)}%` : 'n/a',
          duration: s.duration != null ? `${(s.duration / 1000).toFixed(1)}s` : 'n/a',
          end: s.end
        }
      });
      printed = true;
    } catch (e) {
      console.error(`Could not parse mochawesome JSON: ${e.message}`);
    }
  } else {
    console.log(`No mochawesome report found at ${path.relative(root, mochawesomeJson)}`);
  }

  if (fs.existsSync(testrailJson)) {
    try {
      const results = JSON.parse(fs.readFileSync(testrailJson, 'utf8'));
      const counts = { passed: 0, failed: 0, blocked: 0, other: 0 };
      for (const r of results) {
        if (r.status_id === 1) counts.passed += 1;
        else if (r.status_id === 5) counts.failed += 1;
        else if (r.status_id === 2) counts.blocked += 1;
        else counts.other += 1;
      }
      console.log(`TestRail cases recorded: ${results.length}`);
      console.table({ 'TestRail results': counts });
      printed = true;
    } catch (e) {
      console.error(`Could not parse testrail.json: ${e.message}`);
    }
  }

  if (fs.existsSync(mochawesomeHtml)) {
    console.log(`HTML report: ${mochawesomeHtml}`);
  }

  if (!printed) {
    console.log('No results found for this run.');
  }
}

module.exports = summarize;
