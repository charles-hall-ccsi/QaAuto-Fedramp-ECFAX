const { faker } = require('@faker-js/faker');
const AWS = require('./aws');

const sqs = new AWS.SQS();

const listQueues = () => sqs.listQueues().promise();

const sendMessage = ({ message, queueUrl, messageAttributes = {} }) => {
  const params = {
    MessageBody: JSON.stringify(message),
    QueueUrl: queueUrl,
    MessageAttributes: messageAttributes
  };
  if (queueUrl.endsWith('.fifo')) {
    params.MessageGroupId = faker.random.uuid();
    params.MessageDeduplicationId = faker.random.uuid();
  }
  return sqs.sendMessage(params).promise();
};

const sendMessageBatch = ({ messages, queueUrl }) => {
  const entries = messages.map(message => ({
      Id: faker.random.uuid(),
      MessageBody: JSON.stringify(message)
    }));
  return sqs.sendMessageBatch({
    Entries: entries,
    QueueUrl: queueUrl
  }).promise();
};

const getQueueAttributes = ({ queueUrl }) => sqs.getQueueAttributes({
    QueueUrl: queueUrl,
    AttributeNames: ['All']
  }).promise();

module.exports = {
  listQueues,
  sendMessage,
  sendMessageBatch,
  getQueueAttributes
};
