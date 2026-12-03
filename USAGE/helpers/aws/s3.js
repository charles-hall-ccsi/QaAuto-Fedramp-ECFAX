const AWS = require('./index');
const { AwsServiceError, ErrorHandler } = require('../errors');
const logger = require('../logger');

class S3Utils {
  constructor() {
    this.s3 = new AWS.S3({});
  }

  /**
   * Checks if a file exists in S3
   * @param {string} bucketName - The S3 bucket name
   * @param {string} expectedFileName - The full file path in S3
   * @returns {Promise<boolean>}
   * @throws {AwsServiceError} If the file does not exist or operation fails
   */
  async validateFileExists(bucketName, expectedFileName) {
    return ErrorHandler.handleAwsOperation(
      async () => {
        try {
          await this.s3.headObject({ 
            Bucket: bucketName, 
            Key: expectedFileName 
          }).promise();
          
          logger.info(`File found in S3: ${expectedFileName}`, {
            bucket: bucketName,
            key: expectedFileName
          });
          
          return true;
        } catch (error) {
          // Handle both 404 (NotFound) and 400 (Bad Request) as file not found
          // 400 can occur when checking for a file that doesn't exist yet
          if (error.code === 'NotFound' || error.statusCode === 404 || error.statusCode === 400) {
            throw new AwsServiceError(
              `File not found in S3: ${expectedFileName}`,
              's3',
              error,
              { bucket: bucketName, key: expectedFileName }
            );
          }
          throw error;
        }
      },
      's3',
      { operation: 'validateFileExists', bucket: bucketName, key: expectedFileName }
    );
  }

  /**
   * Tests S3 connection
   * @returns {Promise<boolean>}
   */
  async isConnected() {
    try {
      await this.s3.listBuckets().promise();
      logger.info('S3 connection successful');
      return true;
    } catch (error) {
      logger.error('S3 connection failed', {
        error: error.message,
        code: error.code
      });
      return false;
    }
  }

  /**
   * Gets an object from S3
   * @param {string} bucketName - The S3 bucket name
   * @param {string} key - The object key
   * @returns {Promise<Object>}
   * @throws {AwsServiceError}
   */
  async getObject(bucketName, key) {
    return ErrorHandler.handleAwsOperation(
      async () => {
        const result = await this.s3.getObject({
          Bucket: bucketName,
          Key: key
        }).promise();
        
        logger.info(`Retrieved object from S3: ${key}`, {
          bucket: bucketName,
          contentLength: result.ContentLength
        });
        
        return result;
      },
      's3',
      { operation: 'getObject', bucket: bucketName, key }
    );
  }

  /**
   * Lists objects in S3 bucket with prefix
   * @param {string} bucketName - The S3 bucket name
   * @param {string} prefix - The prefix to filter objects
   * @returns {Promise<Array>}
   * @throws {AwsServiceError}
   */
  async listObjects(bucketName, prefix = '') {
    return ErrorHandler.handleAwsOperation(
      async () => {
        const result = await this.s3.listObjectsV2({
          Bucket: bucketName,
          Prefix: prefix
        }).promise();
        
        logger.info(`Listed objects in S3 bucket: ${bucketName}`, {
          prefix,
          count: result.Contents?.length || 0
        });
        
        return result.Contents || [];
      },
      's3',
      { operation: 'listObjects', bucket: bucketName, prefix }
    );
  }
}

module.exports = S3Utils;
