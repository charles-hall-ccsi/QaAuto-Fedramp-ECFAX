# Stage 2 report: shared layer (logger, db, errors, PDF/TIFF compare config)

No git, no live tests, `.env` untouched, source repos untouched. Out-of-scope files (http.js, utils.js, testrail.js, common_libs/index.js, config, tests) were not edited.

## New files in `shared/`
- `logger.js`
- `db.js` (exports `createDb(options)` and `POOL_TUNING`)
- `errors/index.js`, `errors/error-handler.js`, `errors/framework-errors.js`, `errors/metrics.js`
- `comparePdfDefaultConfig.js`, `compareTiffDefaultConfig.js`

## 1. Logger
- Moved: pino 8 + pino-pretty transport into `shared/logger.js`.
- Re-exports (`module.exports = require('../../shared/logger')`): `helpers/logger.js` in ACS, EAPI, INBOUND, IRIS, NOTIFICATION, USAGE.
- Difference: ACS lacked `errorLikeObjectKeys: ['err','error']`; the other five had it. Chose the union (set for all). Effect: ACS now pretty-prints `err`/`error` properties as error objects (stack formatting). Nothing else changes. Open for the user if ACS output must stay byte-identical.
- Side effect: all helpers in one process share a single logger/transport instance.

## 2. DB
- Moved: one `createDb({ certPath, pool, wrapErrors })` factory in `shared/db.js` holding the guarded cert read, pool creation from `config.get('db.*')`, `pool.on('error')` logging, query with error logging and param redaction (`'***'`), and `isAccessible()`. Returns `{ query, isAccessible }`.
- Re-exports (thin, call `createDb` with the module's cert path `path.resolve(__dirname, '../certs/us-gov-west-1-bundle.pem')`, same as before, so it does not depend on cwd): `ACS/helpers/db.js` (adds `pool: POOL_TUNING`), `IRIS/helpers/db.js`, `INBOUND/helpers/db.js`, `NOTIFICATION/helpers/db.js` (adds `wrapErrors: true`). USAGE untouched (no db).
- Differences and resolution (module profile kept via options so callers see no change):
  - Pool tuning (max 20, idle 30000, connect timeout 2000): ACS only, kept ACS-only. Applying it to the others would add a 2 s connection timeout; not done.
  - Error wrapping (`Database query failed: ...`) and empty-query-text validation: NOTIFICATION only (`wrapErrors: true`). Others rethrow the original error unchanged.
  - Superset applied to all: guarded cert read (missing/unreadable cert now logs and falls back to no SSL instead of crashing at load in ACS/IRIS/INBOUND), pool error logging, query error logging with redacted params (IRIS/INBOUND previously logged nothing), and `isAccessible()` exported (extra export for IRIS/INBOUND/NOTIFICATION).
  - IRIS/INBOUND used `return client.query(...)` without `await` inside try/finally, so the client was released before the query finished. Shared code awaits it. Results are the same; this fixes an early release.
  - Pool error log shape: `{ error: err.message }` (NOTIFICATION form); ACS previously passed the err object. Log text only.
  - Query-failure log for ACS changed from `'Database query error:'` + error to the NOTIFICATION shape. Log text only.

## 3. Error classes
- Moved verbatim: IRIS `error-handler.js` -> `shared/errors/error-handler.js`; USAGE `errors.js` -> `shared/errors/framework-errors.js`; USAGE `metrics.js` -> `shared/errors/metrics.js`. Only change: `require('./logger')` -> `require('../logger')`.
- `shared/errors/index.js` exposes `{ errorHandler, frameworkErrors, ErrorMetrics }`.
- Re-exports: `IRIS/helpers/error-handler.js` (-> `errorHandler`), `USAGE/helpers/errors.js` (-> `frameworkErrors`), `USAGE/helpers/metrics.js` (-> `ErrorMetrics`). All existing exports and constructor signatures are kept, so IRIS http.js/utils.js and USAGE http.js are unchanged and still resolve.
- NOT merged (open decision): the two families reuse names with incompatible signatures.
  - `ValidationError`: IRIS `(message, expected, actual, context)` vs USAGE `(message, field, originalError, context)`.
  - `TimeoutError`: IRIS `(message, duration, context)` vs USAGE `(message, timeoutMs, originalError, context)`.
  - `ConfigurationError`: IRIS `(message, missingConfig, context)` vs USAGE `(message, originalError, context)`.
  - Different bases (`TestError` vs `TestFrameworkError` with `code`, `toJSON`, metrics recording) and different helper sets (IRIS function helpers vs USAGE static `ErrorHandler`). Merging would change `instanceof` and argument handling for existing callers, so both families stay available from `shared/errors`.
- `ErrorMetrics` is a singleton on the class; USAGE `metrics.js` and `framework-errors.js` now both resolve to the shared class, so there is still exactly one instance.
- Lint: the moved code carries its original airbnb-base errors (max-classes-per-file, no-plusplus, no-underscore-dangle, global-require, etc.; 28 in `shared/errors/framework-errors.js` and `metrics.js`). Not rewritten, since "verbatim move" was safer. The `shared/logger.js`, `shared/db.js`, compare configs, `shared/errors/index.js`/`error-handler.js` and all thin re-export files lint clean. These errors are counted in the existing known set, not new code.

## 4. PDF/TIFF compare config
- Equivalence check (fc + hash):
  - `compareTiffDefaultConfig.js`: identical in IRIS and INBOUND.
  - `comparePdfDefaultConfig.js`: differ in two ways. (a) INBOUND has `settings.matchPageCount: true`, IRIS does not. (b) Whitespace only in template strings (`${process.cwd()  }` vs `${process.cwd()}`); same value.
- Resolution: `shared/comparePdfDefaultConfig.js` holds the IRIS version (no `matchPageCount`). `INBOUND/comparePdfDefaultConfig.js` spreads it and adds `settings.matchPageCount: true`, so both modules keep their exact previous values. Making `matchPageCount` true for IRIS would make IRIS PDF comparisons fail on page-count mismatch, so I did not. The user may decide whether IRIS should adopt it.
- Re-exports: `IRIS/comparePdfDefaultConfig.js`, `IRIS/compareTiffDefaultConfig.js`, `INBOUND/compareTiffDefaultConfig.js` (pure re-export); `INBOUND/comparePdfDefaultConfig.js` (extends shared). Paths still use `process.cwd()` evaluated at load. `common_libs/index.js` was not edited; its requires still resolve and export the same names.

## Checks run (all offline)
- `npm run syntax-check`: `565/565 files OK` (includes `shared/`).
- `npm run dry-run:offline`: `dry-run: 6/6 modules loaded cleanly`.
- Throwaway script (in `%TEMP%`, deleted; not in repo), run per module with cwd = module folder, `NODE_CONFIG` injecting fake `db.*`, `NODE_ENV=gctest`:
  - All 6: helper logger is the shared instance, info/warn/error/debug exist, a line was written. PASS.
  - ACS, IRIS, INBOUND, NOTIFICATION: `helpers/db.js` loads without connecting, exports `query` and `isAccessible`. NOTIFICATION: `query('')` rejects with `Database query failed: Query text is required`; missing cert logged a warning and fell back to no SSL (NOTIFICATION has no cert on disk). PASS.
  - IRIS: all 12 `error-handler` exports present; `APIError` keeps `response.status`; `handleError` logs; `validateConfig` throws `ConfigurationError`; `withTimeout` rejects with `TimeoutError`; `retryWithBackoff` returns result. PASS.
  - USAGE: all 10 `errors` exports; `ApiError('x',404).code === 'API_ERROR_404'`; `toJSON` works; construction records in the `ErrorMetrics` singleton; `ErrorHandler.handleApiRequest` wraps status 503; `handleAwsOperation` succeeds. PASS.
  - IRIS/INBOUND: PDF/TIFF configs load, paths start with `process.cwd()`, INBOUND `matchPageCount === true`, IRIS undefined, `common_libs` still exposes `compareTiffDefaultConfig`. PASS.
- Lint on shared/ and re-export files: no new errors apart from the moved-verbatim errors listed in item 3.
- Not run: any live test suite, `db.query` against a real database, a real cert read (ACS cert exists; load path exercised only for existence, not a connection).
- Environment note: the shell's `node -v` is v16.9.1, while the project targets Node 20 (`.nvmrc`, engines). All checks passed under 16.9.1; the AWS SDK also warns about it.

## Open points
1. ACS logger now includes `errorLikeObjectKeys` (union). Confirm acceptable.
2. DB profiles: pool tuning (ACS only) and error wrapping/validation (NOTIFICATION only) are still per-module options. Decide whether to standardize (adds 2 s connect timeout and max 20 to the others; changes error messages for IRIS/INBOUND/ACS callers if wrapping is applied).
3. Error families: unify only after http.js unification. Likely path: keep the USAGE family (code, toJSON, metrics) as the base, give IRIS a compatibility layer for `APIError(message, response, context)` and positional `ValidationError/TimeoutError/ConfigurationError`, then convert IRIS callers. Needs a decision on which signature wins for the three same-named classes.
4. `matchPageCount` for IRIS PDF compare (see item 4).
5. Risks for the next pass (http.js, utils.js, testrail.js):
   - IRIS http.js `APIError` and USAGE http.js `ApiError`/`ErrorMetrics.recordApiCall` are called with different arguments; a unified http.js must pick one error model first (point 3).
   - The six http.js/utils.js/testrail.js copies likely differ by auth, headers, retry, and logging; diff them before merging, as the logger/db copies had hidden differences.
   - Per-module `authentication.js`/`endpoint.js` couple into http.js; the shared version needs injection points.
   - Tests resolve helpers via module-relative requires and `process.cwd()`; shared code must keep resolving data paths from `process.cwd()`, not `__dirname`.
   - Singleton state (`ErrorMetrics`, logger) is now process-wide per module run; fine because each module runs in its own mocha process.
