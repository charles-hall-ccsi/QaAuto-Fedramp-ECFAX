/**
 * Runs `node --check` on every JS file in the module folders and shared/.
 * A pure syntax pass - no requires are resolved, no code runs.
 */
const { execSync } = require('child_process');
const { glob } = require('glob');

(async () => {
  const files = await glob('{ACS,EAPI,INBOUND,IRIS,NOTIFICATION,USAGE,shared,scripts}/**/*.js', {
    ignore: ['**/node_modules/**', '**/reports/**', '**/ivalice_out/**']
  });

  let failed = 0;
  for (const file of files) {
    try {
      execSync(`node --check "${file}"`, { stdio: 'pipe' });
    } catch (e) {
      failed += 1;
      console.error(`SYNTAX ERROR: ${file}`);
      console.error(e.stderr ? e.stderr.toString() : e.message);
    }
  }

  console.log(`\nsyntax-check: ${files.length - failed}/${files.length} files OK`);
  if (failed > 0) {
    process.exit(1);
  }
})();
