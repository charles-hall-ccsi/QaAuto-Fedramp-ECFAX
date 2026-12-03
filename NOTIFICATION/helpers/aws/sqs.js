const { SQSClient, ListQueuesCommand, SendMessageCommand, SendMessageBatchCommand, GetQueueAttributesCommand } = require('@aws-sdk/client-sqs');
const { fromIni } = require('@aws-sdk/credential-provider-ini');
const config = require('config');
const { v4: uuidv4 } = require('uuid');
const logger = require('../logger');

// Lazily initialize the SQS client so that simply requiring this module does
// not throw when AWS config (e.g. region) is absent for an env like prod.
let sqsClient;

function getClient () {
  if (!sqsClient) {
    const region = config.has('aws.region') ? config.get('aws.region') : undefined;
    if (!region) {
      throw new Error('AWS region is not configured for this environment (aws.region)');
    }
    const awsProfile = config.has('aws.profile') ? config.get('aws.profile') : undefined;
    sqsClient = new SQSClient({
      region,
      ...(awsProfile ? { credentials: fromIni({ profile: awsProfile }) } : {})
    });
  }
  return sqsClient;
}

/**
 * List all SQS queues
 * @returns {Promise<Object>} List of queue URLs
 * @throws {Error} If listing fails
 */
const listQueues = async () => {
  try {
    const command = new ListQueuesCommand({});
    return await getClient().send(command);
  } catch (error) {
    logger.error('Failed to list SQS queues', { error: error.message });
    throw new Error(`Failed to list SQS queues: ${error.message}`);
  }
};

/**
 * Send a message to an SQS queue
 * @param {Object} options - Message options
 * @param {Object} options.message - Message body
 * @param {string} options.queueUrl - Queue URL
 * @param {Object} [options.messageAttributes={}] - Message attributes
 * @returns {Promise<Object>} Send message result
 * @throws {Error} If message or queueUrl is missing, or send fails
 */
const sendMessage = async ({ message, queueUrl, messageAttributes = {} }) => {
  try {
    if (!message) {
      throw new Error('message is required');
    }
    if (!queueUrl) {
      throw new Error('queueUrl is required');
    }
    
    const params = {
      MessageBody: JSON.stringify(message),
      QueueUrl: queueUrl,
      MessageAttributes: messageAttributes
    };
    
    if (queueUrl.endsWith('.fifo')) {
      params.MessageGroupId = uuidv4();
      params.MessageDeduplicationId = uuidv4();
    }
    
    const command = new SendMessageCommand(params);
    return await getClient().send(command);
  } catch (error) {
    logger.error('Failed to send SQS message', { error: error.message, queueUrl });
    throw new Error(`Failed to send SQS message: ${error.message}`);
  }
};

/**
 * Send multiple messages to an SQS queue in batch
 * @param {Object} options - Batch options
 * @param {Array<Object>} options.messages - Array of message objects
 * @param {string} options.queueUrl - Queue URL
 * @returns {Promise<Object>} Send batch result
 * @throws {Error} If messages or queueUrl is missing, or send fails
 */
const sendMessageBatch = async ({ messages, queueUrl }) => {
  try {
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      throw new Error('messages must be a non-empty array');
    }
    if (!queueUrl) {
      throw new Error('queueUrl is required');
    }
    
    const entries = messages.map(message => ({
        Id: uuidv4(),
        MessageBody: JSON.stringify(message)
      }));
      
    const command = new SendMessageBatchCommand({
      Entries: entries,
      QueueUrl: queueUrl
    });
    
    return await getClient().send(command);
  } catch (error) {
    logger.error('Failed to send SQS message batch', { 
      error: error.message, 
      queueUrl, 
      messageCount: messages?.length 
    });
    throw new Error(`Failed to send SQS message batch: ${error.message}`);
  }
};

/**
 * Get attributes of an SQS queue
 * @param {Object} options - Queue options
 * @param {string} options.queueUrl - Queue URL
 * @returns {Promise<Object>} Queue attributes
 * @throws {Error} If queueUrl is missing or request fails
 */
const getQueueAttributes = async ({ queueUrl }) => {
  try {
    if (!queueUrl) {
      throw new Error('queueUrl is required');
    }
    
    const command = new GetQueueAttributesCommand({
      QueueUrl: queueUrl,
      AttributeNames: ['All']
    });
    
    return await getClient().send(command);
  } catch (error) {
    logger.error('Failed to get SQS queue attributes', { error: error.message, queueUrl });
    throw new Error(`Failed to get SQS queue attributes: ${error.message}`);
  }
};

module.exports = {
  listQueues,
  sendMessage,
  sendMessageBatch,
  getQueueAttributes
};
