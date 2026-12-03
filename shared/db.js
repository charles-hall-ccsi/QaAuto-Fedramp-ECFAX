// Shared Postgres pool factory. Each module's helpers/db.js calls createDb() with its own cert path
// and the options that preserve that module's previous behavior.
const config = require('config');
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const logger = require('./logger');

// Pool tuning previously used by ACS only.
const POOL_TUNING = { max: 20, idleTimeoutMillis: 30000, connectionTimeoutMillis: 2000 };

function readSsl(certPath) {
  try {
    if (!fs.existsSync(certPath)) {
      logger.warn(`Database SSL certificate not found at ${certPath}. SSL will be disabled.`);
      return false;
    }
    return { ca: fs.readFileSync(certPath).toString() };
  } catch (error) {
    logger.error('Failed to read database SSL certificate', { error: error.message });
    return false;
  }
}

/**
 * @param {Object} [options]
 * @param {string} [options.certPath] CA bundle path; defaults to <cwd>/certs/us-gov-west-1-bundle.pem
 * @param {Object} [options.pool] extra pg Pool options (e.g. POOL_TUNING)
 * @param {boolean} [options.wrapErrors] validate query text and rethrow as 'Database query failed: ...'
 *   (NOTIFICATION behavior). When false, the original error is rethrown unchanged.
 * @returns {{query: Function, isAccessible: Function}}
 */
function createDb(options = {}) {
  const certPath = options.certPath
    || path.resolve(process.cwd(), 'certs/us-gov-west-1-bundle.pem');
  const wrapErrors = Boolean(options.wrapErrors);

  const pool = new Pool({
    user: config.get('db.user'),
    password: config.get('db.password'),
    host: config.get('db.host'),
    database: config.get('db.database'),
    port: config.get('db.port'),
    ...(options.pool || {}),
    ssl: readSsl(certPath)
  });

  pool.on('error', (err) => {
    logger.error('Unexpected database pool error', { error: err.message });
  });

  async function query(text, params) {
    let client;
    try {
      if (wrapErrors && !text) {
        throw new Error('Query text is required');
      }
      client = await pool.connect();
      return await client.query(text, params);
    } catch (error) {
      logger.error('Database query failed', {
        error: error.message,
        query: text,
        params: params ? '***' : undefined // params may contain sensitive data
      });
      if (wrapErrors) {
        throw new Error(`Database query failed: ${error.message}`);
      }
      throw error;
    } finally {
      if (client) {
        client.release();
      }
    }
  }

  async function isAccessible() {
    try {
      const client = await pool.connect();
      client.release();
      return true;
    } catch (e) {
      logger.error('Database connection check failed:', e);
      return false;
    }
  }

  return { query, isAccessible };
}

module.exports = { createDb, POOL_TUNING };
