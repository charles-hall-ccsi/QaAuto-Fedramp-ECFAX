const moment = require('moment-timezone');
const { config, expect, lodash: { sample } } = require('../../../helpers/common_libs');
const { sleep, skip } = require('../../../helpers/utils');
const auditLogSchema = require('../../../schemas/auditLog');
const CWLUtils = require('../../../helpers/aws/cwl');

// APIs
const FaxServicesAPI = require('../../../helpers/services/faxServicesApi');
const fstorApi = require('../../../helpers/services/fstorApi');

const faxServicesAPI = new FaxServicesAPI();

const FAX_USER = config.get('account_details');
const ENV = config.get('env');

/**
 * The audit log `entities` field is an array of objects in current builds. v4.1.1 emitted it as a
 * serialized Java toString() string, e.g.:
 *   "[AuditLog(entityType=FAX, entityId=, entityName=POST /faxes, modifiedFields=[],
 *     attributes={tenant_id=..., serviceKey=1048871, fax_ids=abc}, operation=FAX_SENT, result=SUCCESS, note=null)]"
 * For arrays this does a containSubset check; for strings it asserts the key=value fragments.
 */
const expectEntitiesToContain = (entities, expectedArg) => {
  if (Array.isArray(entities)) {
    expect(entities).to.containSubset(Array.isArray(expectedArg) ? expectedArg : [expectedArg]);
    return;
  }
  expect(entities, 'entities should be an array or a serialized audit log string').to.be.a('string');
  // Accept either a single object or the legacy [{...}] array form
  const expected = Array.isArray(expectedArg) ? expectedArg[0] : expectedArg;
  Object.entries(expected).forEach(([key, value]) => {
    // Skip empty/nullable fields and array fields (e.g. modifiedFields=[])
    if (value === undefined || value === null || value === '' || Array.isArray(value)) return;
    if (key === 'attributes' && typeof value === 'object') {
      // Flatten nested attributes into key=value fragments (they appear inline in the string)
      Object.entries(value).forEach(([attrKey, attrVal]) => {
        if (attrVal === undefined || attrVal === null || attrVal === '') return;
        const fragment = `${attrKey}=${attrVal}`;
        expect(
          entities,
          `Audit log entities string should contain "${fragment}"\nActual: ${entities}`
        ).to.include(fragment);
      });
      return;
    }
    const fragment = `${key}=${value}`;
    expect(
      entities,
      `Audit log entities string should contain "${fragment}"\nActual: ${entities}`
    ).to.include(fragment);
  });
};

