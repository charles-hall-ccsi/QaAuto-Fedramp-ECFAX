// Shared TestRail helper factory. Each module's helpers/testrail.js calls createTestRailHelper() with its
// own profile; the options below preserve each module's previous behavior.
const TestRailApi = require('testrail-api');
const config = require('config');
const { find } = require('lodash');

const DEFAULT_CONFIG_PATHS = {
  HOST: 'testrail.host',
  USER: 'testrail.user',
  PASSWORD: 'testrail.password',
  PLAN_ID: 'testrail.plan_id',
  RUN_ID: 'testrail.run_id',
  SUITE_ID: 'testrail.suite_id',
  TARGET_PLAN_ID: 'testrail.target_plan_id',
  RUN_MATCH: 'testrail.run_match',
  RUN_PRODUCT: 'testrail.run_product',
  SCOPE_RUN: 'testrail.scope_run',
  SCOPE_MODE: 'testrail.scope_mode',
  CASE_FIELDS: 'testrail.case_fields',
  RUN_PROFILES: 'testrail.run_profiles',
  ENV_LABEL: 'testrail.env_label'
};

// Comment sections rendered by buildResultComment, in this order. ALL_COMMENT_SECTIONS is the union of what
// the six modules rendered before; it is an opt-in, not the default. Each wrapper passes the sections its
// module rendered before consolidation via profile.commentSections.
const ALL_COMMENT_SECTIONS = ['capturedDataObjects', 'context', 'logs', 'response', 'err'];
const DEFAULT_COMMENT_SECTIONS = ['capturedDataObjects', 'response', 'err'];

// Map NODE_ENV values to the label used in TestRail run names.
const ENV_LABELS = {
  gcdev: 'GCDev',
  gctest: 'GCTest',
  gcpreprod: 'GCPreProd',
  preprod: 'GCPreProd',
  gcprod: 'GCProd',
  prod: 'GCProd'
};

/**
 * @param {Object} profile
 * @param {{getFullTestTitle: Function, obfuscateSensitiveData: Function}} profile.utils module utils
 * @param {Object} [profile.configPaths] config key names (defaults to the literal 'testrail.*' keys)
 * @param {string} profile.runName run name prefix used by createTestRun
 * @param {'none'|'errorWins'|'errorAndSkipWins'} [profile.dedup='none'] addResult de-duplication
 * @param {boolean} [profile.includeVersion=false] add `version: runVersion` to each result
 * @param {boolean} [profile.ignoreRunVersion=false] addResult does not forward its runVersion argument to buildResult (ACS)
 * @param {'equalsMerge'|'notReplace'} [profile.scopeMergeTest='equalsMerge'] how scope_mode selects merge
 * @param {boolean} [profile.sortByStatusBeforeUpload=false] sort results by status_id before upload
 * @param {boolean} [profile.clearResultsAfterUpload=false] empty this.results after a successful upload
 * @param {boolean} [profile.trackSummaryCounts=false] add summaryCounts + captureSummaryCounts() (NOTIFICATION)
 * @param {'structured'|'requestResponse'} [profile.commentContextStyle='requestResponse'] test.context rendering
 * @param {string[]} [profile.commentSections] comment sections to render, from ALL_COMMENT_SECTIONS (default: capturedDataObjects, response, err)
 * @param {boolean} [profile.envLabelGuard=false] guard testrail.env_label with config.has (EAPI only; others throw when it is missing)
 * @param {number} [profile.addResultLength] force Function.length of addResult (1 for ACS/INBOUND/IRIS)
 * @param {number} [profile.buildResultLength] force Function.length of static buildResult (2 for INBOUND/IRIS)
 * @returns {Function} the TestRailHelper class
 */
