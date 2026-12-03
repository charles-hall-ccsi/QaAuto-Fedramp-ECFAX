const delay = require('delay')
const { config, assert } = require('../common_libs');
const IRIS = require('../apis/IRIS')

const iris = new IRIS()

const accountId = config.get('account_details.account_id')
const inboundSubscriptionId = config.get('account_details.inbound_subscription_id')
const outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
const inboundServicekey = config.get('account_details.inbound_servicekey')
const outboundServicekey = config.get('account_details.outbound_servicekey')
const did = config.get('account_details.did')

/**
 * Assert the human-readable error message matches, but only for whichever
 * message field(s) the API actually returns. The EAPI 403 error schema was
 * reduced to only { error_code } for some auth failures (no developer_message
 * / user_message), so we tolerate their absence rather than asserting on
 * undefined fields.
 */
function assertMessageIfPresent(errorObj, expectedMessage) {
  const fields = ['developer_message', 'user_message', 'message']
  const present = fields.filter(f => errorObj[f] !== undefined)
  if (present.length === 0) {
    console.log(`No message field returned in error response (fields checked: ${fields.join(', ')}); asserting error_code only`)
    return
  }
  present.forEach(f => assert.equal(errorObj[f], expectedMessage, `${f} does not match expected error message`))
}

module.exports = {
  async notificationsApiResponseSuccess(result, queryParams, headers){
    assert.equal(result.status, 200)
    for(let i=0; i< result.body.count; i+=1){
      assert.hasAllKeys(result.body.items[i], ['fax_id', 'notify_id', 'fax_direction', 'fax_completed_timestamp', 'notify_type', 'notify_destination', 'sent_status'])
      if(queryParams.sent_status){
        assert.equal(result.body.items[i].sent_status, queryParams.sent_status.toUpperCase())
      }
      if(queryParams.after){
        const d1 = result.body.items[i].fax_completed_timestamp
        const d2 = queryParams.after
        const faxCompletedTimestampA = new Date(d1.substring(0,4), d1.substring(5,7)-1, d1.substring(8,10), d1.substring(11,13), d1.substring(14,16), d1.substring(17,19), d1.substring(20,23))
        const queryAfterTimestamp = new Date(d2.substring(0,4), d2.substring(5,7)-1, d2.substring(8,10), d2.substring(11,13), d2.substring(14,16), d2.substring(17,19), d2.substring(20,23))
        assert.afterOrEqualTime(faxCompletedTimestampA, queryAfterTimestamp)
      }
      if(queryParams.before){
        const d1 = result.body.items[i].fax_completed_timestamp
        const d3 = queryParams.before
        const faxCompletedTimestampB = new Date(d1.substring(0,4), d1.substring(5,7)-1, d1.substring(8,10), d1.substring(11,13), d1.substring(14,16), d1.substring(17,19), d1.substring(20,23))
        const queryBeforeTimestamp = new Date(d3.substring(0,4), d3.substring(5,7)-1, d3.substring(8,10), d3.substring(11,13), d3.substring(14,16), d3.substring(17,19), d3.substring(20,23))
        assert.beforeOrEqualTime(faxCompletedTimestampB, queryBeforeTimestamp)
      }
      if(headers['service-key']){
        switch (headers['service-key'].toString()){
          case inboundServicekey:
            assert.equal(result.body.items[i].fax_direction, 'INBOUND')
            // console.log("INBOUND")
            break
          case outboundServicekey:
            assert.equal(result.body.items[i].fax_direction, 'OUTBOUND')
            // console.log("OUTBOUND")
            break
          default:
            // console.log("ALERT1")
            break
        }
      }
      if(headers['subscription-id']){
        switch (headers['subscription-id'].toString()){
          case inboundSubscriptionId:
            assert.equal(result.body.items[i].fax_direction, 'INBOUND')
            // console.log("INBOUND2")
            break
          case outboundSubscriptionId:
            assert.equal(result.body.items[i].fax_direction, 'OUTBOUND')
            // console.log("OUTBOUND2")
            break
          default:
            // console.log("ALERT2")
            break
        }
      }
    }
  },

  async notificationsApiResponseError(result, filterCriteria, expectedStatusCode){
    let queryParams
    let headerParams
    
    assert.equal(result.status, expectedStatusCode)
    assert.hasAllKeys(result.body, ['correlation_id', 'errors'])
    switch (expectedStatusCode){
      case 403: {
        headerParams = filterCriteria
        const error403 = result.body.errors[0]
        assert.equal(error403.error_code.toUpperCase(), "FORBIDDEN")
        if(headerParams['service-key']) {
          assertMessageIfPresent(error403, `Service key ${headerParams['service-key']} is not valid or the user is not authorized to perform the requested actions on the service key.`)
          console.log("invalid servicekey validated")
        }
        else if(headerParams['subscription-id']) {
          assertMessageIfPresent(error403, `Subscription id ${headerParams['subscription-id']} is not valid or the user is not authorized to perform the requested actions on the subscription id.`)
          console.log("invalid subscription id validated")
        }
        else if(headerParams.Authorization) {
          assertMessageIfPresent(error403, `Full authentication is required to access this resource`)
          console.log("invalid access token validated")
        }
        break
      }

      case 400:
        queryParams = filterCriteria
        if(queryParams.sent_status){
          assert.equal(result.body.errors[0].developer_message, "Invalid 'sent_status' value, accepted: [SENT, QUEUED, SUCCESSFUL, FAILED, NOT_SENT].")
          assert.equal(result.body.errors[0].user_message, "Invalid 'sent_status' value, accepted: [SENT, QUEUED, SUCCESSFUL, FAILED, NOT_SENT].")
          console.log("invalid sent status validated")
        }
        else if(queryParams.after){
          assert.equal(result.body.errors[0].developer_message, "Invalid 'after' date format.")
          assert.equal(result.body.errors[0].user_message, "Invalid 'after' date format.")
          console.log("invalid after validated")
        }
        else if(queryParams.before){
          assert.equal(result.body.errors[0].developer_message, "Invalid 'before' date format.")
          assert.equal(result.body.errors[0].user_message, "Invalid 'before' date format.")
          console.log("invalid before validated")
        }
        else if(queryParams['pagination-limit'] < 0 ){ // pagination-limit is a header parameter
          assert.equal(result.body.errors[0].developer_message, "'pagination-limit' cannot be negative.")
          assert.equal(result.body.errors[0].user_message, "'pagination-limit' cannot be negative.")
          console.log("invalid pagination-limit validated")
        }
        else if(queryParams.fax_direction){ // pagination-limit is a header parameter
          assert.equal(result.body.errors[0].developer_message, "Parameter not supported")
          assert.equal(result.body.errors[0].user_message, "'Parameter not supported")
          console.log("invalid param validated")
        }
        else if(queryParams['pagination-limit'] > 0 ){ // pagination-limit is a header parameter
          assert.equal(result.body.errors[0].developer_message, "Invalid value passed in 'pagination-limit' header.")
          assert.equal(result.body.errors[0].user_message, "Invalid value passed in 'pagination-limit' header.")
          console.log("invalid pagination-limit validated")
        }
        break

      default:
        // console.log("ALERT3")
        break
    }
  },

  async validateSendfsSuccess (jobId)  {
    let sendfs = 0
    const result = await iris.getJob({jobId})
    let activityStatus
    let activityTransition
    for (const event of result.body.workflow_events) {
      if(event.activity === 'send-fs' && event.source === 'send-fs') {
        activityStatus = event.activity_state
        activityTransition = event.activity_transition
        sendfs = 1
      }
    }
    if (sendfs === 1){
      if(activityStatus !== "COMPLETE" || activityTransition !== "success"){
        console.log(`IRIS send-fs activity_status: ${activityStatus}, activity_transition: ${activityTransition}` )
        console.log(`*** Await 3 more minutes ***`)
        await delay (180000)
      }
    }
    else {
      assert.equal(sendfs, 1, "IRIS Fails before reaching send-fs activity")
    }
  },

  async validatePollerLogs (messagesPoller, repositoryId, webhookConfigs, emailConfigs, direction) {
    let faxNotfcnCount = 0
    let publishSNSCount = 0
    const totalExpectedPublishToSNSMsgCount = webhookConfigs.length + emailConfigs.length

    let expectedSubscriptionID
    let expectedEventType
    let direction2
    let direction3
    if(direction === "INBOUND") {
      expectedSubscriptionID = inboundSubscriptionId
      expectedEventType = "FSTOR_INBOUND_FAX_STORED"
      direction2 = "inbound"
      direction3 = "Inbound"
    }
    else if(direction === "OUTBOUND") {
      expectedSubscriptionID = outboundSubscriptionId
      expectedEventType = "FSTOR_OUTBOUND_FAX_COMPLETE"
      direction2 = "outbound"
      direction3 = "Outbound"
    }

    for(const hits of messagesPoller) {
       /* eslint no-underscore-dangle: ["error", { "allow": ["_source"] }] */
      const event = hits._source
      console.log(event.message)
      if(event.message.includes(`Sending ${direction3} fax notifications for accountId: ${accountId}, subscriptionId: ${expectedSubscriptionID}, repositoryId: ${repositoryId} with the following configurations`)) {
        console.log("faxNotfcnCount+1")
        this.validateSendFaxNotfcnMessage(event, webhookConfigs, emailConfigs)
        faxNotfcnCount+=1
      }
      if(event.message.includes(`Publishing message to SNS {"notify_info":{"EMAIL"`)) {
        console.log("publishSNSCount+1")
        assert.include(event.message, `"event_type":"${expectedEventType}"`)
        assert.include(event.message, `"account_info":{"account_id":"${accountId}","subscription_id":"${expectedSubscriptionID}","direction":"${direction2}"}`)
        assert.include(event.message, `"event_data":{"event_type":"FSTOR","repository_id":"${repositoryId}"`)
        assert.include(event.message, `"repository_status":"STORED"`)
        assert.include(event.message, `"direction":"${direction}"`)
        // assert.include(event.message, "\"fax_system\":\"ECFAX\"")
        publishSNSCount+=1
      }
      if(event.message.includes(`Publishing message to SNS {"notify_info":{"WEBHOOK"`)) {
        console.log("publishSNSCount+1")
        assert.include(event.message, `"event_type":"${expectedEventType}"`)
        assert.include(event.message, `"account_info":{"account_id":"${accountId}","subscription_id":"${expectedSubscriptionID}","direction":"${direction2}"}`)
        assert.include(event.message, `"event_data":{"event_type":"FSTOR","repository_id":"${repositoryId}"`)
        assert.include(event.message, `"repository_status":"STORED"`)
        assert.include(event.message, `"direction":"${direction}"`)
        publishSNSCount+=1
      }
    }
    assert.equal(faxNotfcnCount, 1, "No logs for - Sending fax notifications - event")
    assert.equal(publishSNSCount, totalExpectedPublishToSNSMsgCount, "Logs for - Publishing message to SNS - event do not match")
  },

  validateSendFaxNotfcnMessage (event, webhookConfigs, emailConfigs) {
    if(webhookConfigs.length > 0) {
      assert.include(event.message, "WEBHOOK")
      for(const element1 of webhookConfigs) {
        assert.include(event.message, element1.destination)
      } 
    }
    if(emailConfigs.length > 0) {
      assert.include(event.message, "EMAIL")
      for(const element3 of emailConfigs) {
        assert.include(event.message, element3.email_address)
      } 
    }
  },
     
  async validateWebhookLogs (messagesWebhook, repositoryId, webhookConfigs, direction) {
    let procMsgCount = 0
    let clientReqCount = 0
    let webhookCallCount = 0
    let clientResCount = 0
    let updateDdbCount = 0

    let expectedSubscriptionID
    let expectedEventType
    let expectedTransmissionStatus
    if(direction === "INBOUND") {
      expectedSubscriptionID = inboundSubscriptionId
      expectedEventType = "FSTOR_INBOUND_FAX_STORED"
      expectedTransmissionStatus = "null"
    }
    else if(direction === "OUTBOUND") {
      expectedSubscriptionID = outboundSubscriptionId
      expectedEventType = "FSTOR_OUTBOUND_FAX_COMPLETE"
      expectedTransmissionStatus = "COMPLETE"
    }

    for(const hits of messagesWebhook) {
      const event = hits._source
      console.log(event.message)
      if(event.message.includes("Processing event message")) {
        console.log("procMsgCount+1")
        assert.include(event.message, `repository_id: ${repositoryId}`)
        assert.include(event.message, `subscription_id: ${expectedSubscriptionID}`)
        assert.include(event.message, `event_type: ${expectedEventType}`)
        assert.include(event.message, `direction: ${direction}`)
        assert.include(event.message, `transmission_status: ${expectedTransmissionStatus}`)
        procMsgCount+=1
      }
      else if(event.message.includes("Sending notification to webhook destination")) {
        console.log("clientReqCount+1")
        clientReqCount+=1
      }
      else if(event.message.includes("Webhook successfully called:")) {
        console.log("Webhook successfully called:")
        assert.include(event.message, `repository_id: ${repositoryId}`)
        assert.include(event.message, `subscription_id: ${expectedSubscriptionID}`)
        assert.include(event.message, `event_type: ${expectedEventType}`)
        assert.include(event.message, `direction: ${direction}`)
        assert.include(event.message, `transmission_status: ${expectedTransmissionStatus}`)
        webhookCallCount+=1
      } 
      else if(event.message.includes("Client Webhook response: Execution Time")) {
        console.log("clientResCount+1")
        assert.include(event.message, "Processed SQS message")
        clientResCount+=1     
      }
      else if(event.message.includes("Updated notification status in data base")) {
        console.log("updateDdbCount+1")
        assert.include(event.message, `repository_id: ${repositoryId}`)
        assert.include(event.message, `subscription_id: ${expectedSubscriptionID}`)
        assert.include(event.message, `event_type: ${expectedEventType}`)
        assert.include(event.message, `direction: ${direction}`)
        assert.include(event.message, `transmission_status: ${expectedTransmissionStatus}`)
        assert.include(event.message, "status: SENT")
        updateDdbCount+=1
      }
    }
    assert.equal(procMsgCount, webhookConfigs.length, "No logs for - Processing event message - event")
    assert.equal(clientReqCount, webhookConfigs.length, "No logs for - Client WebHook request - event")
    assert.equal(webhookCallCount, webhookConfigs.length, "No logs for - Webhook successfully called - event")
    assert.equal(clientResCount, webhookConfigs.length, "No logs for - Client WebHook response - event")
    assert.equal(updateDdbCount, webhookConfigs.length, "No logs for - Updated notification status in data base - event")
  },

  async validateRouterLogs (messagesRouter, repositoryId, routerConfigs, direction) {
    let procMsgCount = 0
    let clientReqCount = 0
    let clientResCount = 0
    let updateDdbCount = 0

    let expectedServiceKey
    let expectedEventType
    let expectedTransmissionStatus
    if(direction === "INBOUND") {
      expectedServiceKey = inboundServicekey
      expectedEventType = "FSTOR_INBOUND_FAX_STORED"
      expectedTransmissionStatus = "null"
    }
    else if(direction === "OUTBOUND") {
      expectedServiceKey = outboundServicekey
      expectedEventType = "FSTOR_OUTBOUND_FAX_COMPLETE"
      expectedTransmissionStatus = "COMPLETE"
    }

    for(const hits of messagesRouter) {
      const event = hits._source
      console.log(event.message)
      if(event.message.includes("Processing event message")) {
        console.log("procMsgCount+1")
        assert.include(event.message, `repository_id: ${repositoryId}`)
        assert.include(event.message, `service_key: ${expectedServiceKey}`)
        assert.include(event.message, `event_type: ${expectedEventType}`)
        assert.include(event.message, `direction: ${direction}`)
        assert.include(event.message, `transmission_status: ${expectedTransmissionStatus}`)
        procMsgCount+=1
      }
      if(event.message.includes("Sending notification to router destination")) {
        console.log("clientReqCount+1")
        clientReqCount+=1
      }
      if(event.message.includes("Client Router response: Execution Time")) {
        console.log("clientResCount+1")
        assert.include(event.message, "Code 201 CREATED")
        clientResCount+=1            
      }
      if(event.message.includes("Updated notification status in data base")) {
        console.log("updateDdbCount+1")
        assert.include(event.message, `repository_id: ${repositoryId}`)
        assert.include(event.message, `service_key: ${expectedServiceKey}`)
        assert.include(event.message, `event_type: ${expectedEventType}`)
        assert.include(event.message, `direction: ${direction}`)
        assert.include(event.message, `transmission_status: ${expectedTransmissionStatus}`)
        assert.include(event.message, "status: SENT")
        updateDdbCount+=1
      }
    }
    assert.equal(procMsgCount, routerConfigs.length, "No logs for - Processing event message - event")
    assert.equal(clientReqCount, routerConfigs.length, "No logs for - Client Router request - event")
    assert.equal(clientResCount, routerConfigs.length, "No logs for - Client Router response - event")
    assert.equal(updateDdbCount, routerConfigs.length, "No logs for - Updated notification status in dynamodb to SENT - event")
  },

  async validateEmailLogs (messagesEmail, repositoryId, emailConfigs, direction) {
    let procMsgCount = 0
    let sendingEmailCount = 0
    let imgDownloadCount = 0
    let emailSentCount = 0
    let updateDdbCount = 0

    let expectedSubscriptionID
    let expectedEventType
    let expectedTransmissionStatus
    if(direction === "INBOUND") {
      expectedSubscriptionID = inboundSubscriptionId
      expectedEventType = "FSTOR_INBOUND_FAX_STORED"
      expectedTransmissionStatus = "null"
    }
    else if(direction === "OUTBOUND") {
      expectedSubscriptionID = outboundSubscriptionId
      expectedEventType = "FSTOR_OUTBOUND_FAX_COMPLETE"
      expectedTransmissionStatus = "COMPLETE"
    }

    for(const hits of messagesEmail) {
      const event = hits._source
      console.log(event.message)
      if(event.message.includes("Processing event message")){
        console.log("procMsgCount+1")
        assert.include(event.message, `repository_id: ${repositoryId}`)
        assert.include(event.message, `${expectedSubscriptionID}`)
        assert.include(event.message, `event_type: ${expectedEventType}`)
        assert.include(event.message, `direction: ${direction}`)
        assert.include(event.message, `transmission_status: ${expectedTransmissionStatus}`)
        procMsgCount+=1
      }
      if(event.message.includes("Sending email message")){
        console.log("sendingEmailCount+1")
        assert.include(event.message, `repository_id: ${repositoryId}`)
        assert.include(event.message, `destination_fax_number: ${did}`)
        assert.include(event.message, `direction: ${direction}`)
        sendingEmailCount+=1
      }
      if(event.message.includes(`PDF was downloaded from FSTOR API`)){
        console.log("imgDownloadCount+1")
        imgDownloadCount+=1
      }
      if(event.message.includes("Email successfully sent:")){
        console.log("emailSentCount+1")
        assert.include(event.message, `repository_id: ${repositoryId}`)
        assert.include(event.message, `${expectedSubscriptionID}`)
        assert.include(event.message, `event_type: ${expectedEventType}`)
        assert.include(event.message, `direction: ${direction}`)
        assert.include(event.message, `transmission_status: ${expectedTransmissionStatus}`)
        emailSentCount+=1
      }
      if(event.message.includes("Updated notification status in data base:")) {
        console.log("updateDdbCount+1")
        assert.include(event.message, `repository_id: ${repositoryId}`)
        assert.include(event.message, `subscriptionId: ${expectedSubscriptionID}`)
        assert.include(event.message, `event_type: ${expectedEventType}`)
        assert.include(event.message, `direction: ${direction}`)
        assert.include(event.message, `transmission_status: ${expectedTransmissionStatus}`)
        assert.include(event.message, "status: SENT")
        updateDdbCount+=1
      }
    }
    assert.equal(procMsgCount, emailConfigs.length, "No logs for - processing message - event")
    assert.equal(sendingEmailCount, emailConfigs.length, "No logs for - Sending email - event")
    if(direction === "INBOUND"){
      assert.equal(imgDownloadCount, emailConfigs.length, "No logs for - Image downloaded from FSTOR API - event")
    }
    assert.equal(emailSentCount, emailConfigs.length, "No logs for - Email successfully sent - event")
    assert.equal(updateDdbCount, emailConfigs.length, "No logs for - Updated notification status in data base to SENT - event")
  },

  async validate_ddb_results (dbres, repositoryId, correlationId, webhookConfigs, routerConfigs, emailConfigs) {
    let actualWebhookEntries = 0
    let actualRouterEntries = 0
    let actualEmailEntries = 0

    for(let i=0; i < dbres.Count; i+=1){
      console.log(JSON.stringify(dbres.Items[i]))
      assert.equal(dbres.Items[i].account_info.M.service_key.S, inboundServicekey)
      assert.equal(dbres.Items[i].account_info.M.account_id.S, accountId)
      assert.equal(dbres.Items[i].account_info.M.direction.S, "inbound")

      assert.equal(dbres.Items[i].correlation_id.S, correlationId)
      assert.equal(dbres.Items[i].fax_direction.S, "INBOUND")
      assert.equal(dbres.Items[i].sent_status.S, "SENT") 
      assert.equal(dbres.Items[i].event_type.S, "FSTOR_INBOUND_FAX_STORED")

      assert.equal(dbres.Items[i].event_data.M.repository_id.S, repositoryId)
      assert.equal(dbres.Items[i].event_data.M.fax_system.S, "ECFAX")
      assert.equal(dbres.Items[i].event_data.M.transmission_status.S, "COMPLETE")
      assert.equal(dbres.Items[i].event_data.M.repository_status.S, "STORED")

      if(dbres.Items[i].notify_type.S === "WEBHOOK") {
        actualWebhookEntries+=1
        this.validateDdbNotifyWebhook(dbres.Items[i], webhookConfigs)
      }
      else if(dbres.Items[i].notify_type.S === "ROUTER") {
        actualRouterEntries+=1
        this.validateDdbNotifyRouter(dbres.Items[i], routerConfigs)
      }
      else {
        actualEmailEntries+=1
        this.validateDdbNotifyEmail(dbres.Items[i], emailConfigs)
      }
    }
    assert.equal(webhookConfigs.length, actualWebhookEntries)
    assert.equal(routerConfigs.length, actualRouterEntries)
    assert.equal(emailConfigs.length, actualEmailEntries)
    assert.equal(dbres.Count, webhookConfigs.length + routerConfigs.length + emailConfigs.length)
  },

  async validateDdbNotifyWebhook (dbresItem, webhookConfigs) {
    assert.equal(dbresItem.notify_config.M.notify_type.S, "WEBHOOK")
    for(const element of webhookConfigs){
      if(dbresItem.notify_config.M.notify_config_id.N === element.notification_id){
        assert.equal(dbresItem.notify_config.M.notify_destination.S, element.destination)
        assert.equal(dbresItem.notify_destination.S, element.destination)
        break
      }
    }
  },

  async validateDdbNotifyRouter (dbresItem, routerConfigs) {
    assert.equal(dbresItem.notify_config.M.notify_type.S, "ROUTER")
    for(const element of routerConfigs){
      if(dbresItem.notify_config.M.notify_config_id.N === element.notification_id){
        assert.equal(dbresItem.notify_config.M.notify_destination.S,  element.destination)
        assert.equal(dbresItem.notify_destination.S,  element.destination)
        break
      }
    }
  },

  async validateDdbNotifyEmail (dbresItem, emailConfigs) {
    assert.equal(dbresItem.notify_type.S, "EMAIL")
    assert.equal(dbresItem.notify_config.M.notify_type.S, "EMAIL")
    for(const element of emailConfigs){
      if(dbresItem.notify_config.M.notify_destination.S === element.email_address){
        assert.equal(dbresItem.notify_destination.S, element.email_address)
        break
      }
    }
  }
}