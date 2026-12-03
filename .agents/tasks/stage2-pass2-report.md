# Stage 2, pass 2 report: http.js, utils.js, testrail.js moved to shared/

Root: `C:\Github\QaAuto-Fedramp-ECFAX`. No git. Originals of all 18 helpers are in `.agents/tasks/stage2-pass2/backup/<MODULE>/helpers/`. Each helper is now a thin wrapper over a factory in `shared/`. Every module keeps its current behavior through profile options; see "Remaining differences from the originals" (none).

## Summary

- `shared/utils.js` (`createUtils(profile)`), `shared/http/{index,error-strategies,agent-manager}.js` (`createHttp(profile)`, `HttpAgentManager`) and `shared/testrail.js` (`createTestRailHelper(profile)`) hold the code that was duplicated six times.
- The 18 `helpers/{utils,http,testrail}.js` files are wrappers. Module-only functions stay in the wrapper, copied verbatim.
- Offline differential harness: 1848 checks (original loaded from backup vs new wrapper, per module), 0 differences and no "intended difference" category. `npm run syntax-check` 570/570 OK. `npm run dry-run:offline` 6/6 modules loaded cleanly.
- Nothing was run live. No test, config, `.env` or `common_libs/index.js` file was edited. The two error-class families in `shared/errors` are not merged.

## What moved, per helper

### utils.js (`shared/utils.js`, 354 lines)
Core functions come from the factory: `waitUntil, randomCase, obfuscateSensitiveData, logObject, sleep, generateBase64StringOfSize, generateBase64StringWithPagesCount, parseUrlencodedToObject, getJsonFromString, skip, getFullTestTitle, isTrue, multipleTimesExecute, randomInt, replacer, objectKeysToLowerCase`, plus `createDateUuidHelpers({ async })` for `createBoundDateTime, generateUuid, unixTimeGenerator`.

| Profile option | ACS | EAPI | INBOUND | IRIS | NOTIFICATION | USAGE |
|---|---|---|---|---|---|---|
| `defaultErrorMessages` | 2 (incl. security token expired) | 2 | 1 | 1 | 1 | 1 |
| `waitUntilStyle` | timer | loop | timer | timer | timer | timer |
| `replacer.arrayLimit` | 10 | 10 | 5 | 5 | 5 | 5 |
| `replacer.base64` | simple | sizeAware | simple | simple | simple | simple |
| `safeSerialize` (try/catch in `obfuscateSensitiveData`, `logObject`) | no | yes | no | no | no | no |
| `pagesCountStyle` | bytes | newlines | bytes | bytes | bytes | bytes |
| `isTrue` | strict | strict | strict | extended (`true/yes/1`) | strict | strict |
| `randomIntStyle` | n/a | ceilMin | plain | n/a | plain | plain |
| date/uuid helpers | n/a | n/a | async | n/a | sync (UTC) | async |

Module-only code kept in the wrapper: ACS `hasAwsAccess, skipIfNoAws` (non-ASCII bytes of the message verified identical); EAPI `skipUnless100MB`; INBOUND `sharpTiffToPng, tiffCompare, waitForJobCompletion, waitForLog, waitForAPIResponse, consoleWait`; IRIS `logHeader, waitForJobCompletion, waitForJobCondition, waitForAPIResponse, consoleWait, retryWithBackoff` (from `./error-handler`); NOTIFICATION `pollJobStatus, pollOpenSearchLogs`.


Correction to the task notes: EAPI has no `pollJobStatus` or `waitForLog`. `INBOUND` and `NOTIFICATION` do. The date/uuid helpers are not identical across INBOUND/USAGE (async, local time via moment) and NOTIFICATION (sync, UTC), so the option reproduces both.