describe('Audit Logs @regression @reg4', () => {
  context('tests', () => {
    let alleAPILogs;
    let C49600 = {};
    let C49708 = {};
    let C49715 = {};
    let C53072 = {};
    let C53076 = {};
    let C53222 = {};
    let C49710 = {};
    let C49713 = {};
    let C53074 = {};
    let C49707 = {};
    let C49709 = {};
    let C49712 = {};
    let C53075 = {};
    let C49714 = {};
    let C49716 = {};
    let C53073 = {};
    let C53077 = {};
    let C53225 = {};
    let faxID = {};   // for specific case (C49713)

    before('make all http calls', async () => {
      if (ENV.includes('prod')) {
        console.log('Skipped because we don\'t need check Audit Logs in pre-production/production');
      } else {
        const TEST_START_TIME = new Date().getTime();

        // SCENARIO ID: C49600
        try {
          // make a post faxes (multipart/form-data) request
          C49600.response = await faxServicesAPI.sendFaxMultipart({
            payloadOptions: { onlyRequiredParameters: true }
          });
          C49600.faxID = C49600.response.body[0].fax_id;
        } catch (e) {
          C49600 = e;
        }

        // SCENARIO ID: C49707
        try {
          // make an unsuccessful post faxes (multipart/form-data) request
          const faxBody = {
            fax_options: {
              cover_page_options: {}
            }
          };
          C49707.response = await faxServicesAPI.sendFaxMultipart({
            payload: JSON.stringify(faxBody),
            allowErrors: true
          })
        } catch (e) {
          C49707 = e;
        }

        // SCENARIO ID: C49708
        try {
          // make a post faxes (application/json) request
          C49708.response = await faxServicesAPI.sendFax({
            payloadOptions: { onlyRequiredParameters: true }
          });
          C49708.faxID = C49708.response.body[0].fax_id;
        } catch (e) {
          C49708 = e;
        }

        // SCENARIO ID: C49709
        try {
          // make an unsuccessful faxes (application/json) request
          const faxBody = {
            fax_options: {
              cover_page_options: {}
            }
          };
          C49709.response = await faxServicesAPI.sendFax({
            payload: faxBody,
            allowErrors: true
          })
        } catch (e) {
          C49709 = e;
        }

        // SCENARIO ID: C49715
        try {
          // make a get received faxes request
          C49715.response = await faxServicesAPI.getReceivedFaxes();
        } catch (e) {
          C49715 = e;
        }

        // SCENARIO ID: C53072
        try {
          // make a get sent faxes request
          C53072.response = await faxServicesAPI.getSentFaxes();
        } catch (e) {
          C53072 = e;
        }

        // SCENARIO ID: C53076
        try {
          // make a delete fax request
          const { body } = await fstorApi.createOutboundFax();
          C53076.faxId = body.repository_id;
          C53076.response = await faxServicesAPI.deleteFax({ faxId: C53076.faxId });
        } catch (e) {
          C53076 = e;
        }

        // SCENARIO ID: C53222
        try {
          // make a delete fax image request
          const { body } = await fstorApi.createInboundFax();
          C53222.faxId = body.repository_id;
          C53222.response = await faxServicesAPI.deleteFaxImage({
            faxId: C53222.faxId,
            headers: { 'service-key': FAX_USER.inbound_servicekey }
          });
          await faxServicesAPI.deleteFax({
            faxId: C53222.faxId,
            headers: { 'service-key': FAX_USER.inbound_servicekey }
          });
        } catch (e) {
          C53222 = e;
        }

        // SCENARIO ID: C49710
        try {
          const response = await faxServicesAPI.getSentFaxes();
          C49710.faxId = sample(response.body.faxes).fax_id;
          // make a get fax metadata request
          C49710.response = await faxServicesAPI.getFaxMetadata({ faxId: C49710.faxId });
        } catch (e) {
          C49710 = e;
        }

        // SCENARIO ID: C49713
        try {
          const response = await faxServicesAPI.getReceivedFaxes({ parameters: { min_completed_timestamp: moment().subtract(5, 'days').format('YYYY-MM-DDTHH:mm:ssZ') } });
          C49713.faxId = sample(response.body.faxes).fax_id;
          faxID = C49713.faxId
          // make a get received fax image request
          C49713.response = await faxServicesAPI.getFaxImage({
            faxId: C49713.faxId,
            headers: { 'service-key': FAX_USER.inbound_servicekey }
          });
        } catch (e) {
          C49713 = e;
        }

        // SCENARIO ID: C53074
        try {
          const response = await faxServicesAPI.getSentFaxes();
          const faxId1 = sample(response.body.faxes).fax_id;
          const faxId2 = sample(response.body.faxes).fax_id;
          C53074.testFaxIds = [];
          C53074.testFaxIds.push(faxId1, faxId2)

          // make a get faxes metadata request
          C53074.response = await faxServicesAPI.getFaxesMetadata({ faxIds: C53074.testFaxIds });
        } catch (e) {
          C53074 = e;
        }

        // SCENARIO ID: C49716
        try {
          // make an unsuccessful get received faxes request
          C49716.response = await faxServicesAPI.getReceivedFaxes({
            parameters: {
              min_pages: 'invalid'
            }
          });
        } catch (e) {
          C49716 = e;
        }

        // SCENARIO ID: C53073
        try {
          // make an unsuccessful get sent faxes request
          C53073.response = await faxServicesAPI.getSentFaxes({
            parameters: {
              min_pages: 'invalid'
            }
          });
        } catch (e) {
          C53073 = e;
        }

        // SCENARIO ID: C53077
        try {
          // make an unsuccessful delete fax request
          C53077.faxId = '11111111-1111-1111-1111-111111111111';
          C53077.response = await faxServicesAPI.deleteFax({
            faxId: C53077.faxId,
            allowErrors: true
          });
        } catch (e) {
          C53077 = e;
        }

        // SCENARIO ID: C53225
        try {
          // make an unsuccessful delete fax image request
          C53225.faxId = '11111111-1111-1111-1111-111111111111';
          C53225.response = await faxServicesAPI.deleteFaxImage({
            faxId: C53225.faxId,
            headers: { 'service-key': FAX_USER.inbound_servicekey },
            allowErrors: true
          });
        } catch (e) {
          C53225 = e;
        }

        // SCENARIO ID: C49712
        try {
          C49712.faxId = '11111111-1111-1111-1111-111111111111';
          // make an unsuccessful get fax metadata request
          C49712.response = await faxServicesAPI.getFaxMetadata({
            faxId: C49712.faxId,
            allowErrors: true
          });
        } catch (e) {
          C49712 = e;
        }

        // SCENARIO ID: C49714
        try {
          C49714.faxId = '11111111-1111-1111-1111-111111111111';
          // make an unsuccessful get fax image request
          C49714.response = await faxServicesAPI.getFaxImage({
            faxId: C49714.faxId,
            allowErrors: true
          });
        } catch (e) {
          C49714 = e;
        }

        // SCENARIO ID: C53075
        try {
          C53075.testFaxIds = ['invalid'];
          // make an unsuccessful get faxes metadata request
          C53075.response = await faxServicesAPI.getFaxesMetadata({
            faxIds: C53075.testFaxIds,
            allowErrors: true
          });
        } catch (e) {
          C53075 = e;
        }

        // find ALL audit logs
        await sleep(60000);
        alleAPILogs = await CWLUtils.filterLogEvents({
          serviceName: 'enterpriseapi',
          filterPattern: 'AUDIT',
          startTime: TEST_START_TIME,
          allowEmpty: true
        });
      }
    });

    it('C49600: POST /faxes (multipart/form-data) (SUCCESS)', async function () {
      this.test.testRailIds = ['49600'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C49600.response) throw C49600;
      this.test.capturedDataObjects = [{
        name: '"POST /faxes" response',
        value: C49600.response
      }];
      const correlationId = C49600.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "POST /faxes" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: '',
        entityName: 'POST /faxes',
        modifiedFields: [],
        attributes: {
          serviceKey: FAX_USER.outbound_servicekey.toString(),
          fax_ids: C49600.faxID          
        },
        operation: 'FAX_SENT',
        result: 'SUCCESS'
      }]);
    });

    it('C49707: POST /faxes (multipart/form-data) (FAILURE)', async function () {
      this.test.testRailIds = ['49707'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C49707.response) throw C49707;
      this.test.capturedDataObjects = [{
        name: '"POST /faxes" response',
        value: C49707.response
      }];
      const correlationId = C49707.response.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "POST /faxes" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: '',
        entityName: 'POST /faxes',
        modifiedFields: [],
        attributes: {},
        operation: 'FAX_SENT',
        result: 'FAILURE'
      }]);
    });

    it('C49708: POST /faxes (application/json) (SUCCESS)', async function () {
      this.test.testRailIds = ['49708'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C49708.response) throw C49708;
      this.test.capturedDataObjects = [{
        name: '"POST /faxes" response',
        value: C49708.response
      }];
      const correlationId = C49708.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "POST /faxes" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: '',
        entityName: 'POST /faxes',
        modifiedFields: [],
        attributes: {
          serviceKey: FAX_USER.outbound_servicekey.toString(),
          fax_ids: C49708.faxID
        },
        operation: 'FAX_SENT',
        result: 'SUCCESS'
      }]);
    });

    it('C49715: GET /faxes/received (SUCCESS)', async function () {
      this.test.testRailIds = ['49715'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C49715.response) throw C49715;
      this.test.capturedDataObjects = [{
        name: '"GET /faxes/received" response',
        value: C49715.response
      }];
      const correlationId = C49715.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "GET /faxes/received" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: '',
        entityName: 'GET /faxes/received',
        modifiedFields: [],
        attributes: {
          serviceKey: FAX_USER.inbound_servicekey.toString()
        },
        operation: 'FAX_RECEIVED',
        result: 'SUCCESS'
      }]);
    });

    it('C53072: GET /faxes/sent (SUCCESS)', async function () {
      this.test.testRailIds = ['53072'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C53072.response) throw C53072;
      this.test.capturedDataObjects = [{
        name: '"GET /faxes/sent" response',
        value: C53072.response
      }];
      const correlationId = C53072.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "GET /faxes/sent" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: '',
        entityName: 'GET /faxes/sent',
        modifiedFields: [],
        note: null,
        attributes: {
          serviceKey: FAX_USER.outbound_servicekey.toString()
        },
        operation: 'FAX_RECEIVED',
        result: 'SUCCESS'
      }]);
    });

    it('C53076: DELETE /faxes/{fax_id} (SUCCESS)', async function () {
      this.test.testRailIds = ['53076'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C53076.response) throw C53076;
      this.test.capturedDataObjects = [{
        name: '"DELETE /faxes/{fax_id}" response',
        value: C53076.response
      }];
      const correlationId = C53076.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "DELETE /faxes/{fax_id}" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: `${C53076.faxId}`,
        entityName: `DELETE /faxes/${C53076.faxId}`,
        modifiedFields: [],
        attributes: {
          image: "true",
          metadata: "true",
          serviceKey: FAX_USER.outbound_servicekey.toString()
        },
        operation: 'DELETE',
        result: 'SUCCESS'
      }]);
    });

    it('C53222: DELETE /faxes/{fax_id}/image (SUCCESS)', async function () {
      this.test.testRailIds = ['53222'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C53222.response) throw C53222;
      this.test.capturedDataObjects = [{
        name: '"DELETE /faxes/{fax_id}/image" response',
        value: C53222.response
      }];
      const correlationId = C53222.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "DELETE /faxes/{fax_id}/image" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: `${C53222.faxId}`,
        entityName: `DELETE /faxes/${C53222.faxId}/image`,
        modifiedFields: [],
        attributes: {
          image: "true",
          metadata: "false",
          serviceKey: FAX_USER.inbound_servicekey.toString()
        },
        operation: 'DELETE',
        result: 'SUCCESS'
      }]);
    });

    it('C49710: GET /faxes/{fax_id}/metadata (SUCCESS)', async function () {
      this.test.testRailIds = ['49710'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C49710.response) throw C49710;
      this.test.capturedDataObjects = [{
        name: '"GET /faxes/{fax_id}/metadata" response',
        value: C49710.response
      }];
      const correlationId = C49710.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "GET /faxes/{fax_id}/metadata" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: `${C49710.faxId}`,
        entityName: `GET /faxes/${C49710.faxId}/metadata`,
        modifiedFields: [],
        attributes: {
          metadata: "true",
          serviceKey: FAX_USER.outbound_servicekey.toString()
        },
        operation: 'FAX_DOWNLOADED',
        result: 'SUCCESS'
      }]);
    });

    it('C49713: GET /faxes/{fax_id}/image (SUCCESS)', async function () {
      this.test.testRailIds = ['49713'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C49713.response) throw C49713;
      this.test.capturedDataObjects = [{
        name: '"GET /faxes/{fax_id}/image" response',
        value: C49713.response
      }];
      const correlationId = C49713.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "GET /faxes/{fax_id}/image" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: `${faxID}`,
        entityName: `GET /faxes/${faxID}/image`,
        modifiedFields: [],
        attributes: {
          image: "true",
          serviceKey: FAX_USER.inbound_servicekey.toString()
        },
        operation: 'FAX_DOWNLOADED',
        result: 'SUCCESS'
      }]);
    });

    it('C53074: POST /faxes/metadata (SUCCESS)', async function () {
      this.test.testRailIds = ['53074'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C53074.response) throw C53074;
      this.test.capturedDataObjects = [{
        name: '"POST /faxes/metadata" response',
        value: C53074.response
      }];
      const correlationId = C53074.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "POST /faxes/metadata" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: '',
        entityName: `POST /faxes/metadata`,
        modifiedFields: [],
        attributes: {
          fax_ids: `${C53074.testFaxIds}`,
          metadata: "true",
          serviceKey: FAX_USER.outbound_servicekey.toString()
        },
        operation: 'FAX_RECEIVED',
        result: 'SUCCESS'
      }]);
    });

    it('C49709: POST /faxes (application/json) (FAILURE)', async function () {
      this.test.testRailIds = ['49709'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C49709.response) throw C49709;
      this.test.capturedDataObjects = [{
        name: '"POST /faxes" response',
        value: C49709.response
      }];
      const correlationId = C49709.response.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "POST /faxes" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: '',
        entityName: 'POST /faxes',
        modifiedFields: [],
        attributes: {},
        operation: 'FAX_SENT',
        result: 'FAILURE'
      }]);
    });

    it('C49716: GET /faxes/received (FAILURE)', async function () {
      this.test.testRailIds = ['49716'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C49716.response) throw C49716;
      this.test.capturedDataObjects = [{
        name: '"GET /faxes/received" response',
        value: C49716.response
      }];
      const correlationId = C49716.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "GET /faxes/received" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: '',
        entityName: 'GET /faxes/received',
        modifiedFields: [],
        attributes: {},
        operation: 'FAX_RECEIVED',
        result: 'FAILURE'
      }]);
    });

    it('C53073: GET /faxes/sent (FAILURE)', async function () {
      this.test.testRailIds = ['53073'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C53073.response) throw C53073;
      this.test.capturedDataObjects = [{
        name: '"GET /faxes/sent" response',
        value: C53073.response
      }];
      const correlationId = C53073.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "GET /faxes/sent" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: '',
        entityName: 'GET /faxes/sent',
        modifiedFields: [],
        attributes: {},
        operation: 'FAX_RECEIVED',
        result: 'FAILURE'
      }]);
    });

    it('C53077: DELETE /faxes/{fax_id} (FAILURE)', async function () {
      this.test.testRailIds = ['53077'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C53077.response) throw C53077;
      this.test.capturedDataObjects = [{
        name: '"DELETE /faxes/{fax_id}" response',
        value: C53077.response
      }];
      const correlationId = C53077.response.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "DELETE /faxes/{fax_id}" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: `${C53077.faxId}`,
        entityName: `DELETE /faxes/${C53077.faxId}`,
        modifiedFields: [],
        attributes: {
          image: "true",
          metadata: "true",
          serviceKey: FAX_USER.outbound_servicekey.toString()
        },
        operation: 'DELETE',
        result: 'FAILURE'
      }]);
    });

    it('C53225: DELETE /faxes/{fax_id}/image (FAILURE)', async function () {
      this.test.testRailIds = ['53225'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C53225.response) throw C53225;
      this.test.capturedDataObjects = [{
        name: '"DELETE /faxes/{fax_id}/image" response',
        value: C53225.response
      }];
      const correlationId = C53225.response.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "DELETE /faxes/{fax_id}/image" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: `${C53225.faxId}`,
        entityName: `DELETE /faxes/${C53225.faxId}/image`,
        modifiedFields: [],
        attributes: {
          image: "true",
          metadata: "false",
          serviceKey: FAX_USER.inbound_servicekey.toString()
        },
        operation: 'DELETE',
        result: 'FAILURE'
      }]);
    });

    it('C49712: GET /faxes/{fax_id}/metadata (FAILURE)', async function () {
      this.test.testRailIds = ['49712'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C49712.response) throw C49712;
      this.test.capturedDataObjects = [{
        name: '"GET /faxes/{fax_id}/metadata" response',
        value: C49712.response
      }];
      const correlationId = C49712.response.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "GET /faxes/{fax_id}/metadata" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: `${C49712.faxId}`,
        entityName: `GET /faxes/${C49712.faxId}/metadata`,
        modifiedFields: [],
        attributes: {
          metadata: "true",
          serviceKey: FAX_USER.outbound_servicekey.toString()
        },
        operation: 'FAX_DOWNLOADED',
        result: 'FAILURE'
      }]);
    });

    it('C49714: GET /faxes/{fax_id}/image (FAILURE)', async function () {
      this.test.testRailIds = ['49714'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C49714.response) throw C49714;
      this.test.capturedDataObjects = [{
        name: '"GET /faxes/{fax_id}/image" response',
        value: C49714.response
      }];
      const correlationId = C49714.response.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "GET /faxes/{fax_id}/image" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: `${C49714.faxId}`,
        entityName: `GET /faxes/${C49714.faxId}/image`,
        modifiedFields: [],
        attributes: {
          image: "true",
          serviceKey: FAX_USER.outbound_servicekey.toString()
        },
        operation: 'FAX_DOWNLOADED',
        result: 'FAILURE'
      }]);
    });

    it('C53075: POST /faxes/metadata (FAILURE)', async function () {
      this.test.testRailIds = ['53075'];
      if (config.get('env').includes('prod')) skip(this, 'Skipped because we don\'t need to check Audit logs in pre-prod/prod');

      // GIVEN
      if (!C53075.response) throw C53075;
      this.test.capturedDataObjects = [{
        name: '"POST /faxes/metadata" response',
        value: C53075.response
      }];
      const correlationId = C53075.response.response.headers['x-correlation-id'];

      // WHEN
      // filter the logs by correlation-id
      const auditLogs = alleAPILogs.filter(l => l.correlation_id === correlationId);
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
      expect(auditLogs, 'More than one Audit Log found for "POST /faxes/metadata" operation').to.have.lengthOf(1);
      expect(auditLogs, 'Audit Log not passed validation').to.be.jsonSchema(auditLogSchema);
      expectEntitiesToContain(auditLogs[0].entities, [{
        entityType: 'FAX',
        entityId: '',
        entityName: `POST /faxes/metadata`,
        modifiedFields: [],
        attributes: {},
        operation: 'FAX_RECEIVED',
        result: 'FAILURE'
      }]);
    });
  });
})