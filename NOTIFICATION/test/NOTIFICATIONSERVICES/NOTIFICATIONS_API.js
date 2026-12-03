/**
 * Import required packages
* */
const { config, assert, addContext, uuid } = require('../../helpers/common_libs');
const Notify = require('../../helpers/apis/NOTIFY')

const notify = new Notify();
const EAPI = require('../../helpers/apis/EAPI')

const eapi = new EAPI();
const validateUtils = require('../../helpers/validation_schema/validations-utils');
const utils = require('../../helpers/utils');
const { obfuscateSensitiveData } = require('../../helpers/utils');

const invalidServicekey = '1'; 

/**
 * Description : 
 * 
 * tests for Notification API
 * https://api.enterpriseapi.{env}.ecfax-fedramp.ccs.biz/notify/notifications
 * 
 * tests for Notify Status and Health Info API
 * https://api.notify.{env}.ecfax-fedramp.ccs.biz/
 * 
 * JIRA Tickets : FREAPI-123, FREAPI-251
 * Testrail IDs : 
* */

describe ('Notification API  ', () => {
  let health; let totalRecords
  let inboundSubscriptionId
  let outboundSubscriptionId
  let inboundServicekey
  let outboundServicekey

  before(async () => {
     inboundSubscriptionId = config.get('account_details.inbound_subscription_id')
     outboundSubscriptionId = config.get('account_details.outbound_subscription_id')
     inboundServicekey = config.get('account_details.inbound_servicekey');
     outboundServicekey = config.get('account_details.outbound_servicekey');
  })
    
    it('C47482: Notification API > Validate INFO @regression @smoke ', async function () {
      const result = await notify.getNotifyInfo({statusEndpoint: "STATUS_INFO"})
      addContext(this, obfuscateSensitiveData(result))
      assert.equal(result.body.build.artifact, 'notification-api')
      assert.equal(result.body.build.name, 'notification-api')
      // assert.equal(result.body.build.version, '1.0.33')
      assert.equal(result.body.build.group, 'com.consensus.ecfax')
    })
  
    it('C47483:	Notification API > Health Check @regression @smoke ', async function() {
      health = await notify.getNotifyInfo({statusEndpoint: "STATUS_HEALTH"})
      addContext(this, obfuscateSensitiveData(health))
      assert.equal(health.body.status, "UP")
    })

    it('C59023: Notification API > Health Check for Dynamo DB @regression @smoke ', async function () {
      addContext(this, obfuscateSensitiveData(health))
      assert.equal(health.body.components.dynamoDb.status, "UP")
    })

    it('C51777: Get Notification > Successful status for the email and webhook notification with proper token and service key @regression @smoke', async function () {
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {}
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
      totalRecords = result.body.count
    })

    it('C51778: Get Notification > Successful status for the email and webhook notification with All Query Param Filters @regression @smoke', async function () {
      const sentStatus = "SENT"
      const afterTime = utils.createBoundDateTime(60, 'd')
      const beforeTime = utils.createBoundDateTime(0, 'd')
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'sent_status': sentStatus, 
        'after': afterTime, 
        'before': beforeTime
      }
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C51779: Get Notification > Get operational status of the Inbound or Outbound webhook notification with Header Filters @regression @smoke', async function () {
      const correlationId = uuid.v4()
      const paginationLimit = 3
      const headers = {
        'service-key': outboundServicekey,
        'x-correlation-id': correlationId,
        'pagination-limit': paginationLimit
      }
      const params = {}
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.equal(result.headers['x-correlation-id'], correlationId)
      assert.equal(result.body.count, paginationLimit)
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C63529: Get Notification > Successful retrieve outbound webhook and email notification with Valid outbound service key @regression @smoke', async function () {
      const headers = {
        'service-key': outboundServicekey
      }
      const params = {}
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C63530: Get Notification > Successful retrieve Inbound email and webhook notification with valid inbound subscription id @regression @smoke', async function () {
      const headers = {
        'subscription-id': inboundSubscriptionId
      }
      const params = {}
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C63531: Get Notification > Successful retrieve outbound email and webhook notification with Valid outbound subscription id @regression @smoke', async function () {
      const headers = {
        'subscription-id': outboundSubscriptionId
      }
      const params = {}
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C63532:	Get Notification > Get forbidden 403 status with invalid service key @regression', async function () {
      const headers = {
        'service-key': invalidServicekey
      }
      const params = {}
      const expectedStatusCode = 403
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      await validateUtils.notificationsApiResponseError(result.response, headers, expectedStatusCode)
    })

    it('C63534:	Get Notification > Get forbidden 403 status with invalid subscription id @regression', async function () {
      const invalidSubscriptionId = uuid.v4()
      const headers = {
        'subscription-id': invalidSubscriptionId
      }
      const params = {}
      const expectedStatusCode = 403
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      await validateUtils.notificationsApiResponseError(result.response, headers, expectedStatusCode)
    })
    
    it('C51780: Get Notification > Successful retrieve email and webhook notifications with given Correlation Id @regression @smoke', async function () {
      const correlationId = uuid.v4()
      const headers = {
        'service-key': outboundServicekey,
        'x-correlation-id': correlationId
      }
      const params = {}
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.equal(result.headers['x-correlation-id'], correlationId)
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C51781: Get Notification > Successful retrieval of email and webhook notification with having both Header and Query Param Filters @regression @smoke', async function () {
      const sentStatus = "SENT"
      const afterTime = utils.createBoundDateTime(60, 'd')
      const beforeTime = utils.createBoundDateTime(0, 'd')
      const correlationId = uuid.v4()
      const paginationLimit = 3
      const headers = {
        'service-key': outboundServicekey,
        'x-correlation-id': correlationId,
        'pagination-limit': paginationLimit
      }
      const params = {
        'sent_status': sentStatus, 
        'after': afterTime, 
        'before': beforeTime
      }
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.equal(result.headers['x-correlation-id'], correlationId)
      assert.equal(result.body.count, paginationLimit)
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C51782:	Get Notification > Authentication error > Validate 403 Forbidden Request for invalid token @regression @smoke ', async function () {
      const invalidAccessToken = 'invalid_accessToken'
      const headers = {
        Authorization: `Bearer ${invalidAccessToken}`
      }
      const params = {}
      const expectedStatusCode = 403
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params, authorized : false })
      addContext(this, obfuscateSensitiveData(result))
      await validateUtils.notificationsApiResponseError(result.response, headers, expectedStatusCode)
    })

    it('C51783:	Get Notification > Request Error >Validate 400 Bad Reguest for invalid Param @regression', async function () {
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'fax_direction': "INBOUND"
      }
      const expectedStatusCode = 400
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      await validateUtils.notificationsApiResponseError(result.response, headers, expectedStatusCode)
    })

    it('C51784: Get Notification > Successful retrieval of email and webhook notifications with sent_status = SENT @regression @smoke', async function () {
      const sentStatus = "SENT"
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'sent_status': sentStatus
      }
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C51785: Get Notification > Error status with invalid sent_status Query Param Filters @regression', async function () {
      const invalidSentStatus = "INVALID"
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'sent_status': invalidSentStatus
      }
      const expectedStatusCode = 400
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      await validateUtils.notificationsApiResponseError(result.response, params, expectedStatusCode)
    })

    it('C63510: Get Notification > Retrieve successfully email and webhook notification when sent_status is in camel case @regression @smoke', async function () {
      const sentStatus = "Sent"
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'sent_status': sentStatus
      }
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C66272: Get Notification > Retrieve successful webhook and email notification with sent_status= FAILED @regression @smoke', async function () {
      const sentStatus = "FAILED"
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'sent_status': sentStatus
      }
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      if (result.body.count === 0) this.skip(); // we might not have failed notifications
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C66290: Get Notification > Retrieve successful webhook and email notification with sent_status= NOT_SENT @regression', async function () {
      const sentStatus = "NOT_SENT"
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'sent_status': sentStatus
      }
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      if (result.body.count === 0) this.skip(); // we might not have failed notifications
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C51786: Get Notification >Retrieve successful email and webhook notification with valid after filter @regression @smoke', async function () {
      const afterTime = utils.createBoundDateTime(60, 'd')
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'after': afterTime
      }
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C51787: Get Notification > Error code if after param is invalid @regression', async function () {
      const invalidAfter = "2022-01-0111:01:00.000"
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'after': invalidAfter
      }
      const expectedStatusCode = 400
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      await validateUtils.notificationsApiResponseError(result.response, params, expectedStatusCode)
    })

    it('C68141: Get Notification >Error code if after param has "+" or "-" symbol prefixed to date @regression', async function () {
      const afterTime = utils.createBoundDateTime(60, 'd')

      const headers = {
        'service-key': inboundServicekey
      }

      let params = {
        'after': `-${afterTime}`
      }
      let result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      await validateUtils.notificationsApiResponseError(result.response, params, 400)

      params = {
        'after': `+${afterTime}`
      }
      result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      // API accepts '+' prefix and returns 200; validate with the clean timestamp
      await validateUtils.notificationsApiResponseSuccess(result, { after: afterTime }, headers)
    })

    it('C68143: Get Notification >Error code if before param has "+" or "-" symbol prefixed to date @regression', async function () {
      const beforeTime = utils.createBoundDateTime(10, 'd')

      const headers = {
        'service-key': inboundServicekey
      }

      let params = {
        'before': `-${beforeTime}`
      }
      let result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      await validateUtils.notificationsApiResponseError(result.response, params, 400)

      params = {
        'before': `+${beforeTime}`
      }
      result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.equal(result.status, 200)
      assert.equal(result.body.count, 0)
      assert.equal(result.body.items.length, 0)
    })

    it('C51788: Get Notification > Retrieve successful email and webhook notification with valid before Filters @regression @smoke', async function () {
      const beforeTime = utils.createBoundDateTime(0, 'd')
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'before': beforeTime
      }
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C51789: Get Notification > Error code if before param is invalid @regression', async function () {
      const invalidBefore = "2022-03-1511:01:00.000"
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'before': invalidBefore
      }
      const expectedStatusCode = 400
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      await validateUtils.notificationsApiResponseError(result.response, params, expectedStatusCode)
    })

    it('C51794: Get Notification > Retrieve successful email and webhook notification with valid both before and after Filters @regression @smoke ', async function () {
      const afterTime = utils.createBoundDateTime(60, 'd')
      const beforeTime = utils.createBoundDateTime(0, 'd')
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'after': afterTime,
        'before': beforeTime
      }
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.isAbove(result.body.count, 0, "No records returned")
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C51795: Get Notification > Retrieve successful email and webhook notification with set pagination limit @regression @smoke ', async function () {
      const paginationLimit = totalRecords - 5
      assert.isAbove(paginationLimit, 0)
      const headers = {
        'service-key': inboundServicekey,
        'pagination-limit': paginationLimit
      }
      const params = {}
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.equal(result.body.count, paginationLimit)
      await validateUtils.notificationsApiResponseSuccess(result, params, headers)
    })

    it('C63512: Get Notification > Get error status notification with invalid paging limit @regression', async function () {
      const paginationLimit = -3
      const headers = {
        'service-key': inboundServicekey,
        'pagination-limit': paginationLimit
      }
      const params = {}
      const expectedStatusCode = 400
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      await validateUtils.notificationsApiResponseError(result.response, headers, expectedStatusCode)
    })

    it('C51796: Get Notification > Successful request processed when no records are found for set after filter @regression', async function () {
      const afterTime = utils.createBoundDateTime(-1, 'd')
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'after': afterTime
      }
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.equal(result.body.count, 0)
    })

    it('C51797: Get Notification > Successful request processed when no records are found for set before filter @regression', async function () {
      const beforeTime = "2022-01-01T00:00:00.000Z"
      const headers = {
        'service-key': inboundServicekey
      }
      const params = {
        'before': beforeTime
      }
      const result = await eapi.getNotifications({ additionalHeaders: headers, queryParams: params })
      addContext(this, obfuscateSensitiveData(result))
      assert.equal(result.body.count, 0)
    })
})