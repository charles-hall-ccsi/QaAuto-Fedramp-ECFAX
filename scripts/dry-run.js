/**
 * Load-check every module: run mocha with a filter that matches no test, so
 * every spec file and the module's globalHooks are require()'d (all relative
 * paths, config, and helpers resolve) WITHOUT executing any test body against
 * live FedRamp APIs.
 *
 * Mirrors scripts/run-module.js: mocha runs with cwd = module folder so
 * process.cwd(), node-config, spec glob, and globalHooks resolve as the
 * original repos expect.
 *
 * NOTE: this loads globalHooks, whose beforeAll DOES run under mocha even when
 * no test matches. beforeAll performs live auth/SSM calls, so a clean network
 * or credentials may be needed. For a pure require-resolution check that never
 * hits the network, run with SKIP_HOOKS=1 (globalHooks is then not required).
 *
 * Usage: node scripts/dry-run.js [moduleName]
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

const only = process.argv[2];
const names = only ? [only.toUpperCase()] : Object.keys(MODULES);
const skipHooks = process.env.SKIP_HOOKS === '1';
const root = path.resolve(__dirname, '..');

let failed = 0;
for (const name of names) {
  const cfg = MODULES[name];
  if (!cfg) {
    console.error(`Unknown module: ${name}`);
    process.exit(2);
  }

  const moduleDir = path.join(root, name);
  console.log(`\n=== dry-run load-check: ${name} (NODE_ENV=gctest${skipHooks ? ', no hooks' : ''}) ===`);

  const env = {
    ...process.env,
    NODE_CONFIG_DIR: path.join(moduleDir, 'config'),
    NODE_ENV: 'gctest',
    DOTENV_CONFIG_PATH: path.join(root, '.env'),
    MOCHA_MODULE: name,
    MOCHA_TIMEOUT: String(cfg.timeout),
    MOCHA_SPEC: 'test/**/*.js',
    REPORTER_STYLE: cfg.reporter,
    REPORTER_CONFIG: path.join(root, 'reporterConfigFile.json')
  };
  if (!skipHooks) {
    env.GLOBAL_HOOKS = './test/globalHooks.js';
  }

  const result = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['mocha', '--config', path.join(root, '.mocharc.js'), '-f', '@__load_check__'],
    { stdio: 'inherit', cwd: moduleDir, env }
  );

  if (result.status !== 0) {
    failed += 1;
    console.error(`dry-run FAILED for ${name} (exit ${result.status})`);
  } else {
    console.log(`dry-run OK for ${name}`);
  }
}

console.log(`\ndry-run: ${names.length - failed}/${names.length} modules loaded cleanly`);
process.exit(failed > 0 ? 1 : 0);
