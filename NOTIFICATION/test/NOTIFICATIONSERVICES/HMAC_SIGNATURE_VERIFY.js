/**
 * Import required packages
 */
const crypto = require('crypto')
const { assert, addContext } = require('../../helpers/common_libs')
const {
  computeEcfaxSignature,
  verifyEcfaxWebhook,
  extractSignatureHeader,
  HMAC_ALGORITHM,
  SIGNATURE_HEADER
} = require('../../helpers/hmac')

/**
 * Description  : Webhook - HMAC signature verifier (Layer 1, offline)
 *
 * Verifies that our HMAC-SHA256 implementation matches the ECFax webhook
 * signing spec (raw body, hmac_key as UTF-8, hex-encoded, X-HMAC-Signature).
 * These tests need no environment/network and prove the verifier itself is
 * correct so it can be trusted by the live end-to-end check (Layer 2).
 * */
describe('Webhook HMAC signature verifier > algorithm conformance @regression', () => {
  const secret = '191442be-809c-4c39-b704-95a67b215117'
  const body = JSON.stringify({ event_type: 'FSTOR_INBOUND_FAX_STORED', notify_id: 'abc-123' })

  it('C172086: C172087: computes a hex HMAC-SHA256 that matches a reference computation @regression', function () {
    const expected = crypto.createHmac('sha256', secret).update(body).digest('hex')
    const actual = computeEcfaxSignature(body, secret)
    addContext(this, `algorithm: ${HMAC_ALGORITHM}`)
    addContext(this, `computed: ${actual}`)
    assert.equal(actual, expected, 'computed signature must equal reference HMAC-SHA256 hex')
    assert.match(actual, /^[0-9a-f]{64}$/, 'signature must be 64-char lowercase hex')
  })

  it('C172086: C172087: accepts a correct signature (constant-time compare) @regression', () => {
    const signature = computeEcfaxSignature(body, secret)
    assert.isTrue(verifyEcfaxWebhook(body, secret, signature), 'valid signature should verify')
  })

  it('C172086: C172087: rejects a tampered body @regression', () => {
    const signature = computeEcfaxSignature(body, secret)
    const tamperedBody = `${body} `
    assert.isFalse(verifyEcfaxWebhook(tamperedBody, secret, signature), 'body change must invalidate signature')
  })

  it('C172086: C172087: rejects a wrong secret @regression', () => {
    const signature = computeEcfaxSignature(body, secret)
    assert.isFalse(verifyEcfaxWebhook(body, 'wrong-secret', signature), 'wrong hmac_key must invalidate signature')
  })

  it('C172086: C172087: rejects a tampered signature @regression', () => {
    const signature = computeEcfaxSignature(body, secret)
    const flipped = `${signature.slice(0, -1)}${signature.endsWith('0') ? '1' : '0'}`
    assert.isFalse(verifyEcfaxWebhook(body, secret, flipped), 'altered signature must not verify')
  })

  it('C172086: C172087: rejects a missing or empty signature @regression', () => {
    assert.isFalse(verifyEcfaxWebhook(body, secret, ''), 'empty signature must not verify')
    assert.isFalse(verifyEcfaxWebhook(body, secret, undefined), 'missing signature must not verify')
  })

  it('C172086: C172087: is sensitive to raw-byte differences (no JSON re-serialization) @regression', () => {
    // Two JSON strings that parse equal but differ byte-for-byte must produce
    // different signatures - proving we sign raw bytes, not a normalized form.
    const compact = '{"a":1,"b":2}'
    const spaced = '{"a": 1, "b": 2}'
    assert.notEqual(
      computeEcfaxSignature(compact, secret),
      computeEcfaxSignature(spaced, secret),
      'raw-byte differences must yield different signatures'
    )
  })

  it('C172086: C172087: extracts the signature header case-insensitively @regression', function () {
    const value = 'deadbeef'
    assert.equal(extractSignatureHeader({ 'X-HMAC-Signature': value }), value)
    assert.equal(extractSignatureHeader({ 'x-hmac-signature': value }), value)
    assert.equal(extractSignatureHeader({ 'X-Hmac-Signature': value }), value)
    assert.isUndefined(extractSignatureHeader({ 'content-type': 'application/json' }))
    addContext(this, `signature header: ${SIGNATURE_HEADER}`)
  })
})
