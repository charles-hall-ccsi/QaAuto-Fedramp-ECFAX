# Sync modules report

Source repos were read only. The monorepo has no git, so this report is the record. Comparison was by content (line endings ignored) on the file system as it is, excluding node_modules, .git, reports, ivalice_out, package-lock.json and the intentionally deleted tooling files.

## ACS

Uncommitted in source working tree: helpers/apis/Identity/1.1/validation_schema/keys.rotate/POST.js, test/Identity/1.1/authState/GET.js, test/Identity/1.1/keys.rotate/POST.js

**Added:**
  - docs/TESTRAIL_UPLOAD_GUIDE.md
  - helpers/apis/Identity/1.1/setupHelpers.js

**Updated (copied from source):**
  - config/default.js
  - config/gcdev.js
  - config/gcpreprod.js
  - helpers/apis/Identity/1.1/index.js
  - helpers/apis/Identity/1.1/sessionToken.js
  - helpers/apis/Identity/1.1/validation_schema/keys.rotate/POST.js
  - helpers/testrail.js
  - helpers/utils.js
  - package.json
  - test/ACS/1.1/accounts.{account_id}/PATCH.js
  - test/ACS/1.1/accounts.{account_id}.services.{account_service_id}.attributes/PATCH.js
  - test/ACS/1.1/faxnumbers/GET.js
  - test/AUDIT_LOGS/1.1/AuditLogs.js
  - test/globalHooks.js
  - test/Identity/1.1/authState/GET.js
  - test/Identity/1.1/credentials/GET.js
  - test/Identity/1.1/credentials/PATCH.js
  - test/Identity/1.1/credentials/POST.js
  - test/Identity/1.1/keys/GET.js
  - test/Identity/1.1/keys.generate/POST.js
  - test/Identity/1.1/keys.rotate/POST.js
  - test/Identity/1.1/keys.{key_id}/GET.js
  - test/Identity/1.1/keys.{key_id}.deactivate/POST.js
  - test/Identity/1.1/keys.{key_id}.reactivate/POST.js
  - test/Identity/1.1/login.jwt/POST.js
  - test/Identity/1.1/passwordalgorithms/GET.js
  - test/Identity/1.1/principals/POST.js
  - test/Identity/1.1/principals.{principal_id}/GET.js
  - test/Identity/1.1/principals.{principal_id}/PATCH.js
  - test/Identity/1.1/principals.{principal_id}.roles/PUT.js
  - test/Identity/1.1/services.mint_user_token/POST.js
  - test/Identity/1.1/tenants.{tenant_id}.passwordalgorithms/GET.js
  - test/SCIM/1.1/scim.v2.Accounts.{id}/PATCH.js
  - test/SCIM/1.1/scim.v2.Users.{id}/DELETE.js
  - test/SCIM/1.1/scim.v2.Users.{id}/GET.js
  - test/SCIM/1.1/scim.v2.Users.{id}/PATCH.js
  - test/SCIM/1.1/scim.v2.Users.{id}/PUT.js

## EAPI

Uncommitted in source working tree: none

**Added:**
  - helpers/test_files/stitch/stitch.pdf

**Updated (copied from source):**
  - config/gcpreprod.js
  - config/gcprod.js
  - config/gctest.js
  - helpers/authentication.js
  - package.json
  - schemas/auditLog.js
  - test/coverpage/create_coverpage.js
  - test/fax-services/audit_logs/AuditLogs.js
  - test/fax-services/e2e/e2e_json.js
  - test/fax-services/e2e/e2e_multipart.js
  - test/fax-services/faxes/POST.js
  - test/fax-services/faxes.received/GET.js
  - test/fax-services/faxes.{fax_id}.metadata/GET.js
  - test/fax-services/faxes2/POST_json.js
  - test/fax-services/token/POST_eAPI.js

## INBOUND

Uncommitted in source working tree: test/INBOUND/01_END_TO_END_FLOW.js, CUSTOM_TSID.js, INACTIVE_SUBSCRIPTION.js, SEND_MultipleFileFormats.js, SEND_PDF.js, SEND_TIFF.js (all under test/INBOUND; CUSTOM_TSID is unstaged, the others staged but not committed)

**Added:**
  - common/datasource/pdfData/baselinePdfs/Baseline_Sendfile_PDF_005Pages.pdf

