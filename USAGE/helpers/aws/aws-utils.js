process.env.AWS_SDK_LOAD_CONFIG = true;
// Load the AWS SDK for Node.js
const AWS = require('aws-sdk')
const config = require('config')

const awsProfile = config.get('aws.profile')
const credentials = new AWS.SharedIniFileCredentials({profile: awsProfile})
const beautify = require('json-beautify')

// Set the region 
AWS.config.update({
    region: config.get('aws.region'),
    credentials
})

// Create SQS service object
const sqs = new AWS.SQS({
    apiVersion: '2012-11-05'
})

// Create Cloudwatch Logs object
/* const cloudwatchlogs = new AWS.CloudWatchLogs({
    apiVersion: '2014-03-28'
}) */

// Create DynamoDB object
const dynamodb = new AWS.DynamoDB({
    apiVersion: '2012-08-10'
})

module.exports = {
    async sqs_send_message(payload, sqsQueueUrlIn) {   
        const params = {
            MessageBody: payload,
            QueueUrl: sqsQueueUrlIn, 
          } 
        console.log("*** Sending Message to SQS ***")
        try {
            await sqs.sendMessage(params).promise()
            console.log(`The message is SENT successfully to : ${ params.QueueUrl}`)
        } catch (err) {
            console.log("An error occured")
            console.log(beautify(err, null, 2, 80))
            console.log(`The message was NOT SENT to : ${ params.QueueUrl}`)
        }
    },
    /*
    async search_cloudwatchlogs(logs, starttime) {  
        const params = {
            logGroupName: logs,
            startTime : starttime
          } 
        console.log(`*** Searching Cloudwatch Log group : ${ params.logGroupName } ***`)
        let res
        try {
            res = await cloudwatchlogs.filterLogEvents(params).promise()
            console.log("Returning searched logs")
            return res.events
        } catch (err) {
            console.log("An error occured")
            console.log(beautify(err, null, 2, 80))
        } 
    },
*/
    async query_dynamodb(params) {   
        console.log(`*** Querying DynamoDB : ${ params.TableName } ***`)
        return dynamodb.query(params).promise()
    }
}