const AcsAPI = require('../../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../../helpers/apis/ACS/1.1/db_crud_operations');
const IdentityAPI = require('../../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../../helpers/apis/Identity/1.1/db_crud_operations');
const { config, expect, faker } = require('../../../helpers/common_libs');
const { sleep, waitUntil, skipIfNoAws } = require('../../../helpers/utils');
const auditLogSchema = require('../../../helpers/apis/ACS/1.1/validation_schema/auditLog');
const { expectEntitiesContain, normalizeEntities, countEntitiesByName } = require('../../../helpers/apis/ACS/1.1/validation_schema/auditLogEntities');
const { skipIfNoServiceToken } = require('../../../helpers/apis/Identity/1.1/setupHelpers');
const CWLUtils = require('../../../helpers/aws/cwl');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();
const identityDbCrudAPI = new IdentityDbCrudAPI();

// Audit-log propagation polling (replaces a fixed 180s sleep). A short head start, then
// re-fetch logs every interval until all expected correlation ids appear, up to the max.
const AUDIT_LOG_INITIAL_WAIT_MS = 20000;
const AUDIT_LOG_MAX_WAIT_MS = 180000;
const AUDIT_LOG_CHECK_INTERVAL_MS = 15000;
// let principalId = config.get('account_details.principal_id');

// const moose = require('../../../helpers/jwt')

let outboundServiceId 
let inboundServiceId
let QAAUTO_PRINCIPAL

