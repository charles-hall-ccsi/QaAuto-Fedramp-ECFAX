const { SQSClient, SendMessageCommand } = require('@aws-sdk/client-sqs');
const { DynamoDBClient, QueryCommand } = require('@aws-sdk/client-dynamodb');
const { fromIni } = require('@aws-sdk/credential-provider-ini');
const config = require('config');
const beautify = require('json-beautify');
const logger = require('../logger');

// Lazily initialize AWS SDK v3 clients so that simply requiring this module
// does not throw when AWS config (e.g. region) is absent for an env like prod.
let sqsClient;
let dynamodbClient;

function awsClientConfig () {
    const region = config.has('aws.region') ? config.get('aws.region') : undefined;
    if (!region) {
        throw new Error('AWS region is not configured for this environment (aws.region)');
    }
    const awsProfile = config.has('aws.profile') ? config.get('aws.profile') : undefined;
    return {
        region,
        ...(awsProfile ? { credentials: fromIni({ profile: awsProfile }) } : {})
    };
}

function getSqsClient () {
    if (!sqsClient) {
        sqsClient = new SQSClient(awsClientConfig());
    }
    return sqsClient;
}

function getDynamoDbClient () {
    if (!dynamodbClient) {
        dynamodbClient = new DynamoDBClient(awsClientConfig());
    }
    return dynamodbClient;
}

module.exports = {
    /**
     * Send a message to an SQS queue
     * @param {string} payload - Message payload (JSON string)
     * @param {string} sqsQueueUrlIn - SQS queue URL
     * @returns {Promise<void>}
     */
    async sqs_send_message(payload, sqsQueueUrlIn) {
        try {
            if (!payload) {
                throw new Error('payload is required');
            }
            if (!sqsQueueUrlIn) {
                throw new Error('sqsQueueUrlIn is required');
            }
            
            const params = {
                MessageBody: payload,
                QueueUrl: sqsQueueUrlIn, 
            }
            
            logger.info("*** Sending Message to SQS ***");
            
            const command = new SendMessageCommand(params);
            await getSqsClient().send(command);
            
            logger.info(`The message is SENT successfully to: ${params.QueueUrl}`);
        } catch (err) {
            logger.error("An error occurred while sending SQS message");
            logger.error(beautify(err, null, 2, 80));
            logger.error(`The message was NOT SENT to: ${sqsQueueUrlIn}`);
            throw new Error(`Failed to send SQS message: ${err.message}`);
        }
    },

    /**
     * Query DynamoDB table
     * @param {Object} params - DynamoDB query parameters
     * @returns {Promise<Object>} Query result
     */
    async query_dynamodb(params) {
        try {
            if (!params) {
                throw new Error('params is required');
            }
            if (!params.TableName) {
                throw new Error('TableName is required in params');
            }
            
            logger.info(`*** Querying DynamoDB: ${params.TableName} ***`);
            
            const command = new QueryCommand(params);
            return await getDynamoDbClient().send(command);
        } catch (err) {
            logger.error("An error occurred while querying DynamoDB");
            logger.error(beautify(err, null, 2, 80));
            throw new Error(`Failed to query DynamoDB: ${err.message}`);
        }
    }
};