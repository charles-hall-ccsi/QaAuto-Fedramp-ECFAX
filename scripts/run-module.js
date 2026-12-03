/**
 * Per-module mocha launcher for the monorepo.
 *
 * Each module's tests were written to run with the MODULE FOLDER as the
 * working directory: they build test-data paths from process.cwd() (e.g.
 * `${process.cwd()}/helpers/datasource/...`) and use node-config's ./config
 * dir. To preserve that behavior unchanged, this launcher execs mocha with
 * `cwd` set to the module folder, so process.cwd(), NODE_CONFIG_DIR, the spec
 * glob, globalHooks, and the reporter config are all resolved relative to the
 * module - exactly as in the original standalone repos.
 *
 * The shared .mocharc.js lives at the repo root; we point mocha at it via
 * --config so a single parameterized config still drives every module.
 *
 * Usage: node scripts/run-module.js <MODULE> [mocha args...]
 */
const { spawnSync } = require('child_process');
const path = require('path');

const MODULES = {
  ACS: { timeout: 1200000, reporter: 'multi' },
  EAPI: { timeout: 600000, reporter: 'mochawesome' },
  INBOUND: { timeout: 600000, reporter: 'multi' },
  IRIS: { timeout: 1300000, reporter: 'multi' },
  NOTIFICATION: { timeout: 1200000, reporter: 'multi' },
  USAGE: { timeout: 1200000, reporter: 'multi' }
};

const name = (process.argv[2] || '').toUpperCase();
const cfg = MODULES[name];
if (!cfg) {
  console.error(`Usage: node scripts/run-module.js <${Object.keys(MODULES).join('|')}> [mocha args]`);
  process.exit(2);
}

const fs = require('fs');

const extraArgs = process.argv.slice(3);
const root = path.resolve(__dirname, '..');
const moduleDir = path.join(root, name);
const mocharc = path.join(root, '.mocharc.js');
const reporterConfig = path.join(root, 'reporterConfigFile.json');

// Clear stale reports so the post-run summary only reflects THIS run. Without
// this, a run whose beforeAll fails (0 tests) could show a previous run's
// testrail.json counts and mislead.
const reportsDir = path.join(moduleDir, 'reports');
try {
  fs.rmSync(reportsDir, { recursive: true, force: true });
} catch (e) {
  console.error(`(could not clear ${path.relative(root, reportsDir)}: ${e.message})`);
}

const result = spawnSync(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['mocha', '--config', mocharc, ...extraArgs],
  {
    stdio: 'inherit',
    cwd: moduleDir,
    env: {
      ...process.env,
      // node-config: ./config relative to the module cwd
      NODE_CONFIG_DIR: path.join(moduleDir, 'config'),
      NODE_ENV: process.env.NODE_ENV || 'gctest',
      // dotenv: load the single universal .env at the repo root
      DOTENV_CONFIG_PATH: path.join(root, '.env'),
      MOCHA_MODULE: name,
      MOCHA_TIMEOUT: String(cfg.timeout),
      // spec + hooks are now module-relative because cwd is the module dir
      MOCHA_SPEC: 'test/**/*.js',
      GLOBAL_HOOKS: './test/globalHooks.js',
      REPORTER_STYLE: cfg.reporter,
      REPORTER_CONFIG: reporterConfig
    }
  }
);

// Always print a clean summary from the generated reports, even when the run
// exited non-zero or was interrupted before mocha's own end-of-run table.
try {
  const summarize = require('./report-summary-lib');
  summarize(name);
} catch (e) {
  // summary is best-effort; never mask the real mocha exit code
  console.error(`(summary unavailable: ${e.message})`);
}

process.exit(result.status === null ? 1 : result.status);
