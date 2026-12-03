/**
 * Error Metrics and Monitoring
 * Tracks errors, API failures, and test execution metrics
 */

const { writeFile } = require('fs').promises;
const logger = require('../logger');

class ErrorMetrics {
  constructor() {
    if (ErrorMetrics.instance) {
      // eslint-disable-next-line no-constructor-return
      return ErrorMetrics.instance;
    }

    this.metrics = {
      errors: [],
      apiCalls: {
        total: 0,
        successful: 0,
        failed: 0,
        byStatusCode: {},
        byEndpoint: {}
      },
      awsOperations: {
        total: 0,
        successful: 0,
        failed: 0,
        byService: {}
      },
      testExecution: {
        startTime: Date.now(),
        endTime: null,
        duration: null
      },
      errorsByType: {},
      errorsByCode: {},
      retries: {
        total: 0,
        successful: 0,
        failed: 0
      }
    };

    ErrorMetrics.instance = this;
  }

  /**
   * Record an error occurrence
   * @param {Error} error - The error object
   * @param {Object} context - Additional context
   */
  recordError(error, context = {}) {
    const errorRecord = {
      timestamp: new Date().toISOString(),
      name: error.name || 'Error',
      message: error.message,
      code: error.code,
      statusCode: error.statusCode,
      service: error.service,
      context,
      stack: error.stack
    };

    this.metrics.errors.push(errorRecord);

    // Count by type
    const errorType = error.name || 'UnknownError';
    this.metrics.errorsByType[errorType] = (this.metrics.errorsByType[errorType] || 0) + 1;

    // Count by code
    if (error.code) {
      this.metrics.errorsByCode[error.code] = (this.metrics.errorsByCode[error.code] || 0) + 1;
    }

    logger.debug('Error recorded in metrics', {
      type: errorType,
      code: error.code,
      totalErrors: this.metrics.errors.length
    });
  }

  /**
   * Record an API call
   * @param {Object} options - API call details
   */
  recordApiCall({ method, url, statusCode, duration, success, error = null }) {
    this.metrics.apiCalls.total++;

    if (success) {
      this.metrics.apiCalls.successful++;
    } else {
      this.metrics.apiCalls.failed++;
      if (error) {
        this.recordError(error, { method, url, statusCode });
      }
    }

    // Track by status code
    if (statusCode) {
      this.metrics.apiCalls.byStatusCode[statusCode] = 
        (this.metrics.apiCalls.byStatusCode[statusCode] || 0) + 1;
    }

    // Track by endpoint (extract path from URL)
    try {
      const urlPath = new URL(url).pathname;
      if (!this.metrics.apiCalls.byEndpoint[urlPath]) {
        this.metrics.apiCalls.byEndpoint[urlPath] = {
          total: 0,
          successful: 0,
          failed: 0,
          avgDuration: 0,
          durations: []
        };
      }

      const endpoint = this.metrics.apiCalls.byEndpoint[urlPath];
      endpoint.total++;
      endpoint[success ? 'successful' : 'failed']++;
      
      if (duration) {
        endpoint.durations.push(duration);
        endpoint.avgDuration = endpoint.durations.reduce((a, b) => a + b, 0) / endpoint.durations.length;
      }
    } catch (e) {
      // Invalid URL, skip endpoint tracking
    }
  }

  /**
   * Record an AWS operation
   * @param {Object} options - AWS operation details
   */
  recordAwsOperation({ service, operation, success, error = null }) {
    this.metrics.awsOperations.total++;

    if (success) {
      this.metrics.awsOperations.successful++;
    } else {
      this.metrics.awsOperations.failed++;
      if (error) {
        this.recordError(error, { service, operation });
      }
    }

    // Track by service
    if (!this.metrics.awsOperations.byService[service]) {
      this.metrics.awsOperations.byService[service] = {
        total: 0,
        successful: 0,
        failed: 0,
        operations: {}
      };
    }

    const serviceMetrics = this.metrics.awsOperations.byService[service];
    serviceMetrics.total++;
    serviceMetrics[success ? 'successful' : 'failed']++;

    // Track by operation
    if (operation) {
      if (!serviceMetrics.operations[operation]) {
        serviceMetrics.operations[operation] = { total: 0, successful: 0, failed: 0 };
      }
      serviceMetrics.operations[operation].total++;
      serviceMetrics.operations[operation][success ? 'successful' : 'failed']++;
    }
  }

  /**
   * Record a retry attempt
   * @param {boolean} success - Whether retry succeeded
   */
  recordRetry(success) {
    this.metrics.retries.total++;
    if (success) {
      this.metrics.retries.successful++;
    } else {
      this.metrics.retries.failed++;
    }
  }

  /**
   * Mark test execution as complete
   */
  completeExecution() {
    this.metrics.testExecution.endTime = Date.now();
    this.metrics.testExecution.duration = 
      this.metrics.testExecution.endTime - this.metrics.testExecution.startTime;
  }

