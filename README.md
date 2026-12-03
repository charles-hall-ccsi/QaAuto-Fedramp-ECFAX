# QaAuto-Fedramp-ECFAX

Consolidated QA automation monorepo for the FedRamp eCFax platform. Six
previously separate Mocha integration-test suites now live side by side as
modules under one project, one dependency set, one `.env`, and one test runner.

| Module         | Source repo                          | Covers                                  |
| -------------- | ------------------------------------ | --------------------------------------- |
| `ACS`          | QaAuto-Fedramp-ACS                   | Account Config System, Identity, SCIM, Audit Logs |
| `EAPI`         | QaAuto-Fedramp-EnterpriseAPI         | Enterprise API (fax services, coverpage, address book) |
| `INBOUND`      | QaAuto-Fedramp-Inbound               | Inbound fax flows, file comparison      |
| `IRIS`         | QaAuto-Fedramp-IRIS                  | IRIS send/usage, file comparison        |
| `NOTIFICATION` | QaAuto-Fedramp-NotificationServices  | Notification services, webhooks, HMAC   |
| `USAGE`        | QaAuto-FedRamp-Usage                 | Usage summary and reports               |

## Layout

```
QaAuto-Fedramp-ECFAX/
  package.json          single root: merged deps + per-module npm scripts
  .env                  ONE universal env file (copy from .env-sample)
  .mocharc.js           parameterized runner (env-driven per module)
  reporterConfigFile.json
  scripts/              syntax-check + dry-run load verification
  ACS/  EAPI/  INBOUND/  IRIS/  NOTIFICATION/  USAGE/
    config/             node-config tree (default.js + gc{test,dev,preprod,prod}.js)
    helpers/            module helpers (apis/, utils, http, testrail, ...)
    test/               suites + globalHooks.js
```

Each module keeps its own `helpers/` and `config/` at the exact relative
location its tests expect, so every `require('../../helpers/...')` and
`config.get('dotted.key')` call works unchanged.

## Setup

```bash
nvm use            # Node 20
npm install
cp .env-sample .env # then fill in tokens/credentials
```

## Running tests

Scripts are namespaced `<module>:<suite>`. Each sets `NODE_CONFIG_DIR`,
`NODE_ENV`, the spec glob, the module's globalHooks, timeout, and reporter
style automatically.

```bash
npm run acs:smoke
npm run eapi:regression
npm run iris:prod
npm run inbound:tiffcomp
npm run notification:smoke
npm run usage:regression
```

Base module scripts (`npm run acs`, `npm run eapi`, ...) run every suite in
that module; append a filter with `--`:

```bash
npm run acs -- -f @regression
npm run eapi -- -f @reg1
```

Override the environment per run:

```bash
npx cross-env NODE_ENV=gcprod npm run iris:prod
```

## How configuration is selected

The project uses the [`config`](https://www.npmjs.com/package/config) package.
Because that package reads a single `./config` directory, each module run sets
`NODE_CONFIG_DIR=<MODULE>/config` (handled by the npm scripts). `NODE_ENV`
picks the environment file (`gctest.js`, `gcprod.js`, ...) merged over
`default.js`. `.env` is loaded via `dotenv/config`.

## Reporters

`ACS`, `INBOUND`, `IRIS`, `NOTIFICATION`, `USAGE` use `mocha-multi-reporters`
(JUnit + mochawesome) via `reporterConfigFile.json`. `EAPI` uses `mochawesome`
directly (`REPORTER_STYLE=mochawesome`). Reports are written under `reports/`.

## Verifying the wiring (no live APIs required)

```bash
npm run lint            # ESLint across all modules
npm run syntax-check    # node --check on every JS file
npm run dry-run         # load every suite + globalHooks (matches no test)
npm run ci:validate     # all three
```

`dry-run` runs mocha with a filter that matches no test, so every spec file and
each module's `globalHooks.js` is required (resolving all helper/config paths)
without executing any test or hook against live FedRamp endpoints.

## Docker

```bash
docker build --build-arg MODULE=acs --build-arg SUITE=smoke -t ecfax-qa .
docker run --env-file .env ecfax-qa npm run iris:regression
```
