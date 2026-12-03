/**
 * Wrapper script to run mocha tests, then generate the HTML report.
 * Mochawesome is the primary reporter (writes JSON).
 * After mocha completes, we generate HTML from the JSON using marge.
 * 
 * Usage: node run-tests.js [--grep pattern]
 */
const { execSync, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const args = process.argv.slice(2);
const reportsDir = path.join(__dirname, 'reports', 'mochawesome');
const jsonPath = path.join(reportsDir, 'mochawesome.json');

// Record pre-run timestamp to detect if JSON was updated
const preRunMtime = fs.existsSync(jsonPath) ? fs.statSync(jsonPath).mtime.getTime() : 0;

// Run mocha without --exit so mochawesome's async done() can complete.
// We use spawn and give it extra time after mocha finishes to let the reporter flush.
const mochaArgs = ['mocha', ...args];
console.log(`Running: npx ${mochaArgs.join(' ')}\n`);

const mocha = spawn('npx', mochaArgs, {
  stdio: 'inherit',
  cwd: __dirname,
  shell: true
});

mocha.on('close', (code) => {
  // Give mochawesome a few seconds to flush its async JSON write
  setTimeout(() => {
    const postRunMtime = fs.existsSync(jsonPath) ? fs.statSync(jsonPath).mtime.getTime() : 0;

    if (postRunMtime > preRunMtime) {
      console.log('\nGenerating HTML report...');
      try {
        execSync(
          `npx marge "${jsonPath}" -f mochawesome -o "${reportsDir}" --overwrite`,
          { stdio: 'inherit', cwd: __dirname }
        );
        console.log('HTML report updated successfully.');
      } catch (err) {
        console.error('Failed to generate HTML report:', err.message);
      }
    } else {
      console.error('\nWarning: mochawesome.json was not updated by this run.');
      console.error('Regenerating HTML from existing JSON...');
      if (fs.existsSync(jsonPath)) {
        try {
          execSync(
            `npx marge "${jsonPath}" -f mochawesome -o "${reportsDir}" --overwrite`,
            { stdio: 'inherit', cwd: __dirname }
          );
        } catch (err) {
          console.error('Failed to generate HTML report:', err.message);
        }
      }
    }

    process.exit(code || 0);
  }, 5000); // 5 second grace period for mochawesome to write JSON
});