  /**
   * Get current metrics summary
   * @returns {Object} Metrics summary
   */
  getSummary() {
    const totalErrors = this.metrics.errors.length;
    const totalApiCalls = this.metrics.apiCalls.total;
    const totalAwsOps = this.metrics.awsOperations.total;

    return {
      overview: {
        totalErrors,
        totalApiCalls,
        totalAwsOperations: totalAwsOps,
        apiSuccessRate: totalApiCalls > 0 
          ? `${((this.metrics.apiCalls.successful / totalApiCalls) * 100).toFixed(2)  }%`
          : 'N/A',
        awsSuccessRate: totalAwsOps > 0
          ? `${((this.metrics.awsOperations.successful / totalAwsOps) * 100).toFixed(2)  }%`
          : 'N/A',
        executionDuration: this.metrics.testExecution.duration 
          ? `${(this.metrics.testExecution.duration / 1000).toFixed(2)}s`
          : 'In progress'
      },
      errorsByType: this.metrics.errorsByType,
      errorsByCode: this.metrics.errorsByCode,
      topFailingEndpoints: this._getTopFailingEndpoints(5),
      topFailingAwsServices: this._getTopFailingAwsServices(5),
      retries: this.metrics.retries
    };
  }

  /**
   * Get top failing endpoints
   * @private
   */
  _getTopFailingEndpoints(limit = 5) {
    return Object.entries(this.metrics.apiCalls.byEndpoint)
      .map(([endpoint, stats]) => ({
        endpoint,
        failed: stats.failed,
        total: stats.total,
        failureRate: `${((stats.failed / stats.total) * 100).toFixed(2)  }%`
      }))
      .sort((a, b) => b.failed - a.failed)
      .slice(0, limit);
  }

  /**
   * Get top failing AWS services
   * @private
   */
  _getTopFailingAwsServices(limit = 5) {
    return Object.entries(this.metrics.awsOperations.byService)
      .map(([service, stats]) => ({
        service,
        failed: stats.failed,
        total: stats.total,
        failureRate: `${((stats.failed / stats.total) * 100).toFixed(2)  }%`
      }))
      .sort((a, b) => b.failed - a.failed)
      .slice(0, limit);
  }

  /**
   * Get detailed metrics report
   * @returns {Object} Full metrics
   */
  getDetailedReport() {
    return {
      ...this.metrics,
      summary: this.getSummary()
    };
  }

  /**
   * Export metrics to JSON file
   * @param {string} outputPath - Path to save metrics
   */
  async exportToFile(outputPath = 'reports/metrics.json') {
    try {
      const report = this.getDetailedReport();
      await writeFile(outputPath, JSON.stringify(report, null, 2));
      logger.info(`Metrics exported to ${outputPath}`);
      return outputPath;
    } catch (error) {
      logger.error('Failed to export metrics', { error: error.message });
      throw error;
    }
  }

  /**
   * Print metrics summary to console
   */
  printSummary() {
    const summary = this.getSummary();

    console.log(`\n${  '='.repeat(80)}`);
    console.log('ERROR METRICS & MONITORING SUMMARY');
    console.log('='.repeat(80));

    console.log('\n📊 Overview:');
    console.table(summary.overview);

    if (Object.keys(summary.errorsByType).length > 0) {
      console.log('\n❌ Errors by Type:');
      console.table(summary.errorsByType);
    }

    if (Object.keys(summary.errorsByCode).length > 0) {
      console.log('\n🔢 Errors by Code:');
      console.table(summary.errorsByCode);
    }

    if (summary.topFailingEndpoints.length > 0) {
      console.log('\n🌐 Top Failing API Endpoints:');
      console.table(summary.topFailingEndpoints);
    }

    if (summary.topFailingAwsServices.length > 0) {
      console.log('\n☁️  Top Failing AWS Services:');
      console.table(summary.topFailingAwsServices);
    }

    if (summary.retries.total > 0) {
      console.log('\n🔄 Retry Statistics:');
      console.table(summary.retries);
    }

    console.log(`${'='.repeat(80)  }\n`);
  }

  /**
   * Reset all metrics
   */
  reset() {
    this.metrics = {
      errors: [],
      apiCalls: {
        total: 0,
        successful: 0,
        failed: 0,
        byStatusCode: {},
        byEndpoint: {}
      },
      awsOperations: {
        total: 0,
        successful: 0,
        failed: 0,
        byService: {}
      },
      testExecution: {
        startTime: Date.now(),
        endTime: null,
        duration: null
      },
      errorsByType: {},
      errorsByCode: {},
      retries: {
        total: 0,
        successful: 0,
        failed: 0
      }
    };
  }

  /**
   * Get singleton instance
   */
  static getInstance() {
    if (!ErrorMetrics.instance) {
      // eslint-disable-next-line no-new
      new ErrorMetrics();
    }
    return ErrorMetrics.instance;
  }

  /**
   * Destroy singleton instance
   */
  static destroyInstance() {
    if (ErrorMetrics.instance) {
      ErrorMetrics.instance = null;
    }
  }
}

module.exports = ErrorMetrics;
