# Stage 2 review

Verdict: APPROVED. No blockers.

Evidence:
- Logger: all six helpers/logger.js are one-line re-exports of shared/logger.js. The union option (errorLikeObjectKeys for ACS) only changes how ACS pretty-prints err/error properties, and the report discloses it.
- DB: I compared each helpers/db.js against the source repos (ACS, IRIS, Inbound, NotificationServices). Each module keeps its profile through options. ACS keeps pool tuning, NOTIFICATION keeps the `Database query failed:` wrapping and empty-text check, and IRIS/INBOUND rethrow the original error. Every module exports `query`, and `isAccessible` is added where it was missing. Cert path is still module-relative. The original code used `__dirname`, and the re-exports keep that, so the resolved path is unchanged. USAGE has no db. The guarded cert read only turns a load-time crash into a warning plus no SSL. Awaiting `client.query` before release fixes an early release in IRIS/INBOUND and gives the same results.
- Errors: framework-errors.js is byte-identical to the source USAGE errors.js (fc). The three thin re-exports expose the same objects, and only the logger require was repointed. The two families stay separate because ValidationError, TimeoutError and ConfigurationError have incompatible signatures. That matches the task's fallback, and the open decision is reported.
- Compare configs: the TIFF configs were identical. The PDF configs differ by `matchPageCount` (INBOUND only) and by whitespace. The shared file holds the IRIS version and INBOUND layers `matchPageCount: true` on top, so both modules keep their values. `process.cwd()` is still used for paths. common_libs/index.js is untouched.
- syntax-check globs `shared`, and the recorded result is 565/565 OK. The dry-run is 6/6 and the offline behavior checks passed, as recorded in stage2-report.md.
- Lint: I spot-checked eslint on shared/ and the re-exports. The only errors are 28 in shared/errors/framework-errors.js and metrics.js. These come from the verbatim move of USAGE code that already had them, so they are not newly introduced. The logger, db, compare configs and re-exports are clean.

Non-blocking notes:
- The task text says the cert path resolves "via process.cwd()". The code uses `__dirname`, as the originals did. Both give the module folder, and `createDb` defaults to cwd when no certPath is passed.
- The 28 moved-verbatim lint errors will now count under shared/. Clean them up when the error families are unified.
- Checks ran on Node 16.9.1, while the project targets Node 20.
