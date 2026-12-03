/* Throwaway differential harness. Usage: node module-check.js <MODULE> <scenario>; env OUT = result file. */
const fs = require('fs');
const path = require('path');
const Module = require('module');

const ROOT = 'C:\\Github\\QaAuto-Fedramp-ECFAX';
const MOD = process.argv[2];
const SCEN = process.argv[3] || 'base';
const OUT = process.env.OUT;
const MODDIR = path.join(ROOT, MOD);
process.chdir(MODDIR);
const results = [];
const add = (helper, check, ok, detail, intended) => results.push({ module: MOD, scenario: SCEN, helper, check, ok, intended: !!intended, detail: ok ? undefined : detail });

// ---------- helpers ----------
function ser(v) {
  const seen = new WeakSet();
  const s = JSON.stringify(v, (k, x) => {
    if (x === undefined) return '__undef';
    if (k === 'stack' && typeof x === 'string') return x.split('\n')[0];
    if (typeof x === 'function') return `[fn ${x.length}]`;
    if (typeof x === 'bigint') return String(x);
    if (x instanceof Error) {
      const o = { __err: x.constructor.name, message: x.message };
      Object.keys(x).forEach(p => { o[p] = x[p]; });
      return o;
    }
    if (x && typeof x === 'object') {
      if (seen.has(x)) return '[seen]';
      seen.add(x);
    }
    return x;
  });
  return String(s)
    .replace(/(time[\\"]*:\s*[\\"]*)\d+/g, '$1<t>')
    .replace(/totalErrors\\*"?:\s*\d+/g, 'totalErrors:<n>')
    .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<ts>')
    .replace(/\\"?duration\\"?:\s*\d+/g, 'duration:<d>')
    .replace(/"duration":\d+/g, '"duration":"<d>"')
    .replace(/- \w{3} \w{3} \d\d \d{4} [^"]*/g, '- <date>');
}
async function outcome(fn) {
  try { return { ok: await fn() }; } catch (e) { return { threw: e }; }
}
function loadOriginal(name) {
  const orig = path.join(MODDIR, 'helpers', `${name}.js`);
  const src = fs.readFileSync(path.join(ROOT, '.agents', 'tasks', 'stage2-pass2', 'backup', MOD, 'helpers', `${name}.js`), 'utf8');
  const m = new Module(orig, module);
  m.filename = orig;
  m.paths = Module._nodeModulePaths(path.dirname(orig));
  m._compile(src, orig);
  return m.exports;
}
const loadNew = (name) => require(path.join(MODDIR, 'helpers', `${name}.js`));

// ---------- stubs ----------
const FAKE = { calls: [], scenario: null };
function fakeSuperagent(method, url) {
  const rec = { method, url, ops: [] };
  FAKE.calls.push(rec);
  const req = { method, url };
  const op = (name) => (...args) => {
    rec.ops.push([name, args.map(a => {
      if (typeof a === 'function') return '[fn]';
      if (a && a.options && a.constructor && a.constructor.name === 'Agent') return { agent: { family: a.options.family, keepAlive: a.options.keepAlive, maxSockets: a.maxSockets } };
      return a;
    })]);
    return req;
  };
  ['agent', 'timeout', 'set', 'query', 'field', 'attach', 'type', 'send', 'buffer', 'parse'].forEach(n => { req[n] = op(n); });
  req.then = (res, rej) => Promise.resolve().then(() => {
    const sc = FAKE.scenario;
    if (sc.error) throw sc.error();
    return { status: sc.status || 200, headers: { h: 'v' }, body: sc.body === undefined ? { ok: true } : sc.body, text: 'txt' };
  }).then(res, rej);
  return req;
}
const TR = { calls: [], respond: null };
class FakeTestRailApi {
  constructor(opts) {
    TR.ctors = TR.ctors || [];
    TR.ctors.push(opts);
    return new Proxy(this, {
      get(t, name) {
        if (typeof name !== 'string' || name === 'then') return undefined;
        return async (...args) => {
          TR.calls.push([name, JSON.parse(JSON.stringify(args))]);
          return TR.respond(name, args);
        };
      }
    });
  }
}
function stubCache(name, exp) {
  const id = require.resolve(name, { paths: [ROOT] });
  require.cache[id] = { id, filename: id, loaded: true, exports: exp, children: [], paths: [] };
}
stubCache('superagent', fakeSuperagent);
stubCache('testrail-api', FakeTestRailApi);

// logger capture (shared logger used by logObject and metrics)
const sharedLogger = require(path.join(ROOT, 'shared', 'logger.js'));
let LOGS = [];
['info', 'error', 'warn', 'debug'].forEach((lvl) => {
  Object.defineProperty(sharedLogger, lvl, { configurable: true, writable: true, value: (...a) => { LOGS.push([lvl, ser(a)]); } });
});

const baseline = JSON.parse(fs.readFileSync(path.join(ROOT, '.agents', 'tasks', 'stage2-pass2', 'baseline-exports.json'), 'utf8'))[MOD];
const INTENDED_ARITY = {}; // none: Function.length is preserved per module

function exportShape(name, exp) {
  if (name !== 'testrail') {
    const o = {};
    Object.keys(exp).sort().forEach(k => { o[k] = { type: typeof exp[k], length: exp[k].length }; });
    return o;
  }
  const statics = Object.getOwnPropertyNames(exp).filter(n => !['length', 'name', 'prototype'].includes(n)).sort();
  const proto = Object.getOwnPropertyNames(exp.prototype).sort();
  return { type: typeof exp, statics: statics.map(n => [n, { type: typeof exp[n], length: exp[n].length }]), prototype: proto.map(n => [n, { type: typeof exp.prototype[n], length: exp.prototype[n].length }]), ctorLength: exp.length };
}

function checkExports(name) {
  const got = exportShape(name, loadNew(name));
  const want = baseline[name];
  if (name !== 'testrail') {
    const gotS = JSON.stringify(got); // keys sorted
    const wantObj = {};
    Object.keys(want).sort().forEach(k => { wantObj[k] = want[k]; });
    add(name, 'exports-vs-baseline', gotS === JSON.stringify(wantObj), { got, want });
    return;
  }
  const diffs = [];
  const cmpList = (kind, a, b) => {
    const am = new Map(a); const bm = new Map(b);
    if (JSON.stringify([...am.keys()]) !== JSON.stringify([...bm.keys()])) diffs.push(`${kind} names differ: ${[...am.keys()]} vs ${[...bm.keys()]}`);
    am.forEach((v, k) => {
      const w = bm.get(k);
      if (!w) return;
      if (v.type !== w.type) diffs.push(`${kind}.${k} type`);
      if (v.length !== w.length) {
        const exp = (INTENDED_ARITY[MOD] || {})[`${kind}.${k}`];
        if (!(exp && exp[0] === w.length && exp[1] === v.length)) diffs.push(`${kind}.${k} length ${w.length} -> ${v.length}`);
      }
    });
  };
  cmpList('static', got.statics, want.statics);
  cmpList('prototype', got.prototype, want.prototype);
  if (got.ctorLength !== want.ctorLength) diffs.push('ctorLength');
  add(name, 'exports-vs-baseline (documented arity changes allowed)', diffs.length === 0, diffs);
  const intended = Object.keys(INTENDED_ARITY[MOD] || {});
  if (intended.length) add(name, `intended arity change(s) ${intended.join(',')}`, true, null, true);
}

async function cmp(helper, check, fo, fn, intendedDiff) {
  const a = await outcome(fo);
  const b = await outcome(fn);
  const sa = ser(a); const sb = ser(b);
  if (sa === sb) { add(helper, check, true); return; }
  if (intendedDiff) { add(helper, check, true, null, true); results[results.length - 1].intendedDetail = { orig: sa.slice(0, 400), now: sb.slice(0, 400) }; return; }
  { let d = 0; while (d < sa.length && sa[d] === sb[d]) d += 1; add(helper, check, false, { at: d, orig: sa.slice(Math.max(0, d - 120), d + 200), now: sb.slice(Math.max(0, d - 120), d + 200) }); }
}

// ---------- utils ----------
async function utilsChecks() {
  checkExports('utils');
  const O = loadOriginal('utils'); const N = loadNew('utils');
  const core = {};
  const circ = { a: 1 }; circ.self = circ;
  const bigArr = n => ({ list: Array.from({ length: n }, (_, i) => i) });
  const b64 = Buffer.from('hello world, this is base64 content').toString('base64');
  const cases = {
    obfuscateSensitiveData: [[bigArr(6)], [bigArr(11)], [{ token: 'abcdefghijklmnop' }], [{ access_token: 'abcdefghijklmnop' }], [{ authorization: 'Bearer abcdefghijklmnopqrst' }], [{ authorization: '' }], [{ content: 'secret', document_content: 'x', access_pwd: 'y', sFileContent1: 'z' }], [{ payload: 'x'.repeat(2500) }], [{ data: 'y'.repeat(2500) }], [{ Result: b64 }], [{ image: b64 }], [{ Result: 'A'.repeat(1000001) }], [{ Result: 'A'.repeat(999999) }], [{ Result: 12345 }], [{ Result: 'not base64 !!' }], ['plain'], [null], [undefined], [42], [circ], [{ a: [1, 2, 3] }, undefined, 2], [{ x: 1 }, (k, v) => v, 0]],
    generateBase64StringOfSize: [[100], [6120], [0]],
    generateBase64StringWithPagesCount: [[1], [3], [0]],
    parseUrlencodedToObject: [['a=1&b=2&b=3&c=%20x'], [''], ['x']],
    getJsonFromString: [['xx{"a":1}yy'], ['no json'], ['{"a":{"b":[1,2]}}']],
    getFullTestTitle: [[{ title: 'T', parent: { title: 'S', parent: { title: 'R' } } }], [{ title: 'T' }], [{ title: 'T' }, 'child']],
    isTrue: ['true', 'TRUE', ' true ', 'yes', 'Yes', '1', 1, true, false, 'false', '', undefined, null, 'no'].map(v => [v]),
    objectKeysToLowerCase: [[{ A: 1, B: { C: 2 } }], [{}]],
    skip: [[{ skip() { this.skipped = true; } }, 'why'], [{ skip() { this.skipped = true; } }]]
  };
  Object.keys(cases).forEach(n => { core[n] = cases[n]; });
  const names = Object.keys(N);
  for (const n of Object.keys(core)) {
    if (typeof N[n] !== 'function' || typeof O[n] !== 'function') continue;
    for (let i = 0; i < core[n].length; i++) {
      const args = core[n][i];
      const mk = (fn) => async () => {
        const ctxArg = n === 'skip' ? { skip() { this.skipped = true; } } : null;
        const a = ctxArg ? [ctxArg, ...args.slice(1)] : args;
        const r = await fn(...a);
        return n === 'skip' ? { r, ctx: a[0] } : r;
      };
      await cmp('utils', `${n}#${i}`, mk(O[n]), mk(N[n]));
    }
  }
  // random-based
  const realRandom = Math.random;
  Math.random = () => 0.37;
  for (const n of ['randomCase', 'randomInt', 'generateUuid']) {
    if (typeof N[n] !== 'function') continue;
    const argSets = n === 'randomInt' ? [[1, 10], [1.5, 10], [0, 3], [5, 5]] : n === 'randomCase' ? [['abcDEFghi']] : [[]];
    for (const args of argSets) await cmp('utils', `${n}(${args})`, () => O[n](...args), () => N[n](...args));
  }
  Math.random = realRandom;
  if (typeof N.createBoundDateTime === 'function') {
    const shape = async fn => { const r = await fn(3, 'days'); return { type: typeof r, shape: String(r).replace(/\d/g, '9') }; };
    await cmp('utils', 'createBoundDateTime shape', () => shape(O.createBoundDateTime), () => shape(N.createBoundDateTime));
    const t = async fn => { const p = fn(5); const isP = !!(p && typeof p.then === 'function'); const v = await p; return { isP, shape: String(v).replace(/\d/g, '9') }; };
    await cmp('utils', 'unixTimeGenerator shape', () => t(O.unixTimeGenerator), () => t(N.unixTimeGenerator));
    const u = async fn => { const p = fn(); return { isP: !!(p && typeof p.then === 'function'), v: String(await p).replace(/[0-9a-f]/g, 'h').length }; };
    Math.random = () => 0.37;
    await cmp('utils', 'generateUuid shape', () => u(O.generateUuid), () => u(N.generateUuid));
    Math.random = realRandom;
  }
  // sleep, multipleTimesExecute
  await cmp('utils', 'sleep', () => O.sleep(3), () => N.sleep(3));
  if (typeof N.multipleTimesExecute === 'function') await cmp('utils', 'multipleTimesExecute', async () => { let c = 0; const r = await O.multipleTimesExecute(async () => { c += 1; return c; }, 2, 2, 1); return r; }, async () => { let c = 0; const r = await N.multipleTimesExecute(async () => { c += 1; return c; }, 2, 2, 1); return r; });
  // logObject capture
  for (const [i, args] of [['msg', { a: 1 }], ['msg', circ], ['m2', bigArr(8)]].entries()) {
    const run = (fn) => async () => { LOGS = []; let thrown; try { fn(...args); } catch (e) { thrown = e; } return { logs: LOGS, thrown }; };
    await cmp('utils', `logObject#${i}`, run(O.logObject), run(N.logObject));
  }
  // waitUntil
  const wu = (fn, mk, ...rest) => async () => {
    let attempts = 0;
    let r;
    try { r = { ok: await fn(() => mk(++attempts), ...rest) }; } catch (e) { r = { err: e.message }; }
    return { r, attemptsGt1: attempts > 1, attempts1: attempts === 1 };
  };
  const secTok = 'The security token included in the request is expired';
  const waitCases = [
    ['immediate', a => 'v', [1000, 5]],
    ['retry-then-ok', a => { if (a < 3) throw new Error('nope'); return 'done'; }, [1000, 5]],
    ['timeout', a => { throw new Error('always'); }, [60, 10]],
    ['missing-credentials', a => { throw new Error('Missing credentials in config'); }, [500, 10]],
    ['security-token', a => { throw new Error(secTok); }, [150, 10]],
    ['custom-unless', a => { throw new Error('custom stop'); }, [500, 10, ['custom stop']]],
    ['empty-unless', a => { throw new Error(secTok); }, [100, 10, []]]
  ];
  for (const [n, mk, rest] of waitCases) await cmp('utils', `waitUntil ${n}`, wu(O.waitUntil, mk, ...rest), wu(N.waitUntil, mk, ...rest));
  // extras: identical source
  const coreNames = new Set(['waitUntil', 'randomCase', 'obfuscateSensitiveData', 'logObject', 'sleep', 'generateBase64StringOfSize', 'generateBase64StringWithPagesCount', 'parseUrlencodedToObject', 'getJsonFromString', 'skip', 'getFullTestTitle', 'isTrue', 'multipleTimesExecute', 'randomInt', 'objectKeysToLowerCase', 'createBoundDateTime', 'generateUuid', 'unixTimeGenerator']);
  for (const n of names.filter(x => !coreNames.has(x))) {
    const same = typeof N[n] === typeof O[n] && (typeof N[n] !== 'function' || N[n].toString() === O[n].toString() || n === 'retryWithBackoff');
    add('utils', `extra ${n} (source identical)`, same, { orig: String(O[n]).slice(0, 200), now: String(N[n]).slice(0, 200) });
  }
  if (MOD === 'ACS') {
    const grab = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).find(l => l.includes('AWS is not available'));
    const a = grab(path.join(ROOT, '.agents/tasks/stage2-pass2/backup/ACS/helpers/utils.js'));
    const b = grab(path.join(MODDIR, 'helpers/utils.js'));
    add('utils', 'ACS skipIfNoAws message bytes', !!a && a.trim() === b.trim(), { a, b });
  }
}

// ---------- http ----------
function mkErr(props, msg) {
  return () => { const e = new Error(msg || 'boom'); Object.assign(e, props); return e; };
}
async function httpChecks() {
  checkExports('http');
  const O = loadOriginal('http'); const N = loadNew('http');
  const { ErrorMetrics } = require(path.join(ROOT, 'shared', 'errors'));
  const snap = () => { const m = ErrorMetrics.getInstance().metrics.apiCalls; return { t: m.total, s: m.successful, f: m.failed }; };
  const run = (fn, sc, call) => async () => {
    FAKE.scenario = sc; FAKE.calls = []; LOGS = [];
    const before = snap();
    const r = await outcome(() => call(fn));
    const after = snap();
    return { r, calls: FAKE.calls, logs: LOGS, metrics: { t: after.t - before.t, s: after.s - before.s, f: after.f - before.f } };
  };
  const hasTokens = typeof N.requestToken === 'function';
  const base = { method: 'GET', url: 'http://127.0.0.1:1/x', parameters: { q: 1 }, headers: { H: 'v' } };
  const sc500 = { error: mkErr({ status: 500, response: { status: 500, body: { e: 1 }, req: { url: 'http://u', method: 'GET' } } }, 'Internal Server Error') };
  const scRaw = { error: mkErr({ status: 400, rawResponse: { status: 400, body: 'raw' }, response: { status: 400, body: { e: 2 } } }, 'Bad Request') };
  const scTimeout = { error: mkErr({ timeout: true, code: 'ECONNABORTED' }, 'Timeout of 10ms exceeded') };
  const scNoStatus = { error: mkErr({ code: 'ECONNREFUSED' }, 'connect ECONNREFUSED') };
  const defs = [
    ['200 json', { body: { a: 1 } }, { ...base, payload: { p: 1 } }],
    ['200 logs:false', { body: { a: 1 } }, { ...base, payload: { p: 1 }, logs: false }],
    ['200 logs:true type=text/plain', { body: 'x' }, { ...base, payload: 'abc', type: 'text/plain' }],
    ['200 xml type', { body: {} }, { ...base, method: 'POST', payload: '<a/>', type: 'xml' }],
    ['200 xml responseType', { body: {} }, { ...base, method: 'POST', payload: { p: 1 }, responseType: 'xml' }],
    ['200 no headers/params', { body: {} }, { method: 'GET', url: 'http://h/y' }],
    ['200 requestTimeout', { body: {} }, { ...base, requestTimeout: 1234, payload: {} }],
    ['500 allowErrors:true', sc500, { ...base, allowErrors: true, payload: {} }],
    ['500 allowErrors:false', sc500, { ...base, allowErrors: false, payload: {} }],
    ['500 allowErrors:undefined', sc500, { ...base, payload: {} }],
    ['500 logs:false allow', sc500, { ...base, allowErrors: true, logs: false, payload: {} }],
    ['500 logs:false throw', sc500, { ...base, logs: false, payload: {} }],
    ['rawResponse allow', scRaw, { ...base, allowErrors: true, payload: {} }],
    ['rawResponse throw', scRaw, { ...base, payload: {} }],
    ['timeout throw', scTimeout, { ...base, requestTimeout: 10, payload: {} }],
    ['timeout allow', scTimeout, { ...base, requestTimeout: 10, allowErrors: true, payload: {} }],
    ['no status error throw', scNoStatus, { ...base, payload: {} }],
    ['no status error allow', scNoStatus, { ...base, allowErrors: true, payload: {} }],
    ['multipart attach', { body: {} }, { ...base, method: 'POST', type: 'multipart', payload: { name: 'n', obj: { k: 1 } }, attach: { file: 'C:\\f.txt' } }],
    ['multipart attach none', { body: {} }, { ...base, method: 'POST', type: 'multipart', payload: { name: 'n' } }],
    ['multipart files', { body: {} }, { ...base, method: 'POST', type: 'multipart', payload: { name: 'n', obj: { k: 1 } }, files: [{ name: 'f1', path: 'C:\\a' }, { name: 'f2', path: 'C:\\b' }] }],
    ['multipart files none', { body: {} }, { ...base, method: 'POST', type: 'multipart', payload: { name: 'n' } }]
  ];
  for (const [name, sc, params] of defs) {
    await cmp('http', `request ${name}`, run(O, sc, h => h.request(params)), run(N, sc, h => h.request(params)));
  }
  if (hasTokens) {
    const tp = { method: 'POST', url: 'http://h/token', payload: { u: 'a' }, headers: { A: 'b' } };
    for (const [name, sc, p] of [['200', { body: { t: 1 } }, tp], ['200 type', { body: { t: 1 } }, { ...tp, type: 'form' }], ['500 throw', sc500, tp], ['500 allow', sc500, { ...tp, allowErrors: true }], ['rawResponse', scRaw, tp], ['timeout', scTimeout, tp]]) {
      await cmp('http', `requestToken ${name}`, run(O, sc, h => h.requestToken(p)), run(N, sc, h => h.requestToken(p)));
    }
  }
  if (typeof N.requestEAPIToken === 'function') {
    const tp = { method: 'POST', url: 'http://h/eapi', payload: 'a=1' };
    for (const [name, sc, p] of [['200', { body: { t: 1 } }, tp], ['200 type', { body: { t: 1 } }, { ...tp, type: 'json' }], ['500 default allow', sc500, tp], ['500 allow:false', sc500, { ...tp, allowErrors: false }], ['rawResponse', scRaw, tp]]) {
      await cmp('http', `requestEAPIToken ${name}`, run(O, sc, h => h.requestEAPIToken(p)), run(N, sc, h => h.requestEAPIToken(p)));
    }
  }
  if (MOD === 'USAGE') {
    const sig = async (h) => {
      const { HttpAgentManager: M } = h;
      const a1 = M.getInstance(); const a2 = M.getInstance();
      const ag1 = a1.getAgent();
      M.destroyInstance();
      const a3 = M.getInstance();
      await outcome(() => h.request({ method: 'GET', url: 'http://h/z', payload: {} }));
      return { same: a1 === a2, destroyedDiffers: a1 !== a3, agentDiffers: ag1 !== a3.getAgent(), type: typeof M, keepAlive: a3.getAgent().keepAlive };
    };
    await cmp('http', 'HttpAgentManager singleton/destroyInstance', () => sig(O), () => sig(N));
  }
}

// ---------- testrail ----------
const NEWLY_RENDERED = { ACS: [], EAPI: [], IRIS: [], INBOUND: [], NOTIFICATION: [], USAGE: [] }; // wrappers pass commentSections: no behavior difference allowed
function fe(msg) { const e = new Error(msg); e.stack = `Error: ${msg}\n    at fixed (harness:1:1)`; return e; }
function mkTest(over = {}) {
  const t = { title: 'Feature works C101', testRailIds: ['C101'], parent: { title: 'Suite' }, ctx: {}, isPending() { return !!over.pending; }, ...over };
  delete t.pending;
  return t;
}
function capture() {
  const out = [];
  const saved = {};
  ['info', 'error', 'warn', 'log'].forEach(k => { saved[k] = console[k]; console[k] = (...a) => out.push([k, ser(a)]); });
  return { out, restore() { Object.assign(console, saved); } };
}
const PLAN = { id: 99, name: 'Plan', project_id: 5, entries: [{ id: 'e1', runs: [{ id: 11, name: 'Alpha GCTest', suite_id: 7 }, { id: 12, name: 'Beta GCTest', suite_id: 8 }] }, { id: 'e2', runs: [{ id: 13, name: 'Alpha GCDev', suite_id: 9 }] }] };
const PLAN_MULTI = { id: 99, name: 'Plan', project_id: 5, entries: [{ id: 'e1', runs: [{ id: 21, name: 'Alpha GCTest one', suite_id: 7 }, { id: 22, name: 'ALPHA gctest two', suite_id: 8 }] }] };
const CASES = [
  { id: 1, custom_tc_automation_status: 5, custom_tc_tags: 'TEST', type_id: 13 },
  { id: 2, custom_tc_automation_status: 5, custom_tc_tags: 'PROD,TEST', type_id: 13 },
  { id: 3, custom_tc_automation_status: 1, custom_tc_tags: 'TEST', type_id: 13 },
  { id: 4, custom_tc_automation_status: 5, custom_tc_tags: 'test', type_id: 9 }
];

async function trRun(Cls, body, respond) {
  TR.calls = [];
  TR.respond = respond || ((name) => {
    if (name === 'getTests') return { body: { tests: [{ case_id: 101 }, { case_id: 102 }, { case_id: 103 }, { case_id: 1 }, { case_id: 2 }, { case_id: 3 }, { case_id: 9 }] } };
    if (name === 'getPlan') return { body: PLAN };
    if (name === 'getCases') return { body: { cases: CASES } };
    if (name === 'addPlanEntry') return { body: { runs: [{ id: 777 }] } };
    return { body: {} };
  });
  const cap = capture();
  let r;
  const inst = new Cls();
  try { r = { ok: await body(inst, Cls) }; } catch (e) { r = { threw: e }; }
  cap.restore();
  return { r, calls: TR.calls, console: cap.out, state: { runId: inst.runId, projectId: inst.projectId, suiteId: inst.suiteId, planId: inst.planId, entryId: inst.entryId, results: inst.results, summaryCounts: inst.summaryCounts } };
}
async function cmpTr(check, body, respond, intendedDiff) {
  const O = loadOriginal('testrail'); const N = loadNew('testrail');
  const a = ser(await trRun(O, body, respond));
  const b = ser(await trRun(N, body, respond));
  if (process.env.DUMP === check) console.log('DUMP', b.slice(0, 1500));
  if (a === b) add('testrail', check, true);
  else if (intendedDiff) { add('testrail', check, true, null, true); results[results.length - 1].intendedDetail = { orig: a.slice(0, 500), now: b.slice(0, 500) }; } else add('testrail', check, false, { orig: a.slice(0, 700), now: b.slice(0, 700) });
}

async function testrailChecks() {
  checkExports('testrail');
  const O0 = loadOriginal('testrail'); const N0 = loadNew('testrail');
  // constructor config keys
  add('testrail', 'TestRailApi ctor options', TR.ctors && TR.ctors.length >= 2 && ser(TR.ctors[TR.ctors.length - 2]) === ser(TR.ctors[TR.ctors.length - 1]), TR.ctors);
  void O0; void N0;
  const fullPlan = SCEN !== 'base';
  const t = (o) => mkTest(o);
  // static helpers
  await cmpTr('getTestCaseIds', async (i, C) => [C.getTestCaseIds(t({ testRailIds: ['C101', 202, 'x'] })), C.getTestCaseIds(t({ testRailIds: undefined, title: 'a C5 b C6' })), C.getTestCaseIds(t({ testRailIds: '1,C2,x' })), C.getTestCaseIds(t({ testRailIds: 7 }))]);
  await cmpTr('available() ok', (i, C) => C.available());
  await cmpTr('available() error', (i, C) => C.available(), (n) => { throw new Error('down'); });
  await cmpTr('getRunMatchTokens/getTargetPlanId/getActiveProfileName', (i, C) => [C.getRunMatchTokens(), C.getTargetPlanId(), C.getActiveProfileName()]);
  await cmpTr('collectRunsFromPlan/findRunByTokens', (i, C) => [C.collectRunsFromPlan(PLAN), C.collectRunsFromPlan({}), C.findRunByTokens(PLAN, ['alpha', 'gctest']), C.findRunByTokens(PLAN, []), C.findRunByTokens(PLAN, ['zzz']), C.findRunByTokens(PLAN_MULTI, ['alpha', 'gctest'])]);
  await cmpTr('filterCaseIdsByProfile/getAllQualifiedCaseIds', (i, C) => [C.filterCaseIdsByProfile(CASES, { automated: true, tags_contain: 'TEST', type_ids: [13] }), C.filterCaseIdsByProfile(CASES, {}), C.getAllQualifiedCaseIds(CASES)]);
  await cmpTr('getSuiteCases paginated', (i, C) => C.getSuiteCases(5, 7), (n, a) => (n === 'getCases' ? { body: a[1].offset ? { cases: [{ id: 9 }], size: 1 } : { cases: CASES, size: 4, _links: { next: 'x' } } } : { body: {} }));
  await cmpTr('getPlanOrUndefined ok/err', async (i, C) => [await C.getPlanOrUndefined(99)]);
  await cmpTr('getPlanOrUndefined error', async (i, C) => [await C.getPlanOrUndefined(99)], (n) => { throw new Error('nf'); });
  // addResult sequences
  const seqs = {
    'pass-then-fail': [{}, { err: fe('x') }],
    'fail-then-pass': [{ err: fe('x') }, {}],
    'skip-then-pass': [{ pending: true }, {}],
    'pass-then-skip': [{}, { pending: true }],
    'fail-then-skip': [{ err: fe('x') }, { pending: true }],
    'skip-then-fail': [{ pending: true }, { err: fe('x') }],
    'skip+reason': [{ pending: true, ctx: { skipReason: 'Blocked by ABC-123 and X-9' } }],
    'multi ids': [{ testRailIds: ['C101', 'C102'] }],
    'no ids': [{ testRailIds: [], title: 'none' }],
    'nan id': [{ testRailIds: ['C101'], title: 'z' }]
  };
  for (const [n, seq] of Object.entries(seqs)) {
    await cmpTr(`addResult ${n}`, (i) => { seq.forEach(o => i.addResult(t(o))); return i.results; });
  }
  await cmpTr('addResult runVersion', (i) => { i.addResult(t({}), '9.9.9'); return i.results; });
  await cmpTr('addResult runVersion fail+skip', (i) => { i.addResult(t({ err: fe('x') }), '9.9.9'); i.addResult(t({ pending: true, testRailIds: ['C102'] }), '8.8.8'); return i.results; });
  // buildResult
  await cmpTr('buildResult variants', (i, C) => [C.buildResult(t({}), '101'), C.buildResult(t({ err: fe('E') }), '101'), C.buildResult(t({ pending: true, ctx: { skipReason: 'see ABC-1, DEF-22' } }), '101'), C.buildResult(t({ pending: true }), '101')]);
  // buildResultComment variants
  const err = Object.assign(fe('failed'), { response: { status: 500, body: { t: 'secret', token: 'abcdefghijklmnop' } } });
  const err2 = fe('plain failure');
  const variants = [
    ['bare', {}, []],
    ['err response', { err }, []],
    ['err plain', { err: err2 }, []],
    ['context string', { context: 'ctx text', duration: 12 }, ['context']],
    ['context array', { context: ['a', { title: 'T', value: 'V' }] }, ['context']],
    ['context object', { context: { title: 'T', value: { v: 1 } } }, ['context']],
    ['logs', { logs: ['l1', 'l2'] }, ['logs']],
    ['logs string', { logs: 'text' }, ['logs']],
    ['response', { response: { status: 200, body: 'b' }, duration: 5 }, ['response']],
    ['capturedDataObjects', { capturedDataObjects: [{ title: 'D', value: { a: 1 } }] }, ['capturedDataObjects']],
    ['capturedDataObjects obj', { capturedDataObjects: { k: 'v' } }, ['capturedDataObjects']],
    ['all+err', { context: 'c', logs: ['l'], response: { s: 1 }, capturedDataObjects: [{ title: 'D', value: 1 }], err: err2 }, ['context', 'logs', 'response', 'capturedDataObjects']]
  ];
  const newly = NEWLY_RENDERED[MOD];
  for (const [n, o, fields] of variants) {
    const intended = fields.some(f => newly.includes(f));
    await cmpTr(`buildResultComment ${n}`, (i, C) => C.buildResultComment(t(o), '101'), undefined, intended);
  }
  // uploadResults (legacy run_id path)
  const fill = (i) => {
    i.addResult(t({ testRailIds: ['C103'], err: fe('x') }));
    i.addResult(t({ testRailIds: ['C101'] }));
    i.addResult(t({ testRailIds: ['C102'], pending: true }));
    i.addResult(t({ testRailIds: ['C999'] }));
  };
  await cmpTr('uploadResults legacy', async (i) => { fill(i); const r = await i.uploadResults(); return { r, results: i.results, counts: i.summaryCounts }; });
  await cmpTr('uploadResults no tests', async (i) => { fill(i); return i.uploadResults(); }, (n) => { throw new Error('gettests'); });
  await cmpTr('uploadResults none match', async (i) => { i.addResult(t({ testRailIds: ['C999'] })); return i.uploadResults(); });
  await cmpTr('uploadResults upload error', async (i) => { fill(i); await i.uploadResults(); return i.results; }, (n) => { if (n === 'addResultsForCases') throw new Error('rate'); return { body: { tests: [{ case_id: 101 }, { case_id: 102 }, { case_id: 103 }] } }; });
  await cmpTr('getTestrunTestIDs/getRunCaseIds', async (i) => [await i.getTestrunTestIDs(), await i.getRunCaseIds()]);
  await cmpTr('createTestRun', async (i) => { fill(i); await i.createTestRun(); return i.runId; });
  // plan resolution (target_plan_id set in scenarios other than base)
  const prevArgv = process.argv.slice();
  for (const [n, plan] of [['match', PLAN], ['multi', PLAN_MULTI], ['none', { ...PLAN, entries: [] }], ['empty plan', undefined]]) {
    await cmpTr(`resolveRunFromPlan ${n}`, async (i) => i.resolveRunFromPlan(), (nm) => { if (nm === 'getPlan') { if (!plan) throw new Error('nf'); return { body: plan }; } return { body: {} }; });
  }
  process.argv = [...prevArgv.slice(0, 2), '-f', '@smoke'];
  await cmpTr('getActiveProfileName -f @smoke', (i, C) => C.getActiveProfileName());
  await cmpTr('resolve + scopeRunToProfile (plan run)', async (i) => { const ok = await i.resolveRunFromPlan(); await i.scopeRunToProfile(); return ok; });
  await cmpTr('scopeRunToProfile standalone run', async (i) => { i.runId = 12; i.projectId = 3; i.suiteId = 4; await i.scopeRunToProfile(); });
  await cmpTr('scopeRunToProfile missing ids no-op', async (i) => { await i.scopeRunToProfile(); });
  await cmpTr('scopeRunToProfile api error', async (i) => { i.runId = 12; i.projectId = 3; i.suiteId = 4; await i.scopeRunToProfile(); }, (n) => { if (n === 'getCases') throw new Error('cases down'); return { body: {} }; });
  process.argv = [...prevArgv.slice(0, 2), '-f', '@regression'];
  await cmpTr('scopeRunToProfile regression', async (i) => { i.runId = 12; i.projectId = 3; i.suiteId = 4; i.planId = 99; i.entryId = 'e1'; await i.scopeRunToProfile(); });
  process.argv = [...prevArgv.slice(0, 2), '-f', '@nosuchprofile'];
  await cmpTr('scopeRunToProfile unknown profile', async (i) => { i.runId = 12; i.projectId = 3; i.suiteId = 4; await i.scopeRunToProfile(); });
  process.argv = prevArgv;
  void fullPlan;
}

(async () => {
  const todo = SCEN === 'base' ? [utilsChecks, httpChecks, testrailChecks] : [testrailChecks];
  for (const f of todo) {
    try { await f(); } catch (e) { add('harness', f.name, false, { error: e.stack }); }
  }
  fs.writeFileSync(OUT, JSON.stringify(results));
  process.exit(0);
})();
