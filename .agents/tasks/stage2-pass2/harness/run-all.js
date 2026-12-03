const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = 'C:\\Github\\QaAuto-Fedramp-ECFAX';
const MODS = ['ACS', 'EAPI', 'INBOUND', 'IRIS', 'NOTIFICATION', 'USAGE'];
const profiles = { smoke: { automated: true, tags_contain: 'TEST', type_ids: [13] }, regression: { automated: true, tags_contain: 'test', type_ids: [9, 13] } };
const tr = (mode, plan) => ({ testrail: { plan_id: '55', suite_id: '66', run_id: '12', target_plan_id: plan, run_match: 'alpha,gctest', scope_run: true, scope_mode: mode, run_profiles: profiles, case_fields: { automation_status: 'custom_tc_automation_status', tags: 'custom_tc_tags', automated_value: 5 } } });
const SCENARIOS = {
  base: tr('replace', ''),
  replace: tr('replace', '99'),
  merge: tr('merge', '99'),
  weird: tr('weird', '99')
};
const all = [];
for (const mod of MODS) {
  for (const [sc, cfg] of Object.entries(SCENARIOS)) {
    const out = path.join(os.tmpdir(), `s2p2-${mod}-${sc}.json`);
    try { fs.unlinkSync(out); } catch (e) { /* none */ }
    const r = spawnSync(process.execPath, [path.join(__dirname, 'module-check.js'), mod, sc], {
      cwd: path.join(ROOT, mod),
      env: { ...process.env, NODE_ENV: 'gctest', SKIP_HOOKS: '1', NODE_CONFIG: JSON.stringify(cfg), OUT: out },
      encoding: 'utf8', timeout: 240000, maxBuffer: 1 << 28
    });
    if (!fs.existsSync(out)) {
      all.push({ module: mod, scenario: sc, helper: 'harness', check: 'child run', ok: false, detail: { status: r.status, stderr: String(r.stderr).slice(-800), stdout: String(r.stdout).slice(-400) } });
      continue;
    }
    all.push(...JSON.parse(fs.readFileSync(out, 'utf8')));
    fs.unlinkSync(out);
  }
}
// matrix
const keyOf = r => `${r.helper}`;
console.log('\n=== MATRIX (module x helper: pass/intended/fail checks) ===');
const helpers = ['utils', 'http', 'testrail', 'harness'];
console.log(['module'.padEnd(13), ...helpers.map(h => h.padEnd(22))].join(' '));
for (const mod of MODS) {
  const row = helpers.map(h => {
    const rs = all.filter(r => r.module === mod && keyOf(r) === h);
    const pass = rs.filter(r => r.ok && !r.intended).length;
    const intended = rs.filter(r => r.ok && r.intended).length;
    const fail = rs.filter(r => !r.ok).length;
    return `${pass} ok/${intended} int/${fail} FAIL`.padEnd(22);
  });
  console.log([mod.padEnd(13), ...row].join(' '));
}
const intended = all.filter(r => r.ok && r.intended);
console.log('\n=== INTENDED DIFFERENCES ===');
const seen = new Set();
intended.forEach(r => { const k = `${r.module} ${r.helper} ${r.check}`; if (seen.has(k)) return; seen.add(k); console.log(k); });
const fails = all.filter(r => !r.ok);
console.log(`\n=== FAILURES: ${fails.length} (total checks ${all.length}) ===`);
fails.forEach(r => console.log(`${r.module}/${r.scenario}/${r.helper}: ${r.check}\n   ${JSON.stringify(r.detail).slice(0, 900)}`));
fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(all, null, 1));
process.exit(fails.length ? 1 : 0);