function createTestRailHelper(profile = {}) {
  const { getFullTestTitle, obfuscateSensitiveData } = profile.utils;
  const CONFIG_PATHS = { ...DEFAULT_CONFIG_PATHS, ...profile.configPaths };
  const { runName } = profile;
  const dedup = profile.dedup || 'none';
  const includeVersion = Boolean(profile.includeVersion);
  const ignoreRunVersion = Boolean(profile.ignoreRunVersion);
  const scopeMergeTest = profile.scopeMergeTest || 'equalsMerge';
  const sortByStatusBeforeUpload = Boolean(profile.sortByStatusBeforeUpload);
  const clearResultsAfterUpload = Boolean(profile.clearResultsAfterUpload);
  const trackSummaryCounts = Boolean(profile.trackSummaryCounts);
  const commentContextStyle = profile.commentContextStyle || 'requestResponse';
  const commentSections = profile.commentSections || DEFAULT_COMMENT_SECTIONS;
  const envLabelGuard = Boolean(profile.envLabelGuard);

  const testRailApi = new TestRailApi({
    host: config.get(CONFIG_PATHS.HOST),
    user: config.get(CONFIG_PATHS.USER),
    password: config.get(CONFIG_PATHS.PASSWORD)
  });

  const planId = config.get(CONFIG_PATHS.PLAN_ID);
  const runId = config.get(CONFIG_PATHS.RUN_ID);
  const suiteId = config.get(CONFIG_PATHS.SUITE_ID);

  function getEnvLabel () {
    let env;
    if (envLabelGuard) {
      const configuredLabel = config.has(CONFIG_PATHS.ENV_LABEL) ? config.get(CONFIG_PATHS.ENV_LABEL) : '';
      env = (process.env.NODE_ENV || configuredLabel || '').toLowerCase();
    } else {
      env = (process.env.NODE_ENV || config.get(CONFIG_PATHS.ENV_LABEL) || '').toLowerCase();
    }
    if (ENV_LABELS[env]) {
      return ENV_LABELS[env];
    }
    // Fallback: capitalize whatever was provided (e.g. "gcstage" -> "Gcstage")
    return env ? env.charAt(0).toUpperCase() + env.slice(1) : '';
  }

  class TestRailHelper {
    constructor () {
      this.runId = runId;
      this.projectId = undefined;
      this.suiteId = undefined;
      this.planId = undefined;
      this.entryId = undefined;
      this.results = [];
      if (trackSummaryCounts) {
        // Running tally of results that survives uploadResults() clearing
        // `this.results` (needed so the end-of-run summary can still report
        // passed/failed/skipped after results are uploaded and cleared).
        this.summaryCounts = { passed: 0, failed: 0, skipped: 0 };
      }
    }

    /**
     * The plan id we want to update, taken from the TESTRAIL env var.
     * When empty, plan-based resolution is disabled.
     */
    static getTargetPlanId () {
      return config.get(CONFIG_PATHS.TARGET_PLAN_ID);
    }

    /**
     * Tokens a run name must contain (all of them) to be selected inside the plan.
     * Uses TESTRAIL_RUN_MATCH (comma-separated) when provided, otherwise derives
     * from the product identity + env label ("GCDev" from NODE_ENV=gcdev).
     */
    static getRunMatchTokens () {
      const explicit = config.get(CONFIG_PATHS.RUN_MATCH);
      if (explicit) {
        return explicit
          .split(',')
          .map(t => t.trim())
          .filter(Boolean);
      }
      const product = config.get(CONFIG_PATHS.RUN_PRODUCT);
      const envLabel = getEnvLabel();
      return [product, envLabel].filter(Boolean);
    }

    /**
     * Verify the target plan exists and return its full body (with entries/runs).
     * Returns undefined if the plan cannot be fetched.
     */
    static async getPlanOrUndefined (targetPlanId) {
      try {
        const { body: plan } = await testRailApi.getPlan(targetPlanId);
        return plan;
      } catch (e) {
        console.error(`Error fetching TestRail plan (${targetPlanId}): ${obfuscateSensitiveData(e)}`);
        return undefined;
      }
    }

    /**
     * Collect every run in a plan as a flat list of { id, name, suiteId, entryId }.
     */
    static collectRunsFromPlan (plan) {
      const runs = [];
      if (!plan || !Array.isArray(plan.entries)) {
        return runs;
      }
      for (const entry of plan.entries) {
        if (!Array.isArray(entry.runs)) {
          continue;
        }
        for (const run of entry.runs) {
          runs.push({ id: run.id, name: run.name || '', suiteId: run.suite_id, entryId: entry.id });
        }
      }
      return runs;
    }

    /**
     * Find the run in the plan whose name contains ALL of the given tokens
     * (case-insensitive). Returns { runId, suiteId, name, entryId } or undefined.
     * If more than one run matches, the first is used and a warning is logged.
     */
    static findRunByTokens (plan, tokens) {
      if (!tokens || !tokens.length) {
        return undefined;
      }
      const wanted = tokens.map(t => t.toLowerCase());
      const runs = TestRailHelper.collectRunsFromPlan(plan);
      const matches = runs.filter(run => {
        const name = run.name.toLowerCase();
        return wanted.every(token => name.includes(token));
      });
      if (!matches.length) {
        return undefined;
      }
      if (matches.length > 1) {
        console.warn(`Multiple runs match tokens [${tokens.join(', ')}]: ${matches.map(m => `${m.id} "${m.name}"`).join('; ')}. Using the first.`);
      }
      const chosen = matches[0];
      return { runId: chosen.id, suiteId: chosen.suiteId, name: chosen.name, entryId: chosen.entryId };
    }

    /**
     * Resolve this.runId from the target plan:
     *  1. verify the plan exists
     *  2. find the run whose name matches this environment's tokens
     *  3. set this.runId so results upload to that run
     * Returns true when this.runId is set and ready for upload.
     */
    async resolveRunFromPlan () {
      const targetPlanId = TestRailHelper.getTargetPlanId();
      if (!targetPlanId) {
        return false;
      }

      const plan = await TestRailHelper.getPlanOrUndefined(targetPlanId);
      if (!plan) {
        console.error(`TestRail plan ${targetPlanId} does not exist or is not reachable. Skipping upload.`);
        return false;
      }

      const tokens = TestRailHelper.getRunMatchTokens();
      console.info(`Searching plan ${targetPlanId} ("${plan.name || 'unnamed plan'}") for a run matching [${tokens.join(', ')}] ...`);

      const match = TestRailHelper.findRunByTokens(plan, tokens);
      if (!match) {
        const available = TestRailHelper.collectRunsFromPlan(plan).map(r => `${r.id} "${r.name}"`).join('; ') || 'none';
        console.error(`No run in plan ${targetPlanId} matches [${tokens.join(', ')}]. Available runs: ${available}. Skipping upload.`);
        return false;
      }

      this.runId = match.runId;
      this.projectId = plan.project_id;
      this.suiteId = match.suiteId;
      this.planId = targetPlanId;
      this.entryId = match.entryId;
      console.info(`Matched TestRail run "${match.name}" (run_id: ${this.runId}) in plan ${targetPlanId}`);
      return true;
    }

    /**
     * Resolve the mocha "-f" filter tag (e.g. "smoke", "regression", "prod")
     * from process.argv, used to pick a run profile.
     */
    static getActiveProfileName () {
      const idx = process.argv.indexOf('-f');
      if (idx === -1 || !process.argv[idx + 1]) {
        return undefined;
      }
      // e.g. "@smoke" -> "smoke"
      return process.argv[idx + 1].replace(/^@/, '').trim().toLowerCase();
    }

    /**
     * Fetch every case in a suite (handles paginated get_cases responses).
     */
    static async getSuiteCases (projectId, targetSuiteId) {
      const all = [];
      let offset = 0;
      // TestRail returns up to 250 cases per page on newer versions.
      for (;;) {
        // eslint-disable-next-line no-await-in-loop
        const { body } = await testRailApi.getCases(projectId, { suite_id: targetSuiteId, offset });
        const cases = Array.isArray(body) ? body : (body.cases || []);
        all.push(...cases);
        const size = Array.isArray(body) ? cases.length : (body.size || cases.length);
        // eslint-disable-next-line no-underscore-dangle
        const links = Array.isArray(body) ? undefined : body._links;
        if (!links || !links.next || cases.length === 0) {
          break;
        }
        offset += size;
      }
      return all;
    }

    /**
     * Return the case ids in the suite that satisfy the given profile:
     *   { automated, tags_contain, type_ids }
     */
    static filterCaseIdsByProfile (cases, runProfile) {
      const fields = config.get(CONFIG_PATHS.CASE_FIELDS);
      const automatedValue = fields.automated_value;
      const automationKey = fields.automation_status;
      const tagsKey = fields.tags;
      const tagsNeedle = (runProfile.tags_contain || '').toLowerCase();
      const typeIds = Array.isArray(runProfile.type_ids) ? runProfile.type_ids : undefined;

      return cases
        .filter(c => {
          if (runProfile.automated && c[automationKey] !== automatedValue) {
            return false;
          }
          if (tagsNeedle) {
            const tags = typeof c[tagsKey] === 'string' ? c[tagsKey].toLowerCase() : '';
            if (!tags.includes(tagsNeedle)) {
              return false;
            }
          }
          if (typeIds && !typeIds.includes(c.type_id)) {
            return false;
          }
          return true;
        })
        .map(c => c.id);
    }

    /**
     * Union of case ids that qualify under ANY configured profile
     * (smoke/regression/prod). Used in merge mode to keep only cases that still
     * belong in the run - i.e. Automated cases matching a known profile - so
     * non-Automated cases left over from an include_all run are dropped.
     */
    static getAllQualifiedCaseIds (cases) {
      const profiles = config.get(CONFIG_PATHS.RUN_PROFILES);
      const ids = new Set();
      Object.keys(profiles).forEach(name => {
        TestRailHelper.filterCaseIdsByProfile(cases, profiles[name]).forEach(id => ids.add(id));
      });
      return [...ids];
    }

    /**
     * Restrict the resolved run so it contains the cases matching the active
     * profile (smoke/regression/prod). In "replace" mode the run is set
     * to exactly the profile's cases; in "merge" mode the profile's cases are
     * added to what the run already has (keeping only pre-existing cases that
     * still qualify under a profile). Uses updatePlanEntry for plan runs (or
     * updateRun for standalone runs). No-op when scoping is disabled, no profile
     * is active, or no cases match.
     */
    async scopeRunToProfile () {
      if (!config.get(CONFIG_PATHS.SCOPE_RUN)) {
        return;
      }
      if (!this.runId || !this.projectId || !this.suiteId) {
        return;
      }

      const profileName = TestRailHelper.getActiveProfileName();
      if (!profileName) {
        console.info('No active test filter (-f) detected; leaving run case selection unchanged.');
        return;
      }

      const profiles = config.get(CONFIG_PATHS.RUN_PROFILES);
      const runProfile = profiles[profileName];
      if (!runProfile) {
        console.info(`No TestRail run profile configured for "${profileName}"; leaving run case selection unchanged.`);
        return;
      }

      try {
        const cases = await TestRailHelper.getSuiteCases(this.projectId, this.suiteId);
        const profileCaseIds = TestRailHelper.filterCaseIdsByProfile(cases, runProfile);
        if (!profileCaseIds.length) {
          console.warn(`No cases in suite ${this.suiteId} match profile "${profileName}"; leaving run case selection unchanged.`);
          return;
        }

        // "replace": set the run to exactly this profile's cases.
        // "merge": add this profile's cases to whatever the run already has,
        // keeping pre-existing cases only if they still qualify under some profile
        // (which requires Automation Status = Automated), so non-Automated cases
        // left over from an include_all run are dropped.
        const mode = config.get(CONFIG_PATHS.SCOPE_MODE);
        const isMerge = scopeMergeTest === 'notReplace' ? mode !== 'replace' : mode === 'merge';
        let caseIds = profileCaseIds;
        if (isMerge) {
          const qualifiedIds = new Set(TestRailHelper.getAllQualifiedCaseIds(cases));
          const existing = (await this.getRunCaseIds()).filter(id => qualifiedIds.has(id));
          caseIds = [...new Set([...existing, ...profileCaseIds])];
        }

        // A run inside a plan must be updated via its plan entry, not update_run.
        if (this.planId && this.entryId) {
          await testRailApi.updatePlanEntry(this.planId, this.entryId, { include_all: false, case_ids: caseIds });
        } else {
          await testRailApi.updateRun(this.runId, { include_all: false, case_ids: caseIds });
        }
        const verb = isMerge ? 'Merged' : 'Set';
        console.info(`${verb} run ${this.runId} to ${caseIds.length} case(s) (+${profileCaseIds.length} from "${profileName}").`);
      } catch (e) {
        console.error(`Error scoping run ${this.runId} to profile "${profileName}": ${obfuscateSensitiveData(e)}`);
      }
    }

    /**
     * Return the case ids currently included in the resolved run.
     * Empty array if the run has none or can't be read.
     */
    async getRunCaseIds () {
      try {
        const { body } = await testRailApi.getTests(this.runId);
        const tests = body.tests || body;
        if (!Array.isArray(tests)) {
          return [];
        }
        return tests.map(t => t.case_id);
      } catch (e) {
        console.error(`Error reading current cases for run ${this.runId}: ${obfuscateSensitiveData(e)}`);
        return [];
      }
    }

    async createTestRun () {
      if (planId && suiteId) {
        const { body: { runs: [{ id: newRunId }] } } = await testRailApi.addPlanEntry(planId, {
          suite_id: suiteId,
          name: `${runName} - ${new Date()}`,
          include_all: false,
          case_ids: this.results.map(i => i.case_id)
        });
        this.runId = newRunId;
      } else {
        console.error('Either "PLAN_ID" or "SUITE_ID" are not set');
      }
    }

    addResult (currentTest, runVersion) {
      const testCaseIds = TestRailHelper.getTestCaseIds(currentTest);

      if (!testCaseIds || !testCaseIds.length) {
        console.error(`Full Test Title: ${getFullTestTitle(currentTest)} \nError: test-case IDs are not provided`);
        return;
      }

      // add result for each test-case id ...
      testCaseIds.forEach(testCaseId => {
        // if attached test-case id is not a number
        if (Number.isNaN(Number(testCaseId))) {
          console.error(`Full Test Title: ${getFullTestTitle(currentTest)} \nError: provided test-case ID is not a number: "${testCaseId}"`);
          return;
        }
        // build current result object
        const currentResultObject = TestRailHelper.buildResult(currentTest, testCaseId, ignoreRunVersion ? undefined : runVersion);

        if (dedup === 'none') {
          this.results.push(currentResultObject);
          return;
        }

        // find old result in "results" collection
        const oldResult = find(this.results, ['case_id', testCaseId]);

        // if there is no old result with such case_id
        if (!oldResult) {
          this.results.push(currentResultObject);
          return;
        }

        // if old result exist and it is an error
        if (oldResult.status_id === 5) {
          return;
        }

        // if old result is "blocked" and current one is not
        if (dedup === 'errorAndSkipWins' && oldResult.status_id !== 2 && currentResultObject.status_id === 2) {
          return;
        }

        // if old result exist and it is not an error while current result is an error
        const index = this.results.findIndex(item => item.case_id === testCaseId);
        this.results[index] = currentResultObject;
      });
    }

    static buildResultComment (test, testCaseId) {
      let comment = `**Full test script name:** "${getFullTestTitle(test)}`;
      comment += `\n**TestRail TC ID:** ${testCaseId}`;
      try {
        if (commentSections.includes('capturedDataObjects')
          && test.capturedDataObjects && Array.isArray(test.capturedDataObjects)) {
          for (const capturedDataObject of test.capturedDataObjects) {
            comment += `\n\n**${capturedDataObject.name}:** \n${obfuscateSensitiveData(capturedDataObject.value)}`;
          }
        }
        if (commentSections.includes('context') && test.context) {
          if (commentContextStyle === 'structured') {
            comment += `\n`;
            if (Array.isArray(test.context)) {
              test.context.forEach(context => {
                if (typeof context === 'string') {
                  comment += `\n${context}`;
                } else {
                  comment += `\n**${context.title}:** \n${obfuscateSensitiveData(context.value)}`;
                }
              });
            } else if (typeof test.context === 'string') {
              comment += `\n${test.context}`;
            } else if (typeof test.context === 'object') {
              comment += `\n**${test.context.title}:** \n${obfuscateSensitiveData(test.context.value)}`;
            }
          } else {
            comment += `\n\n**Request/Response details:** \n${(test.context)}`;
            comment += test.duration ? `\n**Response Time in ms:** ${test.duration}` : '';
          }
        }
        if (commentSections.includes('logs') && test.logs) {
          comment += `\n\n**Logs:**`;
          test.logs.forEach(log => {
            comment += `\n${log.replace(/\n(=+)/g, '\n    $1')}`;
          });
        }
        if (commentSections.includes('response') && test.response) {
          comment += `\n\n**Request/Response details:** \n${obfuscateSensitiveData(test.response)}`;
          comment += test.response.time ? `\n**Response Time in ms:** ${test.response.time}` : '';
        }
        if (commentSections.includes('err') && test.err) {
          if (test.err.response) {
            comment += `\n\n**Request Error:** \n${obfuscateSensitiveData(test.err.response)}`;
          } else {
            comment += test.err.message ? `\n**Error Message:** "${test.err.message}"` : '';
            comment += test.err.stack ? `\n**Error Stack:** "${test.err.stack}"` : '';
          }
        }
      } catch (e) {
        comment += `\n**Not full comment built due to error:** ${e.message}`;
      }
      return comment;
    }

    static buildResult (test, testCaseId, runVersion) {
      // build default result object
      const result = {
        case_id: testCaseId,
        status_id: test.err ? 5 : 1,
        ...(includeVersion ? { version: runVersion } : {}),
        comment: TestRailHelper.buildResultComment(test, testCaseId)
      };

      // build default result object if test is pending
      if (test.isPending()) {
        result.status_id = 2;
        const { skipReason } = test.ctx;
        if (skipReason) {
          result.comment = skipReason;
          // Retrieving issue ids from skip reason
          const issueIds = skipReason.match(/\w+-\d+/g);
          if (issueIds) {
            result.defects = issueIds.join(',');
          }
        }
      }
      return result;
    }

    async getTestrunTestIDs () {
      try {
        const { body: { tests: testRunTests } } = await testRailApi.getTests(this.runId);
        return testRunTests.map(test => test.case_id.toString());
      } catch (e) {
        console.error(`Error getting test-case IDs (${this.runId}): ${obfuscateSensitiveData(e)}`);
        return undefined;
      }
    }

    async uploadResults () {
      // get test-case ids from the Testrail by run id
      const testrunTestIDs = await this.getTestrunTestIDs();
      if (!testrunTestIDs) {
        return;
      }
      // filter out results not included in test run
      const filteredResults = this.results.filter(result => testrunTestIDs.includes(result.case_id));
      if (!filteredResults.length) {
        console.info(`Executed tests don't match any test-case in the Testrail run_id: ${this.runId}`);
        return;
      }
      // sort filtered results by status_id so that failed results will be in the end.
      const resultsToUpload = sortByStatusBeforeUpload
        ? filteredResults.sort((a, b) => a.status_id - b.status_id)
        : filteredResults;
      // try to upload results
      console.info(`Uploading results to the TestRail (run_id: ${this.runId}) ...`);
      try {
        await testRailApi.addResultsForCases(this.runId, resultsToUpload);
        console.info(`Successfully uploaded results`);
        if (trackSummaryCounts) {
          // Preserve tally before clearing so the end-of-run summary can report it.
          this.captureSummaryCounts();
        }
        if (clearResultsAfterUpload) {
          // Cleaning results for execution in parallel mode
          this.results = [];
        }
      } catch (e) {
        console.error(`Error uploading results: ${obfuscateSensitiveData(e)}`);
      }
    }

    /**
     * Gets test rail ids from test.
     * @param test object of test instance
     */
    static getTestCaseIds (test) {
      const testCaseIds = test.testRailIds || test.testCaseIds;
      if (Array.isArray(testCaseIds)) {
        return testCaseIds.map(i => {
          if (typeof i === 'string') return i.replace(/[^\d]/g, '');
          if (typeof i === 'number') return i.toString().replace(/[^\d]/g, '');
          return i;
        }).filter(Number);
      }
      if (typeof testCaseIds === 'string') {
        return testCaseIds.split(',').map(i => i.replace(/[^\d]/g, '')).filter(Number);
      }
      if (typeof testCaseIds === 'number') {
        return [testCaseIds.toString().replace(/[^\d]/g, '')];
      }

      // if testRailIds array is missing grab ids from the test title
      return [...test.title.matchAll(/C\d+/g)].map(i => i[0].substring(1));
    }

    static async available () {
      try {
        await testRailApi.getProjects();
        return true;
      } catch (e) {
        console.error(`Error communicating to Testrail: ${obfuscateSensitiveData(e)}`);
        return false;
      }
    }
  }

  if (trackSummaryCounts) {
    /**
     * Recompute the persistent summary tally from the current results.
     * status_id: 1 = passed, 5 = failed, 2 = skipped/pending.
     */
    TestRailHelper.prototype.captureSummaryCounts = function captureSummaryCounts () {
      this.summaryCounts = {
        passed: this.results.filter(r => r.status_id === 1).length,
        failed: this.results.filter(r => r.status_id === 5).length,
        skipped: this.results.filter(r => r.status_id === 2).length
      };
      return this.summaryCounts;
    };
  }

  // Keep the original Function.length of these methods (the shared code declares the superset signature).
  if (profile.addResultLength !== undefined) {
    Object.defineProperty(TestRailHelper.prototype.addResult, 'length', { value: profile.addResultLength });
  }
  if (profile.buildResultLength !== undefined) {
    Object.defineProperty(TestRailHelper.buildResult, 'length', { value: profile.buildResultLength });
  }
  return TestRailHelper;
}

module.exports = { createTestRailHelper, ALL_COMMENT_SECTIONS };
