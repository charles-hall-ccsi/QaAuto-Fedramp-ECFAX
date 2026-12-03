# TestRail Auto-Upload Guide

Pass a TestRail **plan** id and the framework finds the run inside it that
matches your environment, scopes it to the right cases, then uploads results.

## Quick start

Add the plan id to `.env`:

```bash
# The number in the plan URL:
#   https://testrail.j2noc.com/index.php?/plans/view/31762
TESTRAIL=31762
```

Then run any suite as usual:

```bash
npm run smoke
npm run regression
```

After the run finishes, the framework will:

1. Confirm the plan exists.
2. List the runs inside the plan.
3. Pick the run whose name contains all of the match tokens for this
   environment (by default `Inbound` + the env label from `NODE_ENV`).
4. Scope that run to only the cases for the suite you ran.
5. Upload the results to that run.

If no run matches, it logs the available runs and skips the upload — it does
**not** create a new run or upload to the wrong one.

## How the run is selected

The run is chosen by matching **tokens** against each run name
(case-insensitive, all tokens must be present):

| Token source            | Default                              | Example   |
| ----------------------- | ------------------------------------ | --------- |
| Product (`run_product`) | `Inbound`                            | `Inbound` |
| Env label               | derived from `NODE_ENV`              | `GCDev`   |

So with `NODE_ENV=gcdev`, the tokens are `Inbound` + `GCDev`, which selects a run
named e.g. `FedRamp Inbound - GCDev - 1.85.1`.

Environment label mapping:

| `NODE_ENV`             | Label       |
| ---------------------- | ----------- |
| `gcdev`                | `GCDev`     |
| `gctest`               | `GCTest`    |
| `gcpreprod`, `preprod` | `GCPreProd` |
| `gcprod`, `prod`       | `GCProd`    |

Override with `TESTRAIL_RUN_MATCH=Inbound,GCDev` (explicit token list) or
`TESTRAIL_RUN_PRODUCT=Inbound` (product token only).

## Scoping the run to the suite profile

Before uploading, the framework restricts the matched run so it contains only
the TestRail cases relevant to the suite you ran (`-f @smoke`, `-f @regression`,
`-f @prod`). Each profile filters the suite's cases by three case fields:

| Field             | TestRail field                | smoke      | regression        | prod       |
| ----------------- | ----------------------------- | ---------- | ----------------- | ---------- |
| Automation Status | `custom_tc_automation_status` | Automated  | Automated         | Automated  |
| Tags (contains)   | `custom_tc_tags`              | `TEST`     | `TEST`            | `PROD`     |
| Type              | `type_id`                     | Smoke Test | Smoke, Regression | Smoke Test |

The matching case ids are written to the run via `update_plan_entry`
(`include_all=false`).

By default scoping is **replace** (`scope_mode = replace`): the run is set to
exactly the cases for the suite you ran, so a smoke run contains only smoke
cases. Set `TESTRAIL_SCOPE_MODE=merge` to instead accumulate (each run adds its
profile's cases to what the run already has; in merge mode a pre-existing case
is kept only if it still qualifies under a configured profile, so non-Automated
leftovers are dropped). Set `TESTRAIL_SCOPE_RUN=false` to disable scoping
entirely.

Profiles and field mappings live in `config/default.js` under
`testrail.run_profiles` and `testrail.case_fields`.

## Credentials

```bash
TESTRAIL_CREDENTIALS_USR=<user>
TESTRAIL_CREDENTIALS_PSW=<password>
```

If the plan cannot be reached or does not exist, the upload is skipped and a
clear message is logged; the test run itself is unaffected.

## Relationship to the legacy flow

The previous behavior still works and takes over only when `TESTRAIL` is unset:

- `TESTRAIL_RUN_ID=<runId>` uploads directly to a specific run by number.
- `TESTRAIL_CREATE_TESTRUN=true` with `plan_id`/`suite_id` creates a new run.

When `TESTRAIL` (plan id) is set, the plan-based selection above is used.