**Updated (copied from source):**
  - config/default.js
  - helpers/apis/IRIS.js
  - helpers/datasources/ACTUAL/MultiFormat/Actual_Sendfile_DOCX_Format.tiff
  - helpers/datasources/ACTUAL/MultiFormat/Actual_Sendfile_DOCX_Format_0.jpg
  - helpers/datasources/ACTUAL/MultiFormat/Actual_Sendfile_DOCX_Format_1.jpg
  - helpers/datasources/DIFFERENCE/MultiFormat/DIFF_Sendfile_DOCX_Format_0.png
  - helpers/utils.js
  - package.json
  - test/globalHooks.js
  - test/INBOUND/01_END_TO_END_FLOW.js
  - test/INBOUND/CUSTOM_CALLER_ID.js
  - test/INBOUND/CUSTOM_COVERPAGE.js
  - test/INBOUND/CUSTOM_TSID.js
  - test/INBOUND/INACTIVE_SUBSCRIPTION.js
  - test/INBOUND/SEND_MultipleFileFormats.js
  - test/INBOUND/SEND_PDF.js
  - test/INBOUND/SEND_TIFF.js
  - test/INBOUND/UNASSIGNED_DID.js

## IRIS

Uncommitted in source working tree: none

**Added:**
  - docs/CHANGELOG.md
  - docs/PERFORMANCE_SMOKE_PROD.md
  - docs/POLLING_DEBUG.md
  - docs/QUICKSTART.md
  - docs/STATUS.md
  - docs/TESTRAIL_UPLOAD_GUIDE.md
  - docs/TIMEOUT_UPDATE.md

**Updated (copied from source):**
  - config/default.js
  - config/gcpreprod.js
  - config/gcprod.js
  - helpers/testrail.js
  - helpers/utils.js
  - package.json
  - test/globalHooks.js
  - test/IRIS/IRISSEND.js

## NOTIFICATION

Uncommitted in source working tree: 15 files: config/gcdev.js, config/gctest.js, helpers/apis/ACS.js, helpers/utils.js, package.json, test/globalHooks.js and 9 files under test/NOTIFICATIONSERVICES

**Added:**
  - none

**Updated (copied from source):**
  - config/gcdev.js
  - config/gctest.js
  - helpers/apis/ACS.js
  - helpers/utils.js
  - package.json
  - test/globalHooks.js
  - test/NOTIFICATIONSERVICES/01_IRIS_INBOUND_OUTBOUND.js
  - test/NOTIFICATIONSERVICES/EMAIL0_WEBHOOK0.js
  - test/NOTIFICATIONSERVICES/FAILED_FAXES.js
  - test/NOTIFICATIONSERVICES/FAILED_FAX_E07.js
  - test/NOTIFICATIONSERVICES/INBOUND_SUBSCRIPTION_INACTIVE.js
  - test/NOTIFICATIONSERVICES/multiple_dids_at_once.js
  - test/NOTIFICATIONSERVICES/MULTI_FILEATTACH.js
  - test/NOTIFICATIONSERVICES/NOTIFICATIONS_API.js
  - test/NOTIFICATIONSERVICES/principal_notification_disabled.js
  - test/NOTIFICATIONSERVICES/send_empty_faxes.js

## USAGE

Uncommitted in source working tree: none

**Added:**
  - none

**Updated (copied from source):**
  - config/default.js
  - config/gcdev.js
  - config/gcpreprod.js
  - helpers/apis/tokenAPI.js
  - helpers/testrail.js
  - package.json
  - test/globalHooks.js
  - test/Report/reports.js
  - test/Report/reportusagesummary.js
  - test/USAGE/usagesummary.js

### Per-module extras

