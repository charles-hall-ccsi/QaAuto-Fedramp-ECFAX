// Shared pino logger used by every module's helpers/logger.js.
// errorLikeObjectKeys is the union of the module variants (ACS omitted it).
const pino = require('pino');

module.exports = pino({
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: !process.env.SUITE_TAG,
      errorLikeObjectKeys: ['err', 'error'],
      translateTime: 'SYS:standard'
    }
  }
});