describe('Audit Logs @audit', () => {
  // let firstName;
  // let lastName;
  let userToken;
  // let principalId

  after('delete created test data', async () => {
    await acsDbCrudAPI.deleteAccountsAndRelatedData(acsAPI.created_account_ids);
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(identityAPI.created_principal_ids);
  });

  before('create a principal and generate a token for it', async function auditSetup() {
    // The AUDIT_LOGS suite reads audit entries from AWS CloudWatch. Skip the whole suite
    // when AWS is unavailable in the target environment (e.g. preprod has no AWS access)
    // instead of failing in setup with an opaque AWS error.
    if (skipIfNoAws(this)) return;
    outboundServiceId = config.get('account_details.outbound_service_id');
    inboundServiceId = config.get('account_details.inbound_service_id');
    QAAUTO_PRINCIPAL = config.get('account_details.principal_id');

    // Use the configured QA automation JWT directly. Previously this hook created a
    // PLATFORM_ADMIN/TENANT_ADMIN principal and minted a token for it, but that token
    // was immediately overwritten by the config JWT below (so it was never used), and
    // the mint call fails with 403 when the ACS Identity service token is unavailable
    // (GET_FROM_ENV=true mode).
    userToken = config.get('apis.jwt.access_token');
  });

  context('tests', () => {
    let allAccountConfigAPILogs;
    let allIdentityAPILogs;
    let C62056 = {};
    let C62293 = {};
    let C62294 = {};
    let C62057 = {};
    let C62338 = {};
    let C62365 = {};
    let C62378 = {};
    let C62272 = {};
    let C62273 = {};
    let C48631 = {};
    let C48667 = {};
    let C48379  = {};

    before('make all http calls', async function makeAllHttpCalls() {
      // Skip when AWS is unavailable (this hook fetches audit logs from CloudWatch).
      if (skipIfNoAws(this)) return;
      // Subtract 5 seconds to account for clock skew between local machine and server
      const TEST_START_TIME = new Date().getTime() - 5000;

      // SCENARIO ID: C62056
      try {
        // make a postAccount request
        C62056.response = await acsAPI.postAccount({
          additionalHeaders: { authorization: `Bearer ${userToken}` }
        });
      } catch (e) {
        C62056 = e;
      }

      // SCENARIO ID: C62293
      try {
        // create an account
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        C62293.accountId = accountId;
        const newAccountName = `ACS Test Account (can be deleted) ${faker.string.uuid()}`;
        C62293.newAccountName = newAccountName;
        // make a patchAccount request
        C62293.response = await acsAPI.patchAccount({
          accountId,
          payload: [{
            op: 'replace',
            path: '/name',
            value: newAccountName
          }],
          additionalHeaders: { authorization: `Bearer ${userToken}` }
        });
      } catch (e) {
        C62293 = e;
      }

      // SCENARIO ID: C62294
      try {
        // create an account
        const { body: { account_id: accountId, name: accountName } } = await acsAPI.postAccount();
        C62294.accountId = accountId;
        C62294.accountName = accountName;
        // create an OUTBOUND subscription
        const { body: { subscription_id: outboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId
        });
        C62294.outboundSubscriptionId = outboundSubscriptionId;
        // create an INBOUND subscription
        let faxNumber;
        try {
          const getFaxnumbersByTenantIdResponse = await acsAPI.getFaxnumbersByTenantId({ status: 'AVAILABLE' });
          faxNumber = getFaxnumbersByTenantIdResponse.body.fax_numbers[0].did_number;
        } catch (e) {
          faxNumber = await acsAPI.getFaxNumber({ status: 'AVAILABLE' });
        }
        C62294.faxNumber = faxNumber;
        const { body: { subscription_id: inboundSubscriptionId } } = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId,
          faxNumber
        });
        C62294.inboundSubscriptionId = inboundSubscriptionId;
        // create a principal
        const { body: { principal_id: principalId } } = await identityAPI.postPrincipal();
        C62294.principalId = principalId;
        // add the principal to the account
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        // assign the principal to the INBOUND subscription
        await acsAPI.postSubscriptionPrincipal({
          subscriptionId: inboundSubscriptionId,
          principalId
        });
        // make a deleteAccount request
        C62294.response = await acsAPI.deleteAccount({
          accountId,
          forceDelete: true,
          additionalHeaders: { authorization: `Bearer ${userToken}` }
        });
      } catch (e) {
        C62294 = e;
      }

      // SCENARIO ID: C62057
      try {
        // make a postPrincipal request
        C62057.response = await identityAPI.postPrincipal({
          roles: ['USER']
        });
      } catch (e) {
        C62057 = e;
      }

      // SCENARIO ID: C62338
      try {
        // create a principal
        const { body: { principal_id: principalId } } = await identityAPI.postPrincipal();
        C62338.principalId = principalId;
        const newDisplayName = `${faker.person.firstName()} ${faker.person.lastName()}`;
        C62338.newDisplayName = newDisplayName;
        // make a patchPrincipal request
        C62338.response = await identityAPI.patchPrincipal({
          principalId,
          payload: [{
            op: 'replace',
            path: '/display_name',
            value: newDisplayName
          }],
          additionalHeaders: { authorization: `Bearer ${userToken}` }
        });
      } catch (e) {
        C62338 = e;
      }

      // SCENARIO ID: C62365
      try {
        // create an account
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        C62365.accountId = accountId;
        // create a principal
        const { body: { principal_id: principalId } } = await identityAPI.postPrincipal();
        C62365.principalId = principalId;
        // add the principal to the account
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        // make a postSubscription request
        C62365.response = await acsAPI.postSubscription({
          accountId,
          serviceId: outboundServiceId,
          subscribers: [{
            principal_id: principalId,
            entitlements: 'CREATE,READ,UPDATE'
          }],
          additionalHeaders: { authorization: `Bearer ${userToken}` }
        });
      } catch (e) {
        C62365 = e;
      }

      // SCENARIO ID: C62378
      try {
        // create an account
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        C62378.accountId = accountId;
        // create a principal
        const { body: { principal_id: principalId } } = await identityAPI.postPrincipal();
        C62378.principalId = principalId;
        // add the principal to the account
        await acsAPI.postAccountPrincipal({
          accountId,
          principalId,
          roles: ['USER']
        });
        // get available fax number
        let faxNumber;
        try {
          const getFaxnumbersByTenantIdResponse = await acsAPI.getFaxnumbersByTenantId({ status: 'AVAILABLE' });
          faxNumber = getFaxnumbersByTenantIdResponse.body.fax_numbers[0].did_number;
        } catch (e) {
          faxNumber = await acsAPI.getFaxNumber({ status: 'AVAILABLE' });
        }
        C62378.faxNumber = faxNumber;
        // make a postSubscription request
        C62378.response = await acsAPI.postSubscription({
          accountId,
          serviceId: inboundServiceId,
          faxNumber,
          subscribers: [{
            principal_id: principalId,
            entitlements: 'CREATE,READ,UPDATE'
          }],
          additionalHeaders: { authorization: `Bearer ${userToken}` }
        });
      } catch (e) {
        C62378 = e;
      }

      // SCENARIO ID: C62272
      try {
        // create a principal
        const { body: { principal_id: principalId, display_name: displayName } } = await identityAPI.postPrincipal();
        C62272.principalId = principalId;
        C62272.displayName = displayName;
        // make a postMintUserToken request
        C62272.response = await identityAPI.postMintUserToken({
          principalId
        });
      } catch (e) {
        C62272 = e;
      }

      // SCENARIO ID: C62273
      try {
        const principalIdInvalid = '11111111-1111-1111-1111-111111111111';
        C62273.principalId = principalIdInvalid;
        // make a postMintUserToken request
        C62273.response = await identityAPI.postMintUserToken({
          principalId: principalIdInvalid,
          allowErrors: true
        });
      } catch (e) {
        C62273 = e;
      }

      // SCENARIO ID: C48631
      try {
        // create an account
        const { body: { account_id: accountId } } = await acsAPI.postAccount();
        C48631.accountId = accountId;
        // make a getAccount request
        C48631.response = await acsAPI.getAccount({
          accountId,
          additionalHeaders: { authorization: `Bearer ${userToken}` }
        });
      } catch (e) {
        C48631 = e;
      }

      // SCENARIO ID: C48667
      try {
        // create an account
        const { body: { name: existentAccountName } } = await acsAPI.postAccount();
        C48667.existentAccountName = existentAccountName;
        // make a postAccount request
        C48667.response = await acsAPI.postAccount({
          name: existentAccountName,
          additionalHeaders: { authorization: `Bearer ${userToken}` },
          allowErrors: true
        });
      } catch (e) {
        C48667 = e;
      }

      // SCENARIO ID: C48379
      try {        
        // send mail to principal
        C48379.response = await identityAPI.sendWelcomeMail({
          principalId : config.get('account_details.principal_id'),
          additionalHeaders: { authorization: `Bearer ${userToken}` }
        });
      } catch (e) {
        C48379 = e;
      }

      // Audit logs land in CloudWatch asynchronously after the operations above. Rather
      // than sleep a fixed 180s (slow, and long enough for the AWS session token to lapse
      // mid-wait), poll: re-fetch the logs on an interval until every correlation id we
      // expect to have produced a log has appeared, or the budget is exhausted.
      console.log(`[DEBUG] TEST_START_TIME: ${TEST_START_TIME} (${new Date(TEST_START_TIME).toISOString()})`);

      // Correlation ids of the operations that SHOULD produce an audit log, per service.
      // Only include scenarios that actually got a response (a failed/skipped scenario
      // stored an error and is excluded; its own test will surface the failure).
      const correlationIdOf = (scenario) => {
        const res = scenario && scenario.response;
        if (!res) return undefined;
        // success responses expose headers directly; thrown superagent errors nest them.
        const headers = (res.headers) || (res.response && res.response.headers);
        return headers && (headers['x-correlation-id'] || headers['correlation-id']);
      };
      const expectedAccountConfigIds = [C62056, C62293, C62294].map(correlationIdOf).filter(Boolean);
      const expectedIdentityIds = [C62057, C62338, C62272, C62273, C48379].map(correlationIdOf).filter(Boolean);

      const fetchLogs = (serviceName) => CWLUtils.filterLogEvents({
        serviceName,
        filterPattern: 'AUDIT',
        startTime: TEST_START_TIME,
        allowEmpty: true
      });
      const allPresent = (logs, expectedIds) => {
        const found = new Set(logs.map(l => l.correlation_id));
        return expectedIds.every(id => found.has(id));
      };

      // Give the pipeline a brief head start before the first poll.
      await sleep(AUDIT_LOG_INITIAL_WAIT_MS);
      await waitUntil(async () => {
        allAccountConfigAPILogs = await fetchLogs('account-config-api');
        allIdentityAPILogs = await fetchLogs('identity-api');
        const acReady = allPresent(allAccountConfigAPILogs, expectedAccountConfigIds);
        const idReady = allPresent(allIdentityAPILogs, expectedIdentityIds);
        if (!acReady || !idReady) {
          throw new Error(`Audit logs not fully propagated yet (account-config ${allAccountConfigAPILogs.length} logs, identity ${allIdentityAPILogs.length} logs)`);
        }
        return true;
      }, AUDIT_LOG_MAX_WAIT_MS, AUDIT_LOG_CHECK_INTERVAL_MS)
        .catch((e) => {
          // Timed out waiting for full propagation. Keep whatever we fetched on the last
          // poll (already assigned above) so individual tests can still assert against it
          // and report precisely which correlation id is missing.
          console.log(`[DEBUG] Audit log polling did not reach full propagation: ${e.message}`);
        });

      console.log(`[DEBUG] allAccountConfigAPILogs count: ${allAccountConfigAPILogs.length}`);
      if (allAccountConfigAPILogs.length > 0) {
        console.log(`[DEBUG] First log correlation_id: ${allAccountConfigAPILogs[0].correlation_id}`);
        console.log(`[DEBUG] Last log correlation_id: ${allAccountConfigAPILogs[allAccountConfigAPILogs.length - 1].correlation_id}`);
      }
    });

    it('C62056: ACS API: POST /accounts (@smoke, @regression)', async function () {
      this.test.testRailIds = ['62056'];

      // GIVEN
      if (!C62056.response) throw C62056;
      this.test.capturedDataObjects = [{
        name: '"POST /accounts" response',
        value: C62056.response
      }];
      const correlationId = C62056.response.headers['x-correlation-id'];
      console.log(`[DEBUG] Looking for correlation-id: ${correlationId}`);
      console.log(`[DEBUG] Total account-config AUDIT logs fetched: ${allAccountConfigAPILogs.length}`);
      console.log(`[DEBUG] Sample correlation-ids: ${allAccountConfigAPILogs.slice(0, 5).map(l => l.correlation_id).join(', ')}`);

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = allAccountConfigAPILogs.filter(l => l.correlation_id === correlationId);
      if (!auditLogs.length) throw new Error(`Cannot find AUDIT logs in CloudWatch with correlation-id: ${correlationId}`);

      // THEN
      // capture the logs details
      console.log(JSON.stringify(auditLogs, 4, 4));
      this.test.capturedDataObjects.push({
        name: 'Audit Log found in AWS CloudWatch',
        value: auditLogs
      });

      // AND
      // validate audit log objects
      expect(auditLogs, 'More than one Audit Log found for "POST /accounts" operation').to.have.lengthOf(1);
      expect(auditLogs[0], 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expect(auditLogs[0].principal_id).to.equal(QAAUTO_PRINCIPAL);
      expectEntitiesContain(auditLogs[0].entities, {
        entityType: 'Account',
        entityId: C62056.response.body.account_id,
        entityName: C62056.response.body.name,
        modifiedFields: [],
        attributes: {},
        operation: 'CREATE',
        result: 'SUCCESS'
      });
    });

    it('C62293: ACS API: PATCH /accounts/{account_id} (@regression)', async function () {
      this.test.testRailIds = ['62293'];

      // GIVEN
      if (!C62293.response) throw C62293;
      this.test.capturedDataObjects = [{
        name: '"PATCH /accounts/{account_id}" response',
        value: C62293.response
      }];
      const correlationId = C62293.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = allAccountConfigAPILogs.filter(l => l.correlation_id === correlationId);
      if (!auditLogs.length) throw new Error(`Cannot find AUDIT logs in CloudWatch with correlation-id: ${correlationId}`);

      // THEN
      // capture the logs details
      console.log(JSON.stringify(auditLogs, 4, 4));
      this.test.capturedDataObjects.push({
        name: 'Audit Log found in AWS CloudWatch',
        value: auditLogs
      });

      // AND
      // validate audit log objects
      expect(auditLogs, 'More than one Audit Log found for "POST /accounts" operation').to.have.lengthOf(1);
      expect(auditLogs[0], 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expect(auditLogs[0].principal_id).to.equal(QAAUTO_PRINCIPAL);
      expectEntitiesContain(auditLogs[0].entities, {
        entityType: 'Account',
        entityId: C62293.accountId,
        entityName: C62293.newAccountName,
        modifiedFields: ['/name'],
        attributes: {},
        operation: 'UPDATE',
        result: 'SUCCESS'
      });
    });

    it('C62294: ACS API: DELETE /accounts/{account_id} (@regression)', async function () {
      this.test.testRailIds = ['62294'];

      // GIVEN
      if (!C62294.response) throw C62294;
      this.test.capturedDataObjects = [{
        name: '"DELETE /accounts/{account_id}" response',
        value: C62294.response
      }];
      const correlationId = C62294.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = allAccountConfigAPILogs.filter(l => l.correlation_id === correlationId);
      if (!auditLogs.length) throw new Error(`Cannot find AUDIT logs in CloudWatch with correlation-id: ${correlationId}`);

      // THEN
      // capture the logs details
      console.log(JSON.stringify(auditLogs, 4, 4));
      this.test.capturedDataObjects.push({
        name: 'Audit Log found in AWS CloudWatch',
        value: auditLogs
      });

      // AND
      auditLogs.forEach(auditLog => {
        expect(auditLog, 'One of the found Audit Logs does not pass validation').to.be.jsonSchema(auditLogSchema);
        expect(auditLog.principal_id).to.equal(QAAUTO_PRINCIPAL);
      });

      // WHEN
      const auditLogsEntities = normalizeEntities(auditLogs);

      // THEN
      // validate PrincipalSubscription DELETE logs for each subscription.
      // The account has one INBOUND and one OUTBOUND subscription, so exactly 2
      // PrincipalSubscription UPDATE entries are expected.
      const EXPECTED_PRINCIPAL_SUBSCRIPTION_COUNT = 2;
      const principalSubCount = countEntitiesByName(auditLogsEntities, 'PrincipalSubscription');
      expect(principalSubCount, 'The number of deleted PrincipalSubscriptions is wrong').to.equal(EXPECTED_PRINCIPAL_SUBSCRIPTION_COUNT);
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'PrincipalSubscription',
        entityName: 'PrincipalSubscription',
        modifiedFields: [],
        attributes: {},
        operation: 'UPDATE',
        result: 'SUCCESS'
      });

      // AND
      // validate SubscriptionFaxnumber UPDATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'SubscriptionFaxnumber',
        modifiedFields: ['/end_date'],
        attributes: {},
        operation: 'UPDATE',
        result: 'SUCCESS'
      });

      // AND
      // validate FaxNumber UPDATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'FaxNumber',
        entityId: C62294.faxNumber.toString(),
        entityName: C62294.faxNumber.toString(),
        modifiedFields: ['/status'],
        attributes: {},
        operation: 'UPDATE',
        result: 'SUCCESS'
      });

      // AND
      // validate INBOUND Subscription UPDATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'Subscription',
        entityId: C62294.inboundSubscriptionId,
        modifiedFields: [],
        attributes: {},
        operation: 'DELETE',
        result: 'SUCCESS'
      });

      // AND
      // validate OUTBOUND Subscription UPDATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'Subscription',
        entityId: C62294.outboundSubscriptionId,
        modifiedFields: [],
        attributes: {},
        operation: 'DELETE',
        result: 'SUCCESS'
      });

      // AND
      // validate PrincipalAccount UPDATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'PrincipalAccount',
        entityName: 'PrincipalAccount',
        modifiedFields: ['/end_date'],
        attributes: {},
        operation: 'UPDATE',
        result: 'SUCCESS'
      });

      // AND
      // validate Account UPDATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'Account',
        entityId: C62294.accountId,
        entityName: C62294.accountName,
        modifiedFields: ['/status'],
        attributes: {},
        operation: 'UPDATE',
        result: 'SUCCESS'
      });
    });

    it('C62057: Identity API: POST /principals (@regression)', async function () {
      this.test.testRailIds = ['62057'];

      // GIVEN
      if (!C62057.response) throw C62057;
      this.test.capturedDataObjects = [{
        name: '"POST /principals" response',
        value: C62057.response
      }];
      const correlationId = C62057.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = allIdentityAPILogs.filter(l => l.correlation_id === correlationId);
      if (!auditLogs.length) throw new Error(`Cannot find AUDIT logs in CloudWatch with correlation-id: ${correlationId}`);

      // THEN
      // capture the logs details
      console.log(JSON.stringify(auditLogs, 4, 4));
      this.test.capturedDataObjects.push({
        name: 'Audit Log found in AWS CloudWatch',
        value: auditLogs
      });

      // AND
      auditLogs.forEach(auditLog => {
        expect(auditLog, 'One of the found Audit Logs does not pass validation').to.be.jsonSchema(auditLogSchema);
      });

      // WHEN
      const auditLogsEntities = normalizeEntities(auditLogs);

      // THEN
      // validate Principal CREATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'Principal',
        entityId: C62057.response.body.principal_id,
        entityName: 'Principal',
        modifiedFields: [],
        attributes: {},
        operation: 'CREATE',
        result: 'SUCCESS'
      });

      // AND
      // validate PrincipalRole CREATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'PrincipalRole',
        entityName: 'PrincipalRole',
        modifiedFields: [],
        attributes: {},
        operation: 'CREATE',
        result: 'SUCCESS'
      });

      // AND
      // validate Federation CREATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'Federation',
        entityName: 'Federation',
        modifiedFields: [],
        attributes: {},
        operation: 'CREATE',
        result: 'SUCCESS'
      });

      // AND
      // validate AcsPrincipal CREATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'AcsPrincipal',
        entityId: C62057.response.body.principal_id,
        entityName: 'AcsPrincipalShallowCopy',
        modifiedFields: [],
        attributes: {},
        operation: 'CREATE',
        result: 'SUCCESS'
      });
    });

    it('C62338: Identity API: PATCH /principals/{principal_id} (@regression, @smoke)', async function () {
      this.test.testRailIds = ['62338'];

      // GIVEN
      if (!C62338.response) throw C62338;
      this.test.capturedDataObjects = [{
        name: '"PATCH /principals/{principal_id}" response',
        value: C62338.response
      }];
      const correlationId = C62338.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = allIdentityAPILogs.filter(l => l.correlation_id === correlationId);
      if (!auditLogs.length) throw new Error(`Cannot find AUDIT logs in CloudWatch with correlation-id: ${correlationId}`);

      // THEN
      // capture the logs details
      console.log(JSON.stringify(auditLogs, 4, 4));
      this.test.capturedDataObjects.push({
        name: 'Audit Log found in AWS CloudWatch',
        value: auditLogs
      });

      // AND
      auditLogs.forEach(auditLog => {
        expect(auditLog, 'One of the found Audit Logs does not pass validation').to.be.jsonSchema(auditLogSchema);
        expect(auditLog.principal_id).to.equal(QAAUTO_PRINCIPAL);
      });

      // WHEN
      const auditLogsEntities = normalizeEntities(auditLogs);

      // AND
      // validate Principal UPDATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'Principal',
        entityId: C62338.response.body.principal_id,
        entityName: 'Principal',
        modifiedFields: ['/display_name'],
        attributes: {},
        operation: 'UPDATE',
        result: 'SUCCESS'
      });

      // AND
      // validate AcsPrincipal UPDATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'AcsPrincipal',
        entityId: C62338.response.body.principal_id,
        entityName: 'AcsPrincipalShallowCopy',
        modifiedFields: [],
        attributes: {},
        operation: 'UPDATE',
        result: 'SUCCESS'
      });
    });

    it('C62365: ACS API: POST /accounts/{accountId}/subscriptions (OUTBOUND) (@regression)', async function () {
      this.test.testRailIds = ['62365'];

      // GIVEN
      if (!C62365.response) throw C62365;
      this.test.capturedDataObjects = [{
        name: '"POST /accounts/{accountId}/subscriptions" response',
        value: C62365.response
      }];
      const correlationId = C62365.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = allAccountConfigAPILogs.filter(l => l.correlation_id === correlationId);
      if (!auditLogs.length) throw new Error(`Cannot find AUDIT logs in CloudWatch with correlation-id: ${correlationId}`);

      // THEN
      // capture the logs details
      console.log(JSON.stringify(auditLogs, 4, 4));
      this.test.capturedDataObjects.push({
        name: 'Audit Log found in AWS CloudWatch',
        value: auditLogs
      });

      // THEN
      auditLogs.forEach(auditLog => {
        expect(auditLog, 'One of the found Audit Logs does not pass validation').to.be.jsonSchema(auditLogSchema);
        expect(auditLog.principal_id).to.equal(QAAUTO_PRINCIPAL);
      });

      // WHEN
      const auditLogsEntities = normalizeEntities(auditLogs);

      // AND
      // validate Subscription CREATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'Subscription',
        entityId: C62365.response.body.subscription_id,
        modifiedFields: [],
        attributes: {},
        operation: 'CREATE',
        result: 'SUCCESS'
      });

      // AND
      // validate PrincipalSubscription CREATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'PrincipalSubscription',
        entityName: 'PrincipalSubscription',
        attributes: {},
        operation: 'CREATE',
        result: 'SUCCESS'
      });
    });

    it('C62378: ACS API: POST /accounts/{accountId}/subscriptions (INBOUND) (@regression)', async function () {
      this.test.testRailIds = ['62378'];

      // GIVEN
      if (!C62378.response) throw C62378;
      this.test.capturedDataObjects = [{
        name: '"POST /accounts/{accountId}/subscriptions" response',
        value: C62378.response
      }];
      const correlationId = C62378.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = allAccountConfigAPILogs.filter(l => l.correlation_id === correlationId);
      if (!auditLogs.length) throw new Error(`Cannot find AUDIT logs in CloudWatch with correlation-id: ${correlationId}`);

      // AND
      // capture the logs details
      console.log(JSON.stringify(auditLogs, 4, 4));
      this.test.capturedDataObjects.push({
        name: 'Audit Log found in AWS CloudWatch',
        value: auditLogs
      });

      // THEN
      auditLogs.forEach(auditLog => {
        expect(auditLog, 'One of the found Audit Logs does not pass validation').to.be.jsonSchema(auditLogSchema);
        expect(auditLog.principal_id).to.equal(QAAUTO_PRINCIPAL);
      });

      // WHEN
      const auditLogsEntities = normalizeEntities(auditLogs);

      // AND
      // validate Subscription CREATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'Subscription',
        entityId: C62378.response.body.subscription_id,
        modifiedFields: [],
        attributes: {},
        operation: 'CREATE',
        result: 'SUCCESS'
      });

      // AND
      // validate PrincipalSubscription CREATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'PrincipalSubscription',
        entityName: 'PrincipalSubscription',
        attributes: {},
        operation: 'CREATE',
        result: 'SUCCESS'
      });

      // AND
      // validate FaxNumber UPDATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'FaxNumber',
        entityId: C62378.faxNumber.toString(),
        entityName: C62378.faxNumber.toString(),
        modifiedFields: ['/status'],
        attributes: {},
        operation: 'UPDATE',
        result: 'SUCCESS'
      });

      // AND
      // validate SubscriptionFaxnumber CREATE log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'SubscriptionFaxnumber',
        modifiedFields: null,
        attributes: {},
        operation: 'CREATE',
        result: 'SUCCESS'
      });
    });

    it('C62272: Identity API: POST /services/mint_user_token (SUCCESS) (@regression, @smoke)', async function () {
      this.test.testRailIds = ['62272'];
      // mint_user_token authenticates via the ACS Identity service token (authHeader2),
      // unavailable in GET_FROM_ENV=true mode — skip rather than fail with 403.
      if (skipIfNoServiceToken(this)) return;

      // GIVEN
      if (!C62272.response) throw C62272;
      this.test.capturedDataObjects = [{
        name: '"POST /services/mint_user_token" response',
        value: C62272.response
      }];
      const correlationId = C62272.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = allIdentityAPILogs.filter(l => l.correlation_id === correlationId);
      if (!auditLogs.length) throw new Error(`Cannot find AUDIT logs in CloudWatch with correlation-id: ${correlationId}`);

      // AND
      // capture the logs details
      console.log(JSON.stringify(auditLogs, 4, 4));
      this.test.capturedDataObjects.push({
        name: 'Audit Log found in AWS CloudWatch',
        value: auditLogs
      });

      // THEN
      auditLogs.forEach(auditLog => {
        expect(auditLog, 'One of the found Audit Logs does not pass validation').to.be.jsonSchema(auditLogSchema);
      });

      // WHEN
      const auditLogsEntities = normalizeEntities(auditLogs);

      // AND
      // validate AuthToken LOGIN log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'AuthToken',
        entityName: `${C62272.principalId}:${C62272.displayName}`,
        entityId: C62272.principalId,
        modifiedFields: [],
        operation: 'LOGIN',
        result: 'SUCCESS'
      });
    });

    it('C62273: Identity API: POST /services/mint_user_token (FAILURE) (@regression, @smoke)', async function () {
      this.test.testRailIds = ['62273'];
      // mint_user_token authenticates via the ACS Identity service token (authHeader2),
      // unavailable in GET_FROM_ENV=true mode — skip rather than fail with 403.
      if (skipIfNoServiceToken(this)) return;

      // GIVEN
      if (!C62273.response) throw C62273;
      this.test.capturedDataObjects = [{
        name: '"POST /services/mint_user_token" response',
        value: C62273.response.response
      }];
      const correlationId = C62273.response.response.headers['correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = allIdentityAPILogs.filter(l => l.correlationId === correlationId);
      if (!auditLogs.length) throw new Error(`Cannot find AUDIT logs in CloudWatch with correlation-id: ${correlationId}`);

      // AND
      // capture the logs details
      console.log(JSON.stringify(auditLogs, 4, 4));
      this.test.capturedDataObjects.push({
        name: 'Audit Log found in AWS CloudWatch',
        value: auditLogs
      });

      // THEN
      auditLogs.forEach(auditLog => {
        expect(auditLog, 'One of the found Audit Logs does not pass validation').to.be.jsonSchema(auditLogSchema);
      });

      // WHEN
      const auditLogsEntities = normalizeEntities(auditLogs);

      // AND
      // validate AuthToken LOGIN log
      expectEntitiesContain(auditLogsEntities, {
        entityType: 'AuthToken',
        entityName: 'Unknown',
        modifiedFields: [],
        attributes: {
          login_type: 'Login As User',
          error: `Log in as principal id ${C62273.principalId} or email null; Target principal was not found`
        },
        operation: 'LOGIN',
        result: 'FAILURE'
      });
    });

    it('C48631: Verify no Audit logs for GET operation for ACS endpoint (@regression)', async function () {
      this.test.testRailIds = ['48631'];

      // GIVEN
      if (!C48631.response) throw C48631;
      this.test.capturedDataObjects = [{
        name: '"GET /accounts/{account_id}" response',
        value: C48631.response
      }];
      const correlationId = C48631.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = allAccountConfigAPILogs.filter(l => l.correlation_id === correlationId);

      // AND
      // capture the logs details
      console.log(JSON.stringify(auditLogs, 4, 4));
      this.test.capturedDataObjects.push({
        name: 'Audit Log found in AWS CloudWatch',
        value: auditLogs
      });

      expect(auditLogs, 'There are some logs related to "GET /accounts/{account_id}" operation').to.have.lengthOf(0);
    });

    it('C48667: Verify no Audit logs for any error response for ACS endpoint (@regression)', async function () {
      this.test.testRailIds = ['48667'];

      // GIVEN
      if (!C48667.response) throw C48667;
      this.test.capturedDataObjects = [{
        name: '"GET /accounts" response',
        value: C48667.response.response
      }];
      const correlationId = C48667.response.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = allAccountConfigAPILogs.filter(l => l.correlation_id === correlationId);

      // AND
      // capture the logs details
      console.log(JSON.stringify(auditLogs, 4, 4));
      this.test.capturedDataObjects.push({
        name: 'Audit Log found in AWS CloudWatch',
        value: auditLogs
      });

      expect(auditLogs, 'There are some logs').to.have.lengthOf(0);
    });

    it('C48379: Verify Audit logs for welcome email send for user(@regression)', async function () {
      this.test.testRailIds = ['48379'];
      // sendWelcomeMail authenticates via the ACS Identity service token (authHeader2),
      // unavailable in GET_FROM_ENV=true mode — skip rather than fail.
      if (skipIfNoServiceToken(this)) return;

     // GIVEN
     if (!C48379.response) throw C48379;
     this.test.capturedDataObjects = [{
       name: '"POST /principals/{principal_id}/email/welcome" response',
       value: C48379.response
     }];
     const correlationId = C48379.response.headers['x-correlation-id'];

     // WHEN
     // filter the logs by correlation-id
     const auditLogs = allIdentityAPILogs.filter(l => l.correlation_id === correlationId);
     if (!auditLogs.length) throw new Error(`Cannot find AUDIT logs in CloudWatch with correlation-id: ${correlationId}`);

     // AND
     // capture the logs details
     console.log(JSON.stringify(auditLogs, 4, 4));
     this.test.capturedDataObjects.push({
       name: 'Audit Log found in AWS CloudWatch',
       value: auditLogs
     });

     // THEN
     auditLogs.forEach(auditLog => {
       expect(auditLog, 'One of the found Audit Logs does not pass validation').to.be.jsonSchema(auditLogSchema);
     });

     // WHEN
     const auditLogsEntities = normalizeEntities(auditLogs);

     // AND
     // validate Welcome Email EMAIL_SENT log
     expectEntitiesContain(auditLogsEntities, {
       entityType: 'Principal',
       entityName: 'Welcome Email',
       entityId: config.get('account_details.principal_id'),
       modifiedFields: [],
       attributes: {},
       operation: 'EMAIL_SENT',
       result: 'SUCCESS'
     });
    });
  });
});