- **EAPI** merged: helpers/logger.js not touched. Source still uses `prettyPrint`, so the monorepo `transport` version was kept.
- **EAPI** deleted (safe): helpers/test_files/stitch/stitch1..25 .pdf/.tif (50 files). Source commit 04b7007 removed them (stitch1.pdf was renamed to stitch.pdf). Each monorepo copy hash-matched the pre-removal source blob, so none were modified here. No code references them.
- **INBOUND** merged: helpers/logger.js kept as the transport version (source still `prettyPrint`). The file common/datasource/pdfData/baselinePdfs/Baseline_Sendfile_PDF_005Pages.PDF was renamed to `.pdf` to match the source case-rename.
- **IRIS** merged: helpers/logger.js kept as transport version (source still `prettyPrint`).
- **IRIS** deleted (safe): root-level CHANGELOG.md, PERFORMANCE_SMOKE_PROD.md, POLLING_DEBUG.md, QUICKSTART.md, STATUS.md, TIMEOUT_UPDATE.md. The source moved these to docs/ and the monorepo copies were byte-identical to the moved files.
- **USAGE** merged: helpers/logger.js kept as transport version (source still `prettyPrint`).
- **ACS, NOTIFICATION**: no logger.js in scope.
- Other monorepo-side edits found: none. Every differing file was older in the monorepo than in the source; only the four logger.js files were newer, or differed only through the intentional rewrite.
- Module package.json files were refreshed from source for provenance. The previous module copies were overwritten, so a before/after diff of them is not available. The root package.json is unaffected.

## Flagged, not applied

- IRIS monorepo-only files with no counterpart in the source (kept): FINAL_STATUS.md, FRAMEWORK_REVIEW.md, HOTFIX_TIMEOUT.md, IMPROVEMENTS_SUMMARY.md, MIGRATION_COMPLETE.md. They look like migration notes written in the monorepo.
- Not copied because they are source-repo meta, not test code:
  - ACS: .agents/tasks/gctest-algo-403/review.json and review.md
  - EAPI: .agents/tasks/e2e-json-callerid-investigation.md
  - IRIS: .kiro/ (agents, skills, steering; 14 files)
  - USAGE: .github/workflows/*.yml (5 files; CI for the old standalone repo)
- Not copied: IRIS `ResultUploadToTestrailNodeJS/` (15 files). It is a separate tool with its own old dependency set (oracledb, pino 5, mocha 8, jest) and its own package-lock.json and tooling files. Copying it would pull those files into syntax-check and lint. See open decision 2.
- No source file deletions or renames were left unapplied other than the above.

## Root package.json

No changes, and `npm install` was not run. Reasons:
- Source package.json commits since the copy (ACS 6942346, EAPI 46d6a3d and a86d1cd, IRIS a66b50e and f2dcc6e, NOTIFICATION c024988, USAGE a6b0441, bcbc9fa and cd235ff, INBOUND 82f45cd and ad4eefa) only bumped `version` or removed the `qaauto-*@file:` self-references. USAGE cd235ff also changed publishConfig.registry to ccsi-npm. NOTIFICATION's uncommitted package.json change is version 5.0.6 to 5.0.7.
- No test scripts were added or changed.
- A scan of every `require`/`import` in the six modules and scripts found no package missing from the root dependencies.

## Open decisions

1. **INBOUND dependency bumps (commit 85f02f5, 2026-11-23) conflict with the shared root set.** Source now has `mocha ^11.7.5` (root 10.2.0, shared by all modules), `canvas ^3.2.3` (root 2.11.2) and `sharp ^0.33.5` (root 0.31.3). Nothing was changed. Choices: keep root pins (INBOUND runs on mocha 10, canvas 2, sharp 0.31 as before), or bump root for all modules and re-verify the others. canvas 3 and sharp 0.33 use different prebuilt binaries, so this needs a real INBOUND run to confirm.
2. **Whether to bring in IRIS `ResultUploadToTestrailNodeJS/`, `.kiro/`, USAGE `.github/`, and the `.agents` notes.** They were left out as non-test files. Say if any should be copied.
3. **IRIS monorepo-only notes** (FINAL_STATUS.md and four others listed above): keep, move to docs/, or remove.
4. **Pre-existing, not new:** several source manifests pin versions that differ from root (for example IRIS `uuid ^13`, `dotenv ^17`; many modules on pino 5, sinon 9). Root pins win by design. Not re-litigated here.

## Checks

- `npm run syntax-check`: 557/557 files OK.
- `npm run dry-run:offline`: ACS, EAPI, INBOUND, IRIS, NOTIFICATION, USAGE all loaded; "6/6 modules loaded cleanly", exit code 0.
- Source vs module content comparison, run after the sync: the only remaining differences are the four logger.js files (intentional), the not-copied meta and tool folders above, and the IRIS monorepo-only notes. The remaining INBOUND `.PDF` name difference was fixed.
- `npm run lint` was not run (known pre-existing failures). No live suites were run.
