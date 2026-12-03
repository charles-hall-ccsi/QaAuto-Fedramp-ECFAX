/**
 * ECFax webhook HMAC signature helpers.
 *
 * The ECFax notification service signs each webhook request and sends the
 * signature in the `X-HMAC-Signature` header. The signature is computed as:
 *
 *   HmacSHA256(rawRequestBody, hmac_key)  ->  hex-encoded
 *
 * where `hmac_key` (the shared secret, exposed on the subscription's
 * `webhook_data`) is used as-is as a UTF-8 string, and `rawRequestBody` is the
 * exact bytes delivered (NOT a parsed-and-re-serialized JSON object).
 *
 * These helpers mirror the reference verification algorithm published in the
 * ECFax webhook docs (section 5.2) so tests can independently recompute and
 * verify the signature the service produced.
 */
const crypto = require('crypto');

/** Header the ECFax service uses to carry the signature. */
const SIGNATURE_HEADER = 'x-hmac-signature';

/** Only algorithm the service currently supports. */
const HMAC_ALGORITHM = 'HmacSHA256';

/**
 * Compute the ECFax webhook signature for a body + secret.
 *
 * @param {string|Buffer} body - The RAW request body bytes. If a plain object
 *   is passed it will be JSON.stringify'd, but note that only matches the
 *   service if the service signs the same serialization — always prefer the
 *   raw bytes/string actually delivered.
 * @param {string} secret - The hmac_key shared secret (used as UTF-8, as-is).
 * @returns {string} Lowercase hex-encoded HMAC-SHA256 signature.
 */
function computeEcfaxSignature (body, secret) {
  if (secret === undefined || secret === null || secret === '') {
    throw new Error('computeEcfaxSignature: secret (hmac_key) is required');
  }
  const payload = Buffer.isBuffer(body) || typeof body === 'string'
    ? body
    : JSON.stringify(body);
  return crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
}

/**
 * Verify an ECFax webhook signature using a constant-time comparison.
 *
 * @param {string|Buffer} body - The RAW request body bytes as delivered.
 * @param {string} secret - The hmac_key shared secret.
 * @param {string} receivedSignature - Value from the X-HMAC-Signature header.
 * @returns {boolean} True if the signature is valid.
 */
function verifyEcfaxWebhook (body, secret, receivedSignature) {
  if (typeof receivedSignature !== 'string' || receivedSignature.length === 0) {
    return false;
  }
  const computed = computeEcfaxSignature(body, secret);
  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(receivedSignature, 'utf8');
  // timingSafeEqual throws if lengths differ, so guard first (still constant
  // time for equal-length inputs, which is what matters for the secret).
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Pull the signature header from a captured request's headers, tolerating the
 * different shapes returned by capture tools:
 *   - a plain object: { 'X-HMAC-Signature': 'abc' } or { 'x-hmac-signature': ['abc'] }
 *   - an array of pairs: [ { key: 'x-hmac-signature', value: 'abc' }, ... ]
 *     (e.g. the Postman mock call-logs API)
 * Matching is case-insensitive and array-valued values take the first entry.
 *
 * @param {Object|Array} headers - Received request headers.
 * @returns {string|undefined} The signature value, or undefined if absent.
 */
function extractSignatureHeader (headers = {}) {
  const first = (v) => (Array.isArray(v) ? v[0] : v);

  // Array-of-pairs shape (Postman: [{ key, value }]).
  if (Array.isArray(headers)) {
    const entry = headers.find(
      (h) => h && typeof h.key === 'string' && h.key.toLowerCase() === SIGNATURE_HEADER
    );
    return entry ? first(entry.value) : undefined;
  }

  // Plain object shape.
  const match = Object.keys(headers).find(
    (k) => k.toLowerCase() === SIGNATURE_HEADER
  );
  return match ? first(headers[match]) : undefined;
}

module.exports = {
  SIGNATURE_HEADER,
  HMAC_ALGORITHM,
  computeEcfaxSignature,
  verifyEcfaxWebhook,
  extractSignatureHeader
};
