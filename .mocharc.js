/**
 * Unified Mocha configuration for the consolidated QaAuto-Fedramp-ECFAX monorepo.
 *
 * A single .mocharc.js drives all six modules (ACS, EAPI, INBOUND, IRIS,
 * NOTIFICATION, USAGE). Tests are launched by scripts/run-module.js, which runs
 * mocha with the WORKING DIRECTORY set to the module folder (so process.cwd()
 * and node-config resolve exactly as in the original standalone repos) and
 * supplies per-module settings through environment variables:
 *
 *   MOCHA_MODULE     - module name, log context (optional)
 *   MOCHA_TIMEOUT    - per-test timeout in ms (default 1200000)
 *   MOCHA_SPEC       - spec glob, module-relative (default: all test files)
 *   GLOBAL_HOOKS     - path to the module's globalHooks.js (module-relative)
 *   REPORTER_STYLE   - 'mochawesome' (EAPI-style) or 'multi' (default)
 *   REPORTER_CONFIG  - absolute path to reporterConfigFile.json (root)
 *   DOTENV_CONFIG_PATH - absolute path to the universal root .env
 *
 * Because mocha runs from the module dir, dotenv is pointed at the root .env
 * via DOTENV_CONFIG_PATH so one universal .env drives every module.
 */

const useMochawesome = process.env.REPORTER_STYLE === 'mochawesome';

const requires = ['dotenv/config'];
if (process.env.GLOBAL_HOOKS) {
  requires.push(process.env.GLOBAL_HOOKS);
}

const base = {
  timeout: Number(process.env.MOCHA_TIMEOUT) || 1200000,
  slow: 10000,
  recursive: true,
  spec: process.env.MOCHA_SPEC || 'test/**/*.js',
  require: requires
};

if (useMochawesome) {
  module.exports = {
    ...base,
    reporter: 'mochawesome',
    'reporter-option': [
      'reportDir=reports/mochawesome',
      'reportFilename=mochawesome',
      'html=false',
      'json=true',
      'consoleReporter=spec',
      'quiet=false',
      'overwrite=true',
      'showSkipped=false'
    ]
  };
} else {
  module.exports = {
    ...base,
    reporter: 'mocha-multi-reporters',
    reporterOptions: [`configFile=${process.env.REPORTER_CONFIG || 'reporterConfigFile.json'}`]
  };
}
