# TestRail Auto-Upload Guide

Pass a TestRail **plan** id and the framework finds the run inside it that
matches your environment, then uploads results to that run.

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

1. Confirm the plan `31762` exists.
2. List the runs inside the plan.
3. Pick the run whose name contains all of the match tokens for this
   environment (by default `IRIS` + the env label from `NODE_ENV`).
4. Upload the results to that run (only for case IDs that belong to it).

If no run matches, it logs the available runs and skips the upload — it does
**not** create a new run or upload to the wrong one.

## Scoping the run to the suite profile

Before uploading, the framework restricts the matched run so it contains only
the TestRail cases relevant to the suite you ran. The suite is taken from the
mocha filter (`-f @smoke`, `-f @regression`, `-f @prod`).

Each profile filters the suite's cases by three TestRail case fields:

| Field             | TestRail field               | smoke        | regression      | prod         |
| ----------------- | ---------------------------- | ------------ | --------------- | ------------ |
| Automation Status | `custom_tc_automation_status`| Automated    | Automated       | Automated    |
| Tags (contains)   | `custom_tc_tags`             | `TEST`       | `TEST`          | `PROD`       |
| Type              | `type_id`                    | Smoke Test   | Smoke, Regression | Smoke Test |

The matching case ids are written to the run via `update_plan_entry`
(`include_all=false`). For example, running smoke against suite 189 adds the
~48 automated smoke cases to the run.

### Merge vs replace

By default scoping is **replace** (`scope_mode = replace`): the run is set to
exactly the cases for the suite you ran. So a smoke run leaves the run holding
only the smoke cases, and a regression run holds only the regression cases.

Set `scope_mode = merge` if you instead want runs to accumulate - each run adds
its profile's cases to whatever the run already contains. In merge mode a
pre-existing case is kept only if it still qualifies under a configured profile
(which requires Automation Status = Automated), so leftover non-Automated cases
from an "include all" run are dropped.

To instead overwrite the run with only the current profile's cases:

```bash
TESTRAIL_SCOPE_MODE=replace
```

To turn scoping off entirely and leave the run's case selection untouched:

```bash
TESTRAIL_SCOPE_RUN=false
```

Profiles and field mappings live in `config/default.js` under
`testrail.run_profiles` and `testrail.case_fields`.

## How the run is selected

The run is chosen by matching **tokens** against each run name
(case-insensitive, all tokens must be present):

| Token source            | Default                              | Example  |
| ----------------------- | ------------------------------------ | -------- |
| Product (`run_product`) | `IRIS`                               | `IRIS`   |
| Env label               | derived from `NODE_ENV`              | `GCDev`  |

So with `NODE_ENV=gcdev`, the tokens are `IRIS` + `GCDev`, which selects a run
named e.g. `FedRamp Send - IRIS - GCDev - 1.85.1`.

Environment label mapping:

| `NODE_ENV`             | Label       |
| ---------------------- | ----------- |
| `gcdev`                | `GCDev`     |
| `gctest`               | `GCTest`    |
| `gcpreprod`, `preprod` | `GCPreProd` |
| `gcprod`, `prod`       | `GCProd`    |

### Overriding the match

To match on a custom set of tokens, set `TESTRAIL_RUN_MATCH` (comma-separated).
All listed tokens must appear in the run name:

```bash
TESTRAIL_RUN_MATCH=IRIS,GCDev
```

To change only the product token, set `TESTRAIL_RUN_PRODUCT`:

```bash
TESTRAIL_RUN_PRODUCT=IRIS
```

## Variables

| Variable               | Required | Purpose                                                             |
| ---------------------- | -------- | ------------------------------------------------------------------- |
| `TESTRAIL`             | yes      | Plan id to search. Enables this flow when set.                      |
| `TESTRAIL_RUN_MATCH`   | no       | Comma-separated tokens the run name must contain (overrides default).|
| `TESTRAIL_RUN_PRODUCT` | no       | Product token used in the default match. Default `IRIS`.            |

## Credentials

TestRail credentials come from the existing variables:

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
