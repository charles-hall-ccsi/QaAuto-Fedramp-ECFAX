const { waitUntil, skip } = require('../../../utils');
const { config } = require('../../../common_libs');
const logger = require('../../../logger');

// Shared, retry-resilient Identity setup helpers.
//
// Principal/key/token creation can transiently return a 4xx under concurrent load
// (newly created resource not yet propagated, or brief tenant-side contention) during
// a full regression run, even though the same call succeeds in isolation. When such a
// call is TEST SETUP (a precondition, not the behavior under test), a single blind
// failure aborts the whole hook/test with an opaque "Bad Request".
//
// These helpers poll the call until it succeeds, and on ultimate failure throw an
// error that includes the failing step, status, and response body so the cause is
// diagnosable instead of opaque.
//
// IMPORTANT: use these only for SETUP calls. Never wrap the call that is the actual
// system under test (e.g. postPrincipal in principals/POST.js, or the postKeysGenerate
// success assertion in keys.generate/POST.js) — retrying there would mask real
// intermittent endpoint failures.

const SETUP_MAX_WAIT_MS = 15000;
const SETUP_CHECK_INTERVAL_MS = 3000;

// Build a descriptive error from a superagent-style error/response so failures are
// diagnosable (status + body) rather than a bare "Bad Request".
function describeFailure (step, response) {
  const status = response && response.status;
  let body;
  if (response) {
    // Successful-shape responses expose `.body`; thrown superagent errors nest the
    // response under `.response`.
    const payload = response.response || response;
    const hasJsonBody = payload.body && Object.keys(payload.body).length;
    body = hasJsonBody ? payload.body : payload.text;
  }
  let bodyStr = '<no body>';
  if (body) {
    bodyStr = typeof body === 'string' ? body : JSON.stringify(body);
  }
  return new Error(`[setup-retry] ${step} failed with status ${status}: ${bodyStr}`);
}

function isTransientFailure (response) {
  const status = response && response.status;
  // 4xx here is typically a propagation/contention race that clears on retry.
  // 5xx is also worth retrying. A successful response has no error status.
  return typeof status === 'number' && status >= 400;
}

// Run a single setup call, retrying on transient failures until it succeeds or the
// budget is exhausted. `fn` must perform the call with allowErrors:true and return the
// response; `step` is a label used in diagnostics.
async function withSetupRetry (step, fn) {
  return waitUntil(async () => {
    const response = await fn();
    if (isTransientFailure(response)) {
      throw describeFailure(step, response);
    }
    return response;
  }, SETUP_MAX_WAIT_MS, SETUP_CHECK_INTERVAL_MS)
    .catch((error) => {
      logger.error(`[setup-retry] ${step} failed after retries: ${error.message}`);
      throw error;
    });
}

/**
 * Create a principal, generate its key, and mint a session token, retrying the whole
 * sequence on transient failures.
 *
 * @param {object} identityAPI  an IdentityAPI instance (used for the three calls)
 * @param {object} opts
 * @param {string} opts.tenantId
 * @param {string} opts.externalSystemUrl  registration.external_system for the tenant
 * @param {string[]} [opts.roles]          principal roles (default USER + TENANT_ADMIN)
 * @returns {Promise<{ userPrincipal: object, userPrincipalKey: object, sessionToken: string }>}
 */
async function setupSessionToken (identityAPI, { tenantId, externalSystemUrl, roles = ['USER', 'TENANT_ADMIN'] }) {
  return waitUntil(async () => {
    // 1. create a principal for whom the session token should be minted
    const postPrincipalResponse = await identityAPI.postPrincipal({
      roles,
      tenantId,
      externalSystemUrl,
      allowErrors: true
    });
    if (isTransientFailure(postPrincipalResponse)) {
      throw describeFailure('postPrincipal', postPrincipalResponse);
    }
    const userPrincipal = postPrincipalResponse.body;

    // 2. generate a key for the just-created principal
    const postKeysGenerateResponse = await identityAPI.postKeysGenerate({
      tenantId,
      principalId: userPrincipal.principal_id,
      allowErrors: true
    });
    if (isTransientFailure(postKeysGenerateResponse)) {
      throw describeFailure('postKeysGenerate', postKeysGenerateResponse);
    }
    const userPrincipalKey = postKeysGenerateResponse.body;

    // 3. mint a session token
    const postLoginJWTResponse = await identityAPI.postLoginJWT({
      subject: userPrincipal,
      key: userPrincipalKey,
      allowErrors: true
    });
    if (isTransientFailure(postLoginJWTResponse)) {
      throw describeFailure('postLoginJWT', postLoginJWTResponse);
    }

    return { userPrincipal, userPrincipalKey, sessionToken: postLoginJWTResponse.text };
  }, SETUP_MAX_WAIT_MS, SETUP_CHECK_INTERVAL_MS)
    .catch((error) => {
      logger.error(`[setup-retry] session token setup failed after retries: ${error.message}`);
      throw error;
    });
}

/**
 * Create a principal, retrying on transient failures. For `before` hooks / GIVEN steps
 * that just need a principal to exist as a precondition.
 *
 * @param {object} identityAPI  an IdentityAPI instance
 * @param {object} [principalOpts]  options passed straight through to identityAPI.postPrincipal
 * @returns {Promise<object>} the created principal (response body)
 */
async function createPrincipalWithRetry (identityAPI, principalOpts = {}) {
  const response = await withSetupRetry('postPrincipal', () =>
    identityAPI.postPrincipal({ ...principalOpts, allowErrors: true }));
  return response.body;
}

/**
 * Generate a key for a principal, retrying on transient failures. For GIVEN steps that
 * need a key to exist as a precondition (NOT for the keys.generate success assertion,
 * which is the system under test).
 *
 * @param {object} identityAPI  an IdentityAPI instance
 * @param {object} [keyOpts]  options passed straight through to identityAPI.postKeysGenerate
 * @returns {Promise<object>} the generated key (response body)
 */
async function generateKeyWithRetry (identityAPI, keyOpts = {}) {
  const response = await withSetupRetry('postKeysGenerate', () =>
    identityAPI.postKeysGenerate({ ...keyOpts, allowErrors: true }));
  return response.body;
}

/**
 * Returns true when the ACS Identity service token (used by Identity.authHeader2 for
 * mint_user_token / welcome-email calls) is available.
 *
 * This token is only populated by the SSM path in globalHooks when GET_FROM_ENV is
 * false. When running with GET_FROM_ENV=true the token is never set, so endpoints that
 * authenticate via authHeader2 cannot be exercised.
 */
function hasServiceToken () {
  const token = config.get('apis.acs_identity.access_token');
  return typeof token === 'string' && token.trim().length > 0;
}

/**
 * Skip the current test/hook when the ACS Identity service token is unavailable
 * (GET_FROM_ENV=true mode). Returns true if the test was skipped so callers can early-return.
 *
 * @param {object} context  the Mocha `this` of the test or hook
 * @returns {boolean} true if skipped
 */
function skipIfNoServiceToken (context) {
  if (!hasServiceToken()) {
    skip(context, 'ACS Identity service token not available (GET_FROM_ENV=true): mint_user_token / welcome-email endpoints are not runnable in this mode');
    return true;
  }
  return false;
}

module.exports = {
  setupSessionToken,
  createPrincipalWithRetry,
  generateKeyWithRetry,
  withSetupRetry,
  hasServiceToken,
  skipIfNoServiceToken
};
