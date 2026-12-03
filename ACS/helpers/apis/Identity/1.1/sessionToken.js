// Backwards-compatible re-export. The retry-resilient Identity setup helpers now live
// in setupHelpers.js (they cover more than session tokens). Existing imports of
// setupSessionToken / createPrincipalWithRetry from this path continue to work.
module.exports = require('./setupHelpers');