### http.js (`shared/http/`, 186 + 126 + 49 lines)
`createHttp` options: `logObject` (from the module's `./utils`), `getAgent`, `defaultTimeout` (120000 or 240000), `multipartStyle` (`attach` / `files`), `logsFlag`, `requestLogExtras`, `errorStrategy` (`raw`, `rawResponse`, `eapi`, `apiError`, `usage`), `metrics`, `tokens` (`requestToken: 'headersFirst' | 'typeFirst'`, `requestEAPIToken: true`).

| | ACS | INBOUND | IRIS | EAPI | NOTIFICATION | USAGE |
|---|---|---|---|---|---|---|
| timeout default | 120000 | 120000 | 120000 | 120000 | 240000 | 240000 |
| multipart | attach | attach | attach | files | files | files |
| honors `logs` flag | yes | yes | yes | no (always logs) | no | no |
| error strategy | raw | raw | apiError (`errorHandler.APIError`) | eapi (details log, `rawResponse`, `time`) | rawResponse | usage (`frameworkErrors.ApiError`, `ErrorMetrics`) |
| agent | one `https.Agent({family:4})` per module | same | same | same | same | lazy `HttpAgentManager` singleton |
| tokens | none | none | none | `requestToken` (headers first), `requestEAPIToken` | `requestToken` (type first) | `requestToken` (type first) |

`globalAgent.bootstrap()` runs once at load of `shared/http/index.js`. `HttpAgentManager` moved verbatim from USAGE to `shared/http/agent-manager.js`; the USAGE wrapper re-exports it.
Note for readers of the wrapper code: `request()` now has one superset parameter list (`files` and `attach` are both accepted and the one that does not match the module's style is ignored). In the originals the other style's parameter was simply not read, so behavior is the same.

### testrail.js (`shared/testrail.js`, 628 lines)
Base is the EAPI file. `createTestRailHelper(profile)` returns the class; `testRailApi` is created at wrapper load from the module's config keys.

| Profile option | ACS | EAPI | INBOUND | IRIS | NOTIFICATION | USAGE |
|---|---|---|---|---|---|---|
| `configPaths` | literal keys | `config/constants` TESTRAIL | literal | literal | literal | literal |
| `runName` | FedRamp Account Configuration System (ACS) | FedRamp Enterprise API (eAPI) | **ACS name (leftover)** | **ACS name (leftover)** | ECFAX Notifications | ECFAX Usage |
| `dedup` | none | errorWins | none | errorAndSkipWins | errorWins | errorWins |
| `includeVersion` | yes | yes | no | no | yes | yes |
| `ignoreRunVersion` | yes | no | no | no | no | no |
| `scopeMergeTest` | notReplace | equalsMerge | notReplace | notReplace | equalsMerge | notReplace |
| `sortByStatusBeforeUpload` | no | no | yes | no | no | no |
| `clearResultsAfterUpload` | no | no | no | no | yes | yes |
| `trackSummaryCounts` | no | no | no | no | yes | no |
| `commentContextStyle` | structured | requestResponse | requestResponse | requestResponse | requestResponse | requestResponse |
| `commentSections` | context, logs, response, err | capturedDataObjects, response, err | context, err | capturedDataObjects, response, err | context, err | context, err |
| `envLabelGuard` | no | yes | no | no | no | no |
| `addResultLength` / `buildResultLength` | 1 / - | - | 1 / 2 | 1 / 2 | - | - |

Correction to the task notes: EAPI was not a testrail superset. All six files already had the plan-based code (`getTargetPlanId`, `resolveRunFromPlan`, `scopeRunToProfile` and so on), gated by `testrail.target_plan_id`.

## Remaining differences from the originals
None in behavior or export shape, as far as the offline harness covers (see "Behaviors NOT verified offline"). The reviews found five places where the first version of the shared code did not preserve current behavior. All five are now profile options or harness cases:
1. **TestRail comment sections.** Each wrapper passes `commentSections` with exactly what its module rendered before: ACS `context, logs, response, err` (still no `capturedDataObjects`); EAPI and IRIS `capturedDataObjects, response, err`; INBOUND, NOTIFICATION and USAGE `context, err`. The shared default is `capturedDataObjects, response, err` (the EAPI base). The union of all sections is exported as `ALL_COMMENT_SECTIONS` and is an opt-in: pass it in a wrapper to give a module the longer comments (for ACS this would add `capturedDataObjects`, set by about 271 ACS tests). No wrapper uses it.
2. **Function.length and run version.** `addResultLength: 1` (ACS, INBOUND, IRIS) and `buildResultLength: 2` (INBOUND, IRIS) restore the baseline lengths via `Object.defineProperty`. The shared methods declare `(currentTest, runVersion)` and `(test, testCaseId, runVersion)`. For INBOUND and IRIS `includeVersion` is false, so a version passed to `addResult` never reaches the result. For ACS the original `addResult(currentTest)` never forwarded a version, but `ACS/test/globalHooks.js:53` calls `addResult(this.currentTest, runVersion)`. The shared code would have started sending a version string with every ACS result. Iteration 2 added profile option `ignoreRunVersion: true` (ACS only): `addResult` passes `undefined` to `buildResult`, so ACS results carry no `version` key, as before. Static `buildResult(test, testCaseId, runVersion)` still honors its third argument in every module. My earlier statement that values were unchanged was wrong for ACS before this fix.
3. **getEnvLabel.** `envLabelGuard: true` only for EAPI (`config.has` guard). ACS, INBOUND, IRIS, NOTIFICATION and USAGE again call `config.get('testrail.env_label')` only when `NODE_ENV` is empty, so they throw as before when it is missing.
4. **Report wording.** The earlier "0 unexpected differences / nothing that could not be preserved" line counted 12 to 28 comment and arity cases per module as intended. Those cases are gone; the harness now has no "intended" category and treats any difference as a failure.
Not a difference, only flagged: INBOUND and IRIS still carry the ACS TestRail run name (copy-paste leftover in both originals, kept; comment in both wrappers).

## Export lists (before = after, taken from `baseline-exports.json`)

- utils: ACS 15 names, EAPI 14, INBOUND 23, IRIS 19, NOTIFICATION 19, USAGE 17. Names, `typeof` and `function.length` equal the baseline for all six.
- http: ACS/INBOUND/IRIS `request`; NOTIFICATION `request, requestToken`; EAPI `request, requestToken, requestEAPIToken`; USAGE `request, requestToken, HttpAgentManager`. Equal to baseline.
- testrail: class statics and prototype names equal to baseline in every module (`captureSummaryCounts` only in NOTIFICATION). Lengths equal the baseline (no exceptions). ACS `addResult` forwarding of `runVersion` is covered by the new harness cases (below).

## Offline verification results

Harness: `.agents/tasks/stage2-pass2/harness/` (`run-all.js` runs `module-check.js` once per module and scenario, cwd = module folder, `NODE_ENV=gctest`, `SKIP_HOOKS=1`, `NODE_CONFIG` set per scenario). Run it with `node C:\Github\QaAuto-Fedramp-ECFAX\.agents\tasks\stage2-pass2\harness\run-all.js` (about 1 minute). The originals are compiled from the backup under their original path with `Module.prototype._compile`; `superagent` and `testrail-api` are replaced with recording stubs (no network). The temp copy in `%TEMP%\stage2-pass2-harness` was deleted; the project copy is kept so the run can be repeated.

Checks passed (module: utils / http / testrail): ACS 70/23/204, EAPI 71/34/208, INBOUND 82/23/204, IRIS 73/23/204, NOTIFICATION 78/29/208, USAGE 76/30/208. Failures: 0. Intended: 0.

- utils: exports vs baseline; `obfuscateSensitiveData` (arrays of 6 and 11, token, access_token, authorization, content keys, payload and data over 2000, base64 under/over 1,000,000 chars, circular object: throws in all but EAPI), `isTrue` variants, pages count, `randomInt` fractional min, `parseUrlencodedToObject`, `getJsonFromString`, `getFullTestTitle`, `multipleTimesExecute`, `skip`, `objectKeysToLowerCase`, date/uuid shape and sync/async, `logObject` output, `waitUntil` (immediate, retry, timeout, missing credentials, security-token message stops immediately only in ACS/EAPI, custom and empty `unlessErrorMessages`), extras compared by source text, ACS `skipIfNoAws` bytes.
- http: 200 json, `logs:false` honored (ACS/INBOUND/IRIS) and ignored (others), xml type and responseType, requestTimeout, 500 with allowErrors true/false/undefined, `rawResponse`, timeout, error without status, multipart attach and files (with and without files/attach), `requestToken`, `requestEAPIToken`, EAPI error `time`, IRIS `APIError` fields, USAGE `ErrorMetrics` counters, `ApiError` fields, `HttpAgentManager` singleton and `destroyInstance`. Compared: return or thrown value (class, message, status, own fields), recorded superagent call sequence including agent options and timeout, and captured logger calls.
- testrail (four config scenarios per module: legacy `run_id`; plan with `replace`; plan with `merge`; plan with `scope_mode = weird`): `getTestCaseIds`, `available`, plan helpers, `addResult` dedup sequences (pass/fail/skip orders, skip reasons with defect ids, multiple ids, no ids), `buildResult`, `buildResultComment` (12 variants), `uploadResults` (INBOUND sort, NOTIFICATION/USAGE clearing, NOTIFICATION `summaryCounts`, no tests, upload error), `createTestRun` body per module, `resolveRunFromPlan` (match, several matches, none, plan not reachable), `scopeRunToProfile` (plan entry and standalone run, regression profile, unknown profile, API error, `notReplace` vs `equalsMerge` with a non-standard mode), constructor config keys.
- Harness-only adjustments to avoid false alarms: error `stack` text, timestamps, `time`/`duration` values and the singleton `totalErrors` counter are masked before comparison.
- `npm run syntax-check`: 570/570 files OK.
- `npm run dry-run:offline`: `dry-run: 6/6 modules loaded cleanly`.
- `npx eslint shared/utils.js shared/http shared/testrail.js` and the 18 wrappers: 0 errors in shared files and new wrapper code. Two hits remain in code moved verbatim: `INBOUND/helpers/utils.js:247` `no-promise-executor-return` (error) and `NOTIFICATION/helpers/utils.js:117` `no-constant-condition` (warning).
- Node used: v16.9.1 (project targets 20), as in pass 1.

## Behaviors NOT verified offline

- Live authentication and calls to the real services (every module's API, Cognito/AWS SSO token, OpenSearch).
- Real TLS and the proxy path through `global-agent`.
- Real TestRail API responses, rate limits and the real shape of paginated `get_cases`.
- Real keep-alive pooling under load in USAGE (`HttpAgentManager`).
- Full test suites and the mocha hooks in `globalHooks.js` (`SKIP_HOOKS=1` skips them in the dry run).

What a live run per module should confirm: run `npm run <module>:smoke` (acs, eapi, inbound, iris, notification, usage) once the AWS SSO token is valid, then check (1) the requests and responses appear in the log as before, (2) the results upload to the expected TestRail run with the usual comment (comments unchanged from before), (3) for USAGE, no socket errors under the normal parallel load, (4) for NOTIFICATION, the end-of-run summary still reports passed/failed/skipped.

## Open points (decisions for the user, none changed here)

- Error classes: `shared/errors` still has two families (`errorHandler.*` used by IRIS, `frameworkErrors.*` used by USAGE). Unifying them needs a decision on which signature wins for `ValidationError`, `TimeoutError`, `ConfigurationError`.
- Standardizing what is now a per-module option: default timeouts (120000 vs 240000), `isTrue` (IRIS accepts `yes`/`1`), array truncation (5 vs 10), the base64 size guard (EAPI only), `safeSerialize` (EAPI only), connection pooling (USAGE only), `logs` flag support (EAPI/NOTIFICATION/USAGE always log), comment fields.
- INBOUND and IRIS TestRail run name still "ACS". Decide the right names.
- Optional follow-ups, none applied: give ACS the `capturedDataObjects` comment section (`ALL_COMMENT_SECTIONS`), and give all modules the EAPI `config.has` guard in `getEnvLabel`.
- Remaining lint hits in verbatim-moved code in INBOUND and NOTIFICATION `utils.js`.

## Integration re-run (iteration 1)
No seams needed fixing. Re-ran from the project root: harness run-all.js 1860 checks, 0 failures; npm run syntax-check 570/570 files OK; npm run dry-run:offline 6/6 modules loaded cleanly (the shell reported exit code 1 only because of Node 16 AWS SDK warnings on stderr; the dry-run line itself reported success).

## Integration re-run (iteration 2, after review)
Fixed the four review findings (above). Re-ran: harness run-all.js 1848 checks, 0 failures (intended 0); `npm run syntax-check` 570/570 OK; `npm run dry-run:offline` 6/6 modules loaded cleanly (shell exit 1 only from Node 16 AWS SDK stderr warnings). Files changed: `shared/testrail.js`, the six `helpers/testrail.js` wrappers, harness `module-check.js` (removed the intended-difference allowances).

## Integration re-run (iteration 3, after second review)
Fixed the two review findings: ACS ignoreRunVersion option (shared/testrail.js, ACS/helpers/testrail.js) and this report (table rows, heading spacing, Function.length and remaining-differences text). Harness module-check.js now calls ddResult(t, '9.9.9') and a fail+skip pair with versions on every module (previously only on two-argument modules, which excluded ACS), comparing results with the original. Results: harness 
un-all.js 1884 checks, 0 failures (testrail 212 per module); 
pm run syntax-check 570/570 OK; 
pm run dry-run:offline 6/6 modules loaded cleanly (exit 0).
