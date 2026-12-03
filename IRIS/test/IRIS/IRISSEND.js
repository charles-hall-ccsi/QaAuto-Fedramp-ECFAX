const path = require('path');
const jsonpath = require('jsonpath');

const { config, expect, addContext } = require('../../helpers/common_libs');
const { waitForJobCompletion, waitForJobCondition, waitForAPIResponse, consoleWait, obfuscateSensitiveData } = require('../../helpers/utils') // eslint-disable-line no-unused-vars

// Test data imports
const metadataJsonContent = require('../../helpers/datasource/iris_send_api.json');
const metadataemailJsonContent = require('../../helpers/datasource/iris_send_email.json');
const metadatainvalidemailJsonContent = require('../../helpers/datasource/iris_send_invalid_email.json');
const metadatahighresolutionJsonContent = require('../../helpers/datasource/iris_send_high.json');
const metadatatwentycentimeterJsonContent = require('../../helpers/datasource/iris_send_twenty_centimeter.json');
const metadatabadrepoJsonContent = require('../../helpers/datasource/iris_send_bad_repo.json');
const metadataoldrepoJsonContent = require('../../helpers/datasource/iris_send_old_repo.json');
const metadatabaddidJsonContent = require('../../helpers/datasource/iris_send_bad_did.json');
const metadatainvalidskJsonContent = require('../../helpers/datasource/iris_send_bad_sk.json');
const metadatainvalidworkflownamesonContent = require('../../helpers/datasource/iris_send_invalidworkflow.json')
const iRISUsageSummaySchemaTest = require('../../helpers/validation_schema/iRISUsageSummarySchemaTest.json')
const metadataSendFaxNoAttachment = require('../../helpers/datasource/iris_send_no_attachment.json');
const metadatahighresolutiontiffJsonContent = require('../../helpers/datasource/iris_highresolutiontiff.json')
const metadatadocJsonContent = require('../../helpers/datasource/iris_doc.json')
const metadatavsdJsonContent = require('../../helpers/datasource/iris_vsd.json')
const metadatavalidtsidJsonContent = require('../../helpers/datasource/iris_send_valid_tsid.json')
const metadatainvalidtsidJsonContent = require('../../helpers/datasource/iris_send_invalid_tsid.json')
const metadatavalidcalleridJsonContent = require('../../helpers/datasource/iris_send_valid_callerid.json')
const metadatainvalidcalleridJsonContent = require('../../helpers/datasource/iris_send_invalid_callerid.json')
const metadatabadrepositoryJsonContent = require('../../helpers/datasource/iris_send_bad_repository.json');
const metadataunsupprotedJsonContent = require('../../helpers/datasource/iris_unsupported.json');
const metadataretryJsonContent = require('../../helpers/datasource/iris_retry.json');
const metadatamultididJsonContent = require('../../helpers/datasource/iris_multi_did.json');
const metadatamultididnewJsonContent = require('../../helpers/datasource/iris_multi_did_new.json');
const metadatatransactionidJsonContent = require('../../helpers/datasource/iris_send_transaction.json');
const metadatathirtymbJsonContent = require('../../helpers/datasource/iris_send_30MB.json');
const metadatadefaultcsidJsonContent = require('../../helpers/datasource/iris_send_defaultcsid.json');
const metadatacustomcsidJsonContent = require('../../helpers/datasource/iris_send_customcsid.json');
const metadatainactiveskoutboundJsonContent = require('../../helpers/datasource/iris_send_inactivesk_outbound.json');
const metadatac44192JsonContent = require('../../helpers/datasource/C44192_iris_service_prod.json');
const metadatac50940JsonContent = require('../../helpers/datasource/C50940_iris_email_prod.json');
const metadatac54582JsonContent = require('../../helpers/datasource/C54582_iris_multi_did_prod.json');

const IRIS = require('../../helpers/apis/IRIS');
const IRISUSAGE = require('../../helpers/apis/IRISUSAGE');

const iris = new IRIS();
const irisusage = new IRISUSAGE();

let faxNumber;
let response;
let TSID;
let MAX_RETRYCOUNT_TOTAL;
let MAX_RETRYCOUNT_CONNECT;
let MAX_RETRYCOUNT_NOCONNECT;
let SERVICE_NAME;
let ACCOUNT_NAME;
let NAMER;
let EMAIL;
let FAX_NUMBER;
let serviceKey;
let DEFAULT_TENANT_ID;
let ACCOUNT_ID;
let outboundSub;
let CSID;

const endpoint = 'GET IRIS JOBID DATA'
const COMPANY = 'Wayne Industries';
const INVALID_FAX_NUMBER = '15554532322'
const FAX = '14159073093'
const SUBJECT = 'Fax notmultibyte Subject'
const MESSAGE = 'Message goes here'

const SUBJECTPARAGRAPH = 'This is a test subject for big paragraph to validate whether its works as expected'
const MESSAGEPARAGRAPH = 'This is a test message for big paragraph to validate whether its works as expected'

const STATUS_WORKFLOW_NAME = 'ecfax-send'
const STATUS_ACTIVITY_STATE_COMPLETE = 'COMPLETE'
const STATUS_ACTIVITY_STATE_PROCESSING = 'PROCESSING'
const STATUS_ACTIVITY_STATE_SCHEDULED = 'SCHEDULED'
const STATUS_ACTIVITY_STATE_INCOMPLETE = 'INCOMPLETE'
const STATUS_WORKFLOW_STATE_COMPLETE = 'COMPLETE'
const STATUS_WORKFLOW_STATE_PROCESSING = 'PROCESSING'
const STATUS_WORKFLOW_STATE_SCHEDULED = 'SCHEDULED'
const SEND_USAGE = 'complete'
const ACTIVE_STATUS = 'ACTIVE';
const SERVICE_TYPE_OUTBOUND = 'FAX_OUTBOUND';
const ARTIFACT_RETENTION_DAYS = 30;
const RAST_SOURCE = 'coverpage';
const RAST_TYPE = 'pdf2tiff';
const PDF = '.pdf';
const TIFF = '.tiff';
const ERROR_STATUS = 'E07';
const ERROR_STATUS_ONE = 'E02';
const RETRY_POLICY = 60
const RETRY_PAGE_POLICY = 'RESUME'
const INVALIDSERVICEKEY = '2004573'
const SEND_ACCOUNT = 'send-account';
const SEND_RAST_PDF = 'send-rast-pdf';
const IRIS_SEND_USAGE = 'send-usage';
const SEND_FSTOR = 'send-fstor';

// File names for test documents
const validPdf = 'validPdf.pdf';
const twentyCentimeterPdf = 'twentyCentimeter.pdf';
const invalidPdf = 'invalidPdf.pdf';
const thirtyMBPDF = '50MB-924P.pdf';
const docFile = 'Word 2000 DOC File.doc';
const vsdFile = 'Basic Shapes.vsd';
const highresolutionTiff = 'High Resolution.tif';
const onePagePdf = '1Page.pdf';
const unsupportedFILE = 'sample_1.cur';
const STATUS_CODE = 200;
const TRANSACTION_ID = 'bb7d12fd-bcf2-4f03-8998-482443494d41';

async function metadata(json, pdf) {
    const filePath = path.join(`${process.cwd()}`, 'helpers', 'datasource', 'irisAPI', `${pdf}`);

    const res = await iris.postIRISSend({
        additionalHeaders: {},
        allowErrors: false,
        payload: { metadata: json },
        type: 'multipart',
        attach: { file: filePath }
    })

    return res;
}

async function metadataNoFile(json) {
    const res = await iris.postIRISSend({
        additionalHeaders: {},
        allowErrors: false,
        payload: { metadata: json },
        type: 'multipart',
    });

    return res;
}

async function getJobInfodata(jobId) {
    const res = await iris.getJobInfo({
        jobId,
        allowErrors: false
    })

    return res;
}


async function metadata1(json, pdf) {
    const filePath = path.join(`${process.cwd()}`, 'helpers', 'datasource', 'irisAPI', `${pdf}`);
    response = await iris.postIRISSend({
        additionalHeaders: {},
        allowErrors: true,
        payload: { metadata: json },
        type: 'multipart',
        attach: { file: filePath }
    })
}

async function metadata2(json, pdf) {
    const filePath = path.join(`${process.cwd()}`, 'helpers', 'datasource', 'irisAPI', `${pdf}`);

    const res = await iris.postIRISSend1({
        additionalHeaders: {},
        allowErrors: false,
        payload: { metadata: json },
        type: 'multipart',
        attach: { file: filePath }
    })

    return res;
}

async function uuidPatternMatcher() {
    const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-5][0-9a-f]{3}-[089ab][0-9a-f]{3}-[0-9a-f]{12}/
    expect(uuid.test(response.body.metadata.job_data.fstor.repository_id))
        .to.equal(true)
}

async function uuidPatternWithTiffMatcher() {
    const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/
    expect(uuid.test(response.body.metadata.job_data.fstor.repository_id))
        .to.equal(true)
}

async function uuidPatternWithId() {
    const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/
    expect(uuid.test(response.body.metadata.acs_data.subscription_id))
        .to.equal(true)
    expect(uuid.test(response.body.metadata.acs_data.tenant_id))
        .to.equal(true)
    expect(uuid.test(response.body.metadata.acs_data.service_id))
        .to.equal(true)
    expect(uuid.test(response.body.metadata.acs_data.account_id))
        .to.equal(true)
}

async function statDateFormat() {
    const uuid = /[0-9]{4}-[0-9]{2}-[0-9A-T]{5}:[0-9]{2}:[0-9]{2}.[0-9A-Z]{7}/
    expect(uuid.test(response.body.metadata.acs_data.start_date))
        .to.equal(true)
}
async function createdDateFormat() {
    const uuid = /[0-9]{4}-[0-9]{2}-[0-9A-T]{5}:[0-9]{2}:[0-9]{2}.[0-9A-Z]{7}/
    expect(uuid.test(response.body.metadata.acs_data.created_ts))
        .to.equal(true)
    expect(uuid.test(response.body.metadata.acs_data.updated_ts))
        .to.equal(true)
}
async function statDateFormatNew() {
    const uuid = /[0-9]{4}-[0-9]{2}-[0-9A-T]{5}:[0-9]{2}:[0-9]{2}.[0-9A-Z]{7}/
    expect(uuid.test(response.body.metadata.acs_data.start_date))
        .to.equal(true)
}

async function rastResponse() {
    // Validating rast_coverpage 
    for (let i = 0; i < 1; i += 1) {

        expect(response.body.metadata.rast_document.rast_steps.coverpage[i].source, "Response metadata  source file does not contain respective data")
            .to.be.oneOf([RAST_SOURCE, '.pdf'])
        expect(response.body.metadata.rast_document.rast_steps.coverpage[i].result, "Response metadata result does not contain respective data")
            .to.be.contain.oneOf([PDF, TIFF])
        expect(response.body.metadata.rast_document.rast_steps.coverpage[i].faxable, "Response metadata faxable does not contain respective data")
            .to.be.oneOf([false, true])
        expect(response.body.metadata.rast_document.rast_steps.coverpage[i].pages, "Response metadata pages does not contain respective data")
            .to.be.within(0, 100)
        expect(response.body.metadata.rast_document.rast_steps.coverpage[i].rast_type, "Response metadata result does not contain respective data")
            .to.be.oneOf([RAST_SOURCE, RAST_TYPE])
    }
}

async function faxRecipient() {
    // Validating fax_recipient
    expect(response.body.metadata.job_data.fax_recipient.name, "Response metadata  fax_recipient does not contain respective data")
        .to.equal(NAMER)
    expect(response.body.metadata.job_data.fax_recipient.company, "Response metadata  fax_recipient does not contain respective data")
        .to.equal(COMPANY)
    expect(response.body.metadata.job_data.fax_recipient.fax_number, "Response metadata  fax_recipient does not contain respective data")
        .to.equal(FAX_NUMBER)
}


describe('IRIS Send end-to-end workflow', async () => {

    before('set latest data from config file', async () => {
        
        serviceKey = config.get('account_details.outbound_servicekey');
        outboundSub = config.get('account_details.outbound_subscription_id');
        DEFAULT_TENANT_ID = config.get('account_details.tenant_id');
        TSID = config.get('account_details.tsid');
        MAX_RETRYCOUNT_TOTAL = config.get('account_details.max_retrycount_total');
        MAX_RETRYCOUNT_CONNECT = config.get('account_details.max_retrycount_connect');
        MAX_RETRYCOUNT_NOCONNECT = config.get('account_details.max_retrycount_noconnect');
        SERVICE_NAME = config.get('account_details.service_name');
        ACCOUNT_NAME = config.get('account_details.account_name');
        ACCOUNT_ID = config.get('account_details.account_id');
        CSID = config.get('account_details.csid');
        FAX_NUMBER = config.get('account_details.did');
        NAMER = config.get('account_details.namer');
        EMAIL = config.get('account_details.email_address');
        faxNumber = config.get('account_details.did').toString();
    })

    it('C44192,C44193, C54543, C45562, C44194, C56422, C44201, C50940, C52903, C44199, C44216, C52905, C59151, C44200, C52963 IRIS-API > Validate the Fax Received Successfully *@smoke, @regression* ', async function () {
        metadataJsonContent.job_data.originator.service_key = serviceKey
        metadataJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadataJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadataJsonContent, validPdf)

        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating fax_recipient
        await faxRecipient()
        expect(response.body.metadata.job_data.fax_recipient.cover_page.subject, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(SUBJECTPARAGRAPH)
        expect(response.body.metadata.job_data.fax_recipient.cover_page.message, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(MESSAGEPARAGRAPH)

        // Validating status response
        expect(response.body.status.activity_state, "Response status does not contain respective data")
            .to.be.oneOf([STATUS_ACTIVITY_STATE_COMPLETE, STATUS_ACTIVITY_STATE_INCOMPLETE, STATUS_ACTIVITY_STATE_PROCESSING, STATUS_ACTIVITY_STATE_SCHEDULED])
        expect(response.body.metadata.workflow_name, "Response status does not contain respective data")
            .to.equal(STATUS_WORKFLOW_NAME)
        expect(response.body.status.workflow_state, "Response status does not contain respective data")
            .to.be.oneOf([STATUS_WORKFLOW_STATE_COMPLETE, STATUS_WORKFLOW_STATE_PROCESSING, STATUS_WORKFLOW_STATE_SCHEDULED])

        // Validating acs_data
        if (faxNumber === FAX) {
            await statDateFormatNew()
            // Validating acs_data attributes
            expect(response.body.metadata.acs_data.attributes.tsid, "Response tsid does not contain respective data")
                .to.equal(TSID)
        }
        else {
            await statDateFormat()
            expect(response.body.metadata.acs_data.attributes.tsid, "Response tsid does not contain respective data")
                .to.equal(TSID)
        }
        await createdDateFormat()

        expect(response.body.metadata.acs_data.status, "Response status does not contain respective data")
            .to.equal(ACTIVE_STATUS)
        expect(response.body.metadata.acs_data.service_name, "Response service name does not contain respective data")
            .to.equal(SERVICE_NAME)
        expect(response.body.metadata.acs_data.service_type, "Response service type does not contain respective data")
            .to.equal(SERVICE_TYPE_OUTBOUND)
        expect(response.body.metadata.acs_data.account_name, "Response account name does not contain respective data")
            .to.equal(ACCOUNT_NAME)

        // Validating acs_data attributes

        expect(response.body.metadata.acs_data.attributes.max_retrycount_total, "Response max_retrycount_total does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_TOTAL)
        expect(response.body.metadata.acs_data.attributes.max_retrycount_connect, "Response max_retrycount_connect does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_CONNECT)
        expect(response.body.metadata.acs_data.attributes.max_retrycount_noconnect, "Response max_retrycount_noconnect does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_NOCONNECT)
        expect(response.body.metadata.acs_data.attributes.artifact_retention_days, "Response artifact_retention_days does not contain respective data")
            .to.equal(ARTIFACT_RETENTION_DAYS)

        // Validating send_usage
        expect(response.body.metadata.send_usage.status, "Response send_usage does not contain respective data")
            .to.equal(SEND_USAGE)

        const IRIS_SEND_ACCOUNT_STATUS_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-account')]`))
        expect(IRIS_SEND_ACCOUNT_STATUS_COMPLETE_STATUS).to.contain(SEND_ACCOUNT)
        const IRIS_SEND_RAST_PDF_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-rast-pdf')]`))
        expect(IRIS_SEND_RAST_PDF_COMPLETE_STATUS).to.contain(SEND_RAST_PDF)
        const IRIS_SEND_USAGE_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-usage')]`))
        expect(IRIS_SEND_USAGE_COMPLETE_STATUS).to.contain(IRIS_SEND_USAGE)
        const IRIS_SEND_FSTOR_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-fstor')]`))
        expect(IRIS_SEND_FSTOR_COMPLETE_STATUS).to.contain(SEND_FSTOR)

        // Validating fsssend response
        expect(response.body.metadata.fssend.fax_status_code, "Response fssend  fax_status_code file does not contain respective data")
            .to.be.within(0, 71)
        expect(response.body.metadata.fssend.fax_sent, "Response fssend  fax_sent file does not contain respective data")
            .to.be.oneOf([false, true])
        expect(response.body.metadata.fssend.attempts, "Response fssend  attempts file does not contain respective data")
            .to.be.within(0, 10)

        for (let i = 0; i < 1; i += 1) {
            expect(response.body.metadata.fssend.attempt_logs[i].id, "Response fssend  id file does not contain respective data")
                .to.be.within(0, 10)
            expect(response.body.metadata.fssend.attempt_logs[i].fax_status_code, "Response fssend  fax_status_code file does not contain respective data")
                .to.be.within(0, 71)
            expect(response.body.metadata.fssend.attempt_logs[i].last_page_sent, "Response fssend  last_page_sent file does not contain respective data")
                .to.be.within(0, 10)
        }
        // Validating send_usage
        expect(response.body.metadata.send_usage.status, "Response send_usage does not contain respective data")
            .to.equal(SEND_USAGE)

        // Validating send_router    
        expect(response.body.metadata.send_router.retry_count, "Response metadata send_router.retry_count does not contain respective data")
            .to.be.within(0, 10)
        expect(response.body.metadata.send_router.max_retry, "Response metadata send_router.max_retry does not contain respective data")
            .to.be.within(0, 10)
    })

    it('C44192 IRIS-API > Validate the Fax Received Successfully *@prod*', async function () {
        metadatac44192JsonContent.job_data.originator.service_key = serviceKey
        metadatac44192JsonContent.job_data.originator.tsid = TSID
        metadatac44192JsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatac44192JsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatac44192JsonContent, validPdf)

        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating fax_recipient
        await faxRecipient()
        expect(response.body.metadata.job_data.fax_recipient.cover_page.subject, "Response metadata  fax_recipient does not contain respective data")
            .to.equal('Testing purpose')
        expect(response.body.metadata.job_data.fax_recipient.cover_page.message, "Response metadata  fax_recipient does not contain respective data")
            .to.equal('Sending a message Consesnsus.')

        // Validating status response
        expect(response.body.status.activity_state, "Response status does not contain respective data")
            .to.be.oneOf([STATUS_ACTIVITY_STATE_COMPLETE, STATUS_ACTIVITY_STATE_PROCESSING, STATUS_ACTIVITY_STATE_SCHEDULED])
        expect(response.body.metadata.workflow_name, "Response status does not contain respective data")
            .to.equal(STATUS_WORKFLOW_NAME)
        expect(response.body.status.workflow_state, "Response status does not contain respective data")
            .to.be.oneOf([STATUS_WORKFLOW_STATE_COMPLETE, STATUS_WORKFLOW_STATE_PROCESSING, STATUS_WORKFLOW_STATE_SCHEDULED])

        // Validating acs_data
        if (faxNumber === FAX) {
            await statDateFormatNew()
            // Validating acs_data attributes
            expect(response.body.metadata.acs_data.attributes.tsid, "Response tsid does not contain respective data")
                .to.equal(TSID)
        }
        else {
            await statDateFormat()
            expect(response.body.metadata.acs_data.attributes.tsid, "Response tsid does not contain respective data")
                .to.equal(TSID)
        }
        await createdDateFormat()

        expect(response.body.metadata.acs_data.status, "Response status does not contain respective data")
            .to.equal(ACTIVE_STATUS)
        expect(response.body.metadata.acs_data.service_name, "Response service name does not contain respective data")
            .to.equal(SERVICE_NAME)
        expect(response.body.metadata.acs_data.service_type, "Response service type does not contain respective data")
            .to.equal(SERVICE_TYPE_OUTBOUND)
        expect(response.body.metadata.acs_data.account_name, "Response account name does not contain respective data")
            .to.equal(ACCOUNT_NAME)

        // Validating acs_data attributes

        expect(response.body.metadata.acs_data.attributes.max_retrycount_total, "Response max_retrycount_total does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_TOTAL)
        expect(response.body.metadata.acs_data.attributes.max_retrycount_connect, "Response max_retrycount_connect does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_CONNECT)
        expect(response.body.metadata.acs_data.attributes.max_retrycount_noconnect, "Response max_retrycount_noconnect does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_NOCONNECT)
        expect(response.body.metadata.send_router.interval_sec, "Response interval_sec does not contain respective data")
            .to.equal(RETRY_POLICY)
        expect(response.body.metadata.send_router.retry_page_policy, "Response retry_page_policy does not contain respective data")
            .to.equal('RESUME_WITH_FIRST_PAGE')

        // Validating send_usage
        expect(response.body.metadata.send_usage.status, "Response send_usage does not contain respective data")
            .to.equal(SEND_USAGE)

        const IRIS_SEND_ACCOUNT_STATUS_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-account')]`))
        expect(IRIS_SEND_ACCOUNT_STATUS_COMPLETE_STATUS).to.contain(SEND_ACCOUNT)
        const IRIS_SEND_RAST_PDF_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-rast-pdf')]`))
        expect(IRIS_SEND_RAST_PDF_COMPLETE_STATUS).to.contain(SEND_RAST_PDF)
        const IRIS_SEND_USAGE_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-usage')]`))
        expect(IRIS_SEND_USAGE_COMPLETE_STATUS).to.contain(IRIS_SEND_USAGE)
        const IRIS_SEND_FSTOR_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-fstor')]`))
        expect(IRIS_SEND_FSTOR_COMPLETE_STATUS).to.contain(SEND_FSTOR)

        // Validating fsssend response
        expect(response.body.metadata.fssend.fax_status_code, "Response fssend  fax_status_code file does not contain respective data")
            .to.be.within(0, 71)
        expect(response.body.metadata.fssend.fax_sent, "Response fssend  fax_sent file does not contain respective data")
            .to.be.oneOf([false, true])
        expect(response.body.metadata.fssend.attempts, "Response fssend  attempts file does not contain respective data")
            .to.be.within(0, 10)

        for (let i = 0; i < 1; i += 1) {
            expect(response.body.metadata.fssend.attempt_logs[i].id, "Response fssend  id file does not contain respective data")
                .to.be.within(0, 10)
            expect(response.body.metadata.fssend.attempt_logs[i].fax_status_code, "Response fssend  fax_status_code file does not contain respective data")
                .to.be.within(0, 71)
            expect(response.body.metadata.fssend.attempt_logs[i].last_page_sent, "Response fssend  last_page_sent file does not contain respective data")
                .to.be.within(0, 10)
        }
        // Validating send_usage
        expect(response.body.metadata.send_usage.status, "Response send_usage does not contain respective data")
            .to.equal(SEND_USAGE)

        // Validating send_router    
        expect(response.body.metadata.send_router.retry_count, "Response metadata send_router.retry_count does not contain respective data")
            .to.be.within(0, 10)
        expect(response.body.metadata.send_router.max_retry, "Response metadata send_router.max_retry does not contain respective data")
            .to.be.within(0, 10)
    })

    it('C50940 Send a fax with email > IRIS-API > Validate the Fax Received Successfully *@smoke, @regression* ', async function () {
        metadataemailJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadataemailJsonContent.job_data.fax_recipient.name = NAMER
        metadataemailJsonContent.job_data.originator.email = EMAIL
        metadataemailJsonContent.job_data.originator.tsid = TSID
        const res = await metadata(metadataemailJsonContent, validPdf)

        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating fax_recipient
        await faxRecipient()
        expect(response.body.metadata.job_data.fax_recipient.cover_page.subject, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(SUBJECTPARAGRAPH)
        expect(response.body.metadata.job_data.fax_recipient.cover_page.message, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(MESSAGEPARAGRAPH)

        // Validating status response
        expect(response.body.status.activity_state, "Response status does not contain respective data")
            .to.be.oneOf([STATUS_ACTIVITY_STATE_COMPLETE, STATUS_ACTIVITY_STATE_PROCESSING, STATUS_ACTIVITY_STATE_SCHEDULED])
        expect(response.body.metadata.workflow_name, "Response status does not contain respective data")
            .to.equal(STATUS_WORKFLOW_NAME)
        expect(response.body.status.workflow_state, "Response status does not contain respective data")
            .to.be.oneOf([STATUS_WORKFLOW_STATE_COMPLETE, STATUS_WORKFLOW_STATE_PROCESSING, STATUS_WORKFLOW_STATE_SCHEDULED])

        // Validating acs_data
        await uuidPatternWithId()
        // Validating acs_data attributes
        await statDateFormat()
        expect(response.body.metadata.acs_data.attributes.tsid, "Response tsid does not contain respective data")
            .to.be.a('string').and.not.be.empty
        await createdDateFormat()

        expect(response.body.metadata.acs_data.status, "Response status does not contain respective data")
            .to.equal(ACTIVE_STATUS)
        expect(response.body.metadata.acs_data.service_name, "Response service name does not contain respective data")
            .to.equal(SERVICE_NAME)
        expect(response.body.metadata.acs_data.service_type, "Response service type does not contain respective data")
            .to.equal(SERVICE_TYPE_OUTBOUND)
        expect(response.body.metadata.acs_data.account_name, "Response account name does not contain respective data")
            .to.equal(ACCOUNT_NAME)

        expect(response.body.metadata.acs_data.attributes.max_retrycount_total, "Response max_retrycount_total does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_TOTAL)
        expect(response.body.metadata.acs_data.attributes.max_retrycount_connect, "Response max_retrycount_connect does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_CONNECT)
        expect(response.body.metadata.acs_data.attributes.max_retrycount_noconnect, "Response max_retrycount_noconnect does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_NOCONNECT)
        expect(response.body.metadata.acs_data.attributes.artifact_retention_days, "Response artifact_retention_days does not contain respective data")
            .to.equal(ARTIFACT_RETENTION_DAYS)

        // Validating send_usage
        expect(response.body.metadata.send_usage.status, "Response send_usage does not contain respective data")
            .to.equal(SEND_USAGE)

        const IRIS_SEND_ACCOUNT_STATUS_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-account')]`))
        expect(IRIS_SEND_ACCOUNT_STATUS_COMPLETE_STATUS).to.contain(SEND_ACCOUNT)
        const IRIS_SEND_RAST_PDF_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-rast-pdf')]`))
        expect(IRIS_SEND_RAST_PDF_COMPLETE_STATUS).to.contain(SEND_RAST_PDF)
        const IRIS_SEND_USAGE_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-usage')]`))
        expect(IRIS_SEND_USAGE_COMPLETE_STATUS).to.contain(IRIS_SEND_USAGE)
        const IRIS_SEND_FSTOR_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-fstor')]`))
        expect(IRIS_SEND_FSTOR_COMPLETE_STATUS).to.contain(SEND_FSTOR)
    })

    it('C50940 Send a fax with email > IRIS-API > Validate the Fax Received Successfully *@prod*', async function () {
        metadatac50940JsonContent.job_data.originator.tsid = TSID
        metadatac50940JsonContent.job_data.originator.email = EMAIL
        metadatac50940JsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatac50940JsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatac50940JsonContent, validPdf)

        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating fax_recipient
        await faxRecipient()
        expect(response.body.metadata.job_data.fax_recipient.cover_page.subject, "Response metadata  fax_recipient does not contain respective data")
            .to.equal('Testing purpose')
        expect(response.body.metadata.job_data.fax_recipient.cover_page.message, "Response metadata  fax_recipient does not contain respective data")
            .to.equal('Sending a message Consesnsus.')

        //  Validating email
        expect(response.body.metadata.job_data.originator.email, "Response body does not contain respective email id")
            .to.equal(EMAIL)

        // Validating status response
        expect(response.body.status.activity_state, "Response status does not contain respective data")
            .to.be.oneOf([STATUS_ACTIVITY_STATE_COMPLETE, STATUS_ACTIVITY_STATE_PROCESSING, STATUS_ACTIVITY_STATE_SCHEDULED])
        expect(response.body.metadata.workflow_name, "Response status does not contain respective data")
            .to.equal(STATUS_WORKFLOW_NAME)
        expect(response.body.status.workflow_state, "Response status does not contain respective data")
            .to.be.oneOf([STATUS_WORKFLOW_STATE_COMPLETE, STATUS_WORKFLOW_STATE_PROCESSING, STATUS_WORKFLOW_STATE_SCHEDULED])

        // Validating acs_data
        await uuidPatternWithId()
        if (faxNumber === FAX) {
            await statDateFormatNew()
            // Validating acs_data attributes - TSID comes from the subscription the API selected
            expect(response.body.metadata.acs_data.attributes.tsid, "Response tsid does not contain respective data")
                .to.be.a('string').and.not.be.empty
        }
        else {
            await statDateFormat()
            expect(response.body.metadata.acs_data.attributes.tsid, "Response tsid does not contain respective data")
                .to.be.a('string').and.not.be.empty
        }
        await createdDateFormat()

        expect(response.body.metadata.acs_data.status, "Response status does not contain respective data")
            .to.equal(ACTIVE_STATUS)
        expect(response.body.metadata.acs_data.service_name, "Response service name does not contain respective data")
            .to.equal(SERVICE_NAME)
        expect(response.body.metadata.acs_data.service_type, "Response service type does not contain respective data")
            .to.equal(SERVICE_TYPE_OUTBOUND)
        expect(response.body.metadata.acs_data.account_name, "Response account name does not contain respective data")
            .to.equal(ACCOUNT_NAME)

        expect(response.body.metadata.acs_data.attributes.max_retrycount_total, "Response max_retrycount_total does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_TOTAL)
        expect(response.body.metadata.acs_data.attributes.max_retrycount_connect, "Response max_retrycount_connect does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_CONNECT)
        expect(response.body.metadata.acs_data.attributes.max_retrycount_noconnect, "Response max_retrycount_noconnect does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_NOCONNECT)
        expect(response.body.metadata.send_router.interval_sec, "Response interval_sec does not contain respective data")
            .to.equal(RETRY_POLICY)
        expect(response.body.metadata.send_router.retry_page_policy, "Response retry_page_policy does not contain respective data")
            .to.equal('RESUME_WITH_FIRST_PAGE')

        // Validating send_usage
        expect(response.body.metadata.send_usage.status, "Response send_usage does not contain respective data")
            .to.equal(SEND_USAGE)

        const IRIS_SEND_ACCOUNT_STATUS_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-account')]`))
        expect(IRIS_SEND_ACCOUNT_STATUS_COMPLETE_STATUS).to.contain(SEND_ACCOUNT)
        const IRIS_SEND_RAST_PDF_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-rast-pdf')]`))
        expect(IRIS_SEND_RAST_PDF_COMPLETE_STATUS).to.contain(SEND_RAST_PDF)
        const IRIS_SEND_USAGE_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-usage')]`))
        expect(IRIS_SEND_USAGE_COMPLETE_STATUS).to.contain(IRIS_SEND_USAGE)
        const IRIS_SEND_FSTOR_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_state=='COMPLETE' && @.source=='send-fstor')]`))
        expect(IRIS_SEND_FSTOR_COMPLETE_STATUS).to.contain(SEND_FSTOR)
    })

    it('C44196, C56422 tiff/pdf file > Validate SUCCESS message when gets notification after TIFF/pdf is stored in S3 (Rast) *@regression*', async function () {
        metadataJsonContent.job_data.originator.service_key = serviceKey
        metadataJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadataJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadataJsonContent, validPdf)

        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        await rastResponse();
    })

    it('C44195, C52894, C46042, C44198, C44197, C46800 Validate SUCCESS message when gets notification after sored file in S3 (Rast Router)) *@smoke, @regression*', async function () {
        metadataJsonContent.job_data.originator.service_key = serviceKey
        metadataJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadataJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadataJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating rast_coverpage 

        // Validating rast

        // Validating send_router    
        expect(response.body.metadata.send_router.retry_count, "Response metadata send_router.retry_count does not contain respective data")
            .to.be.within(0, 10)
        expect(response.body.metadata.send_router.max_retry, "Response metadata send_router.max_retry does not contain respective data")
            .to.be.within(0, 10)
    })

    it('C52891, C45518, C52892 Send a Fax with multibyte subject/message > Validate Cover Page - multibyte is stripped *@smoke, @regression*', async function () {
        metadataJsonContent.job_data.originator.service_key = serviceKey
        metadataJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadataJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadataJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating rast_coverpage pdf file types 
        expect(response.body.metadata.rast_document.rast_steps.coverpage[0].result, "Response metadata result does not contain respective data")
            .to.be.contain.oneOf([PDF, TIFF])
        expect(response.body.metadata.job_data.fax_recipient.cover_page.subject, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(SUBJECTPARAGRAPH)
        expect(response.body.metadata.job_data.fax_recipient.cover_page.message, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(MESSAGEPARAGRAPH)
    })

    it('C48213 Healthcheck Endpoints Validate SUCCESS in returned messages from IRIS health endpoints', async () => {
        await consoleWait();

        response = await iris.getHealthInfo({
            allowErrors: false,
        })

        expect(response.status, "Response body does not contain respective status code data")
            .to.equal(STATUS_CODE)

        await consoleWait();

        response = await iris.getIrisInfo({
            allowErrors: false,
        })

        expect(response.status, "Response body does not contain respective status code data")
            .to.equal(STATUS_CODE)
    })

    it('C46078 Validate version of activities', async () => {
        await consoleWait();

        response = await iris.getStatusInfoVersionController({
            allowErrors: false,
        })
        expect(response.status, "Response body does not contain respective status code data")
            .to.equal(STATUS_CODE)
        expect(response.body[0].instances[0].version, "Response body does not contain respective version data")
            .to.exist;
            
        await consoleWait();

        response = await iris.getStatusInfoVersionActivityController({
            allowErrors: false,
        })

        expect(response.status, "Response body does not contain respective status code data")
            .to.equal(STATUS_CODE)
        expect(response.body[0].version, "Response body does not contain respective status code data")
            .to.exist;
    })

    it('C48129 A Healthcheck Endpoints Validate SUCCESS in returned messages from Usage health endpoints *@regression*, ', async () => {
        await consoleWait();
        //           servicekey: '1000077',
        //           allowErrors: false,
        //       })

        //        }
        //    }
        response = await irisusage.getUsageInfoData({
            servicekey: serviceKey,
            allowErrors: false,
        })
        expect(response.body.account.tenant_id, "Response body does not contain proper json response").to.equal(DEFAULT_TENANT_ID)
        expect(response.body.account.account_id, "Response body does not contain proper json response").to.equal(ACCOUNT_ID)
        expect(response.body.account.service_key.toString(), "Response body does not contain proper json response").to.equal(serviceKey.toString())
        expect(response.body.account.subscription_id, "Response body does not contain proper json response").to.equal(outboundSub)
        expect(response.body.account.service_type, "Response body does not contain proper json response").to.equal(iRISUsageSummaySchemaTest.account.service_type)

        for (let i = 0; i <= 4; i += 1) {
            expect(response.body.fax_summary[i].usage_id, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].submitted_ts, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].usage_ts, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].message_id, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].repository_id, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].duration, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].total_duration, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].pages, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].transmitted_pages, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].from_number, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].to_number, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].tsid, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].csid, "Response body does not contain proper json response").to.not.equal("")
            expect(response.body.fax_summary[i].caller_id, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].status, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].status_code, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].attempt_count, "Response body does not contain proper json response").to.not.equal(null)
            expect(response.body.fax_summary[i].faxpedite, "Response body does not contain proper json response").to.not.equal(null)
        }
        expect(response.body.total_records, "Response body does not contain proper json response").to.not.equal(null)
        expect(response.body.current_page, "Response body does not contain proper json response").to.not.equal(null)
        expect(response.body.total_pages, "Response body does not contain proper json response").to.not.equal(null)
        //    }
    })

    it('C48129 B Healthcheck Endpoints Validate SUCCESS in returned messages from Usage health endpoints *@smoke, @regression* ', async () => {
        await consoleWait();

        response = await irisusage.getHealthInfo({
            allowErrors: false,
        })

        expect(response.status, "Response body does not contain respective status code data")
            .to.equal(STATUS_CODE)

        await consoleWait();

        response = await irisusage.getIrisInfo({
            allowErrors: false,
        })

        expect(response.status, "Response body does not contain respective status code data")
            .to.equal(STATUS_CODE)
    })

    it('C46034 IRIS API send a Fax with valid e-mail address > Validate Send Fax account *@regression*', async function () {
        metadataemailJsonContent.job_data.originator.email = EMAIL
        metadataemailJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadataemailJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadataemailJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        //  Validating email
        expect(response.body.metadata.job_data.originator.email, "Response body does not contain respective email id")
            .to.equal(EMAIL)

        // Validating SUBJECT/MESSAGE Paragraph
        expect(response.body.metadata.job_data.fax_recipient.cover_page.subject, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(SUBJECTPARAGRAPH)
        expect(response.body.metadata.job_data.fax_recipient.cover_page.message, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(MESSAGEPARAGRAPH)
    })

    it('C52890 IRIS API send a Fax with invalid e-mail address > Validate Send Fax account give an error *@regression*', async function () {
        metadatainvalidemailJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatainvalidemailJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatainvalidemailJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        const IRIS_SEND_ACCOUNT_STATUS_COMPLETE_STATUS = JSON.stringify(jsonpath.query(response.body, `$..workflow_events[?(@.activity_transition=='failure' && @.activity=='send-account')]`))
        expect(IRIS_SEND_ACCOUNT_STATUS_COMPLETE_STATUS).to.contain("failure")
    })

    it('C46122, C55757, C54535, C54536, C45522, C53945, C58825, C58826, C58827, C58828, C58829, C58830, C58831, C54541, C54542, C55758, C55755, C55753, C55754, C55759, C55756, C54530, C46118, C48258, C58906, C54528, C52889, C58971, C60725 Send Fax > Validate Different File Type Rasted *@regression*', async function () {
        metadatahighresolutionJsonContent.job_data.originator.service_key = serviceKey
        metadatahighresolutionJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatahighresolutionJsonContent.job_data.fax_recipient.name = NAMER

        const res = await metadata(metadatatwentycentimeterJsonContent, twentyCentimeterPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Given file not supported
        await metadata(metadatatwentycentimeterJsonContent, twentyCentimeterPdf, 400000)

    })

    it('C48363, C52981, C46050, C48256 IRIS API send fax with old (previously used) repo_id > Validate send-fs reports FSTOR *@smoke, @regression*', async function () {
        metadataoldrepoJsonContent.job_data.originator.service_key = serviceKey
        metadataoldrepoJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadataoldrepoJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadataoldrepoJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        await uuidPatternWithTiffMatcher()


        // // Log addition
        // this.test.response = response;

    })

    it('C46053, C52900, C58832, C59166, C52895 IRIS IRIS API send a bad pdf > Validate error is generated *@regression* ', async function () {
        metadatabadrepoJsonContent.job_data.originator.service_key = serviceKey
        metadatabadrepoJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatabadrepoJsonContent.job_data.fax_recipient.name = NAMER
        metadatabadrepoJsonContent.job_data.fax_recipient.cover_page.suppress_cover_page = false
        const res = await metadata(metadatabadrepoJsonContent, invalidPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating rast cocerage
        expect(response.body.metadata.rast_document.rast_steps.coverpage, "Response metadata coverpage does not contain respective data")
            .to.be.eql([])
    })

    it('C52897, C52904 IRIS IRIS API send a bad pdf > Validate error is generated *@regression* @charles', async function () {
        metadatabaddidJsonContent.job_data.originator.service_key = serviceKey
        metadatabaddidJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatabaddidJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatabaddidJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 200000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.body.metadata.fssend.fax_status_code, "Response fssend fax_status_code file does not contain respective data")
            .to.be.within(0, 71)
        expect(response.body.metadata.fssend.fax_sent, "Response fssend fax_sent file does not contain respective data")
            .to.be.oneOf([false, true])
        expect(response.body.metadata.fssend.attempts, "Response fssend attempts file does not contain respective data")
            .to.be.within(0, 10)
    })

    it('C52901 IRIS API send fax to invalid DID > Validate watchdog reports non-billable event and schedules retries *@smoke, @regression*, *@prod*, ', async function () {
        metadataJsonContent.job_data.originator.service_key = serviceKey
        metadataJsonContent.job_data.fax_recipient.fax_number = INVALID_FAX_NUMBER
        metadataJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadataJsonContent, validPdf)
        const jobId = res.body.job_id

        // Invalid-DID sends fail and the watchdog SCHEDULES a retry; the job
        // intentionally does not reach a terminal state. Wait until the retry
        // has been scheduled (send_router.retry_count reaches the configured
        // max_retry) rather than waiting for completion, which would time out.
        response = await waitForJobCondition(
            getJobInfodata,
            jobId,
            r => {
                const sendRouter = r?.body?.metadata?.send_router;
                const maxRetry = r?.body?.metadata?.job_data?.retry_policy?.max_retry;
                return sendRouter && typeof sendRouter.retry_count === 'number'
                    && typeof maxRetry === 'number' && sendRouter.retry_count >= maxRetry;
            },
            300000
        )

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating send_router    
        expect(response.body.metadata.send_router.retry_count, "Response metadata send_router.retry_count does not contain respective data")
            .to.equal(response.body.metadata.job_data.retry_policy.max_retry)
        expect(response.body.metadata.send_router.max_retry, "Response metadata send_router.max_retry does not contain respective data")
            .to.be.within(0, 10)
    })

    it('C46077, C54537 IRIS API send fax > Check Send-FSTOR and FSTOR API > Validate SUCCESS when account data is stored *@smoke, @regression, ', async function () {
        metadatabadrepoJsonContent.job_data.originator.service_key = serviceKey
        metadatabadrepoJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatabadrepoJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatabadrepoJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating repository_id
        await uuidPatternMatcher()

        // Validating job_id
        expect(response.body.metadata.job_id, "Job_id does not match")
            .to.equal(jobId)

        // Validating fax_recipient
        await faxRecipient()

        expect(response.body.metadata.job_data.fax_recipient.cover_page.subject, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(SUBJECT)
        expect(response.body.metadata.job_data.fax_recipient.cover_page.message, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(MESSAGE)

        expect(response.body.metadata.job_data.fax_recipient.cover_page.suppress_cover_page, "Response metadata  fax_recipient does not contain respective data")
            .to.be.oneOf([true, false])

        // Validating rast_coverpage
    })

    it('C47224, C53943 IRIS API send a Fax with invalid servicekey > Validate Send Fax account gives an error *@smoke, @regression*, ', async function () {
        metadatainvalidskJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatainvalidskJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatainvalidskJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)
        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating fax_recipient
        await faxRecipient()
        expect(response.body.metadata.job_data.fax_recipient.cover_page.subject, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(SUBJECT)
        expect(response.body.metadata.job_data.fax_recipient.cover_page.message, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(MESSAGE)

        // Validating status response
        expect(response.body.status.activity_state, "Response status does not contain respective data")
            .to.be.oneOf([STATUS_ACTIVITY_STATE_COMPLETE, STATUS_ACTIVITY_STATE_PROCESSING, STATUS_ACTIVITY_STATE_SCHEDULED])
        expect(response.body.metadata.workflow_name, "Response status does not contain respective data")
            .to.equal(STATUS_WORKFLOW_NAME)
        expect(response.body.status.workflow_state, "Response status does not contain respective data")
            .to.be.oneOf([STATUS_WORKFLOW_STATE_COMPLETE, STATUS_WORKFLOW_STATE_PROCESSING, STATUS_WORKFLOW_STATE_SCHEDULED])

        // Validatin service_key 
        expect(response.body.metadata.job_data.originator.service_key, "Response service_key does not contain respective data")
            .to.equal(INVALIDSERVICEKEY)

        // Validate error status details
        expect(response.body.workflow_events[5].activity, "Response satus does not contain respective data")
            .to.equal("send-account")
        expect(response.body.workflow_events[5].activity_transition, "Response satus_code does not contain respective data")
            .to.equal("failure")
        // }
    })

    it('C53944 Send a fax > Inactive Service Key Outbound *@regression*', async function () {
        metadatainactiveskoutboundJsonContent.job_data.fax_recipient.name = NAMER

        const res = await metadata(metadatainactiveskoutboundJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating fax_recipient
        expect(response.body.metadata.job_data.fax_recipient.name, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(NAMER);
        expect(response.body.metadata.job_data.fax_recipient.company, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(COMPANY);
        expect(response.body.metadata.job_data.fax_recipient.fax_number, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(metadatainactiveskoutboundJsonContent.job_data.fax_recipient.fax_number);
        expect(response.body.metadata.job_data.fstor.repository_id, "Response metadata  repository_id does not contain respective data")
            .to.equal(metadatainactiveskoutboundJsonContent.job_data.fstor.repository_id);
        expect(response.body.metadata.job_id, "Response metadata job_id does not contain respective data")
            .to.equal(jobId);

    })


    it('C58034, C58035, C58036, C58037, C59358 Validate .doc/.docx File Format *@smoke, @regression*', async function () {
        metadatadocJsonContent.job_data.originator.service_key = serviceKey
        metadatadocJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatadocJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatadocJsonContent, docFile)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.body.metadata.job_data.fax_documents[0], "Response metadata file_name does not contain respective data")
            .to.contain('.doc')
        await faxRecipient()
    })

    it('C58698, C58833 Send a fax > Validate Rast-router successfully *@smoke, @regression*, ', async function () {
        metadataJsonContent.job_data.originator.service_key = serviceKey
        metadataJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadataJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadataJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;


        // Validating fax_recipient
        await faxRecipient()
        await rastResponse()

        metadatahighresolutiontiffJsonContent.job_data.originator.service_key = serviceKey
        metadatahighresolutiontiffJsonContent.job_data.fax_recipient.fax_number = faxNumber
        const res1 = await metadata(metadatahighresolutiontiffJsonContent, highresolutionTiff)
        const jobId1 = res1.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId1, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        await rastResponse()
    })

    it('C60724 Send a fax with valid tsid > Validate success *@smoke, @regression*', async function () {
        metadatavalidtsidJsonContent.job_data.originator.service_key = serviceKey
        metadatavalidtsidJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatavalidtsidJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatavalidtsidJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating tsid    
        expect(response.body.metadata.job_data.originator.tsid, "Response metadata tsid does not contain respective data")
        expect(response.status, "Response body does not contain respective status code data")
            .to.equal(STATUS_CODE)
    })

    it('C60728 Send a fax with invalid tsid> Validate error *@regression*', async function () {

        metadatainvalidtsidJsonContent.job_data.originator.service_key = serviceKey
        metadatainvalidtsidJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatainvalidtsidJsonContent.job_data.fax_recipient.name = NAMER
        await metadata1(metadatainvalidtsidJsonContent, validPdf)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating tsid    
        expect(response.response.status, "Response body does not contain respective status code data")
            .to.equal(400)
    })

    it('C60726 Send a fax with valid Caller ID > Validate success *@smoke, @regression', async function () {
        metadatavalidcalleridJsonContent.job_data.originator.service_key = serviceKey
        metadatavalidcalleridJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatavalidcalleridJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatavalidcalleridJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 600000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating caller_id    
        expect(response.body.metadata.job_data.originator.caller_id, "Response metadata caller_id does not contain respective data")
        expect(response.status, "Response body does not contain respective status code data")
            .to.equal(STATUS_CODE)
    })

    it('C60729 Send a fax with invalid Caller ID > Validate Error *@regression*', async function () {
        metadatainvalidcalleridJsonContent.job_data.originator.service_key = serviceKey
        metadatainvalidcalleridJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatainvalidcalleridJsonContent.job_data.fax_recipient.name = NAMER
        await metadata1(metadatainvalidcalleridJsonContent, validPdf)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating caller_id    
        expect(response.response.status, "Response body does not contain respective status code data")
            .to.equal(400)
    })

    // 30 MB file not to test
    it('C54583 Validate 30 MB Max. file sizes > getting some error *@regression* ', async function () {
        metadatathirtymbJsonContent.job_data.originator.service_key = serviceKey
        metadatathirtymbJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatathirtymbJsonContent.job_data.fax_recipient.name = NAMER
        const { body: { job_id: jobId } } = await metadata(metadatathirtymbJsonContent, thirtyMBPDF)
        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)
        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;
        // Validating send_router    
        expect(response.body.metadata.disposition.fax_summary.status, "Response metadata fax_summary.status does not contain respective data")
            .to.be.oneOf([ERROR_STATUS, ERROR_STATUS_ONE])
    })

    it('C60711 POST workflow > Validate Error message when passing invalid workflow_name *@regression* ', async function () {
        metadatainvalidworkflownamesonContent.job_data.originator.service_key = serviceKey
        metadatainvalidworkflownamesonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatainvalidworkflownamesonContent.job_data.fax_recipient.name = NAMER
        await metadata1(metadatainvalidworkflownamesonContent, validPdf)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating caller_id    
        expect(response.response.status, "Response body does not contain respective status code data")
            .to.equal(404)
    })

    it('C58915 Validate Error message when passing invalid repository_id *@regression*', async function () {
        metadatabadrepositoryJsonContent.job_data.originator.service_key = serviceKey
        metadatabadrepositoryJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatabadrepositoryJsonContent.job_data.fax_recipient.name = NAMER
        await metadata1(metadatabadrepositoryJsonContent, validPdf)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        expect(response.status, "Response body does not contain respective status code data")
            .to.equal(200)
    })

    it('C59273, C59359, C54587 Send a fax to unsupported file > Validate Rast-router error successfully *@smoke, @regression*', async function () {
        metadataunsupprotedJsonContent.job_data.originator.service_key = serviceKey
        metadataunsupprotedJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadataunsupprotedJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadataunsupprotedJsonContent, unsupportedFILE)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating send_router    
        expect(response.body.metadata.disposition.fax_summary.status, "Response metadata fax_summary.status does not contain respective data")
            .to.be.oneOf([ERROR_STATUS, ERROR_STATUS_ONE])
    })

    it('C58905 IRIS API Send fax > Retry scheme ( retry count) *@regression*', async function () {
        metadataretryJsonContent.job_data.originator.service_key = serviceKey
        metadataretryJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadataretryJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadataretryJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating retry_policy    
        expect(response.body.metadata.job_data.retry_policy.interval_sec, "Response metadata retry_policy does not contain respective data")
            .to.equal(RETRY_POLICY)
        expect(response.body.metadata.job_data.retry_policy.max_retry, "Response metadata max_retry does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_TOTAL)
        expect(response.body.metadata.job_data.retry_policy.max_retry_connect, "Response metadata max_retry_connect does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_CONNECT)
        expect(response.body.metadata.job_data.retry_policy.max_retry_noconnect, "Response metadata max_retry_noconnect does not contain respective data")
            .to.equal(MAX_RETRYCOUNT_NOCONNECT)
        expect(response.body.metadata.job_data.retry_policy.retry_page_policy, "Response metadata retry_page_policy does not contain respective data")
            .to.equal(RETRY_PAGE_POLICY)
    })

    it('C54582 Send a fax > Set Destination with Multiple DID > Validate Fax is sent successfully for all the DID *@smoke, @regression* ', async function () {
        metadatamultididJsonContent[0].job_data.originator.service_key = serviceKey
        metadatamultididJsonContent[0].job_data.fax_recipient.fax_number = faxNumber
        metadatamultididJsonContent[0].job_data.fax_recipient.name = NAMER
        const res = await metadata2(metadatamultididJsonContent, validPdf)
        const jobId = res.body.job_ids[0]

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating rast response    
        await rastResponse()

        metadatamultididnewJsonContent[0].job_data.originator.service_key = serviceKey
        metadatamultididnewJsonContent[0].job_data.fax_recipient.fax_number = faxNumber
        const res1 = await metadata2(metadatamultididnewJsonContent, validPdf)
        const jobId1 = res1.body.job_ids[0]

        response = await waitForJobCompletion(getJobInfodata, jobId1, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating rast response    
        await rastResponse()
    })

    it('C54582 Send a fax > Set Destination with Multiple DID > Validate Fax is sent successfully for all the DID *@prod*', async function () {
        metadatac54582JsonContent[0].job_data.originator.tsid = TSID
        metadatac54582JsonContent[0].job_data.originator.service_key = serviceKey
        metadatac54582JsonContent[0].job_data.fax_recipient.fax_number = faxNumber
        metadatac54582JsonContent[0].job_data.fax_recipient.name = NAMER
        const res = await metadata2(metadatac54582JsonContent, validPdf)
        const jobId = res.body.job_ids[0]

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating rast response    
        await rastResponse()

        metadatamultididnewJsonContent[0].job_data.originator.service_key = serviceKey
        metadatamultididnewJsonContent[0].job_data.fax_recipient.fax_number = faxNumber
        const res1 = await metadata2(metadatamultididnewJsonContent, validPdf)
        const jobId1 = res1.body.job_ids[0]

        response = await waitForJobCompletion(getJobInfodata, jobId1, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating rast response    
        await rastResponse()
    })

    it('C63097 Send a fax via IRIS > VA Required Logging Capabilities *@smoke, @regression*', async function () {
        metadatatransactionidJsonContent.job_data.originator.service_key = serviceKey
        metadatatransactionidJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatatransactionidJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatatransactionidJsonContent, validPdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating transaction_id    
        expect(response.body.metadata.job_data.transaction_id, "Response metadata transaction_id does not contain respective data")
            .to.equal(TRANSACTION_ID)
    })

    it('C46119 Send Fax > Default CSID > Validate successfully result into usage reports *@smoke, @regression* ', async function () {
        metadatadefaultcsidJsonContent.job_data.originator.service_key = serviceKey
        metadatadefaultcsidJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatadefaultcsidJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatadefaultcsidJsonContent, onePagePdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating send_router 
        // Validating acs_data
        if (faxNumber === FAX) {
            expect(response.body.metadata.disposition.fax_summary.csid, "Response metadata csid does not contain respective data")
                .to.equal(CSID)
        }
        else {
            expect(response.body.metadata.disposition.fax_summary.csid, "Response metadata csid does not contain respective data")
                .to.equal(CSID)
        }

    })

    it('C52555 Send a fax > Inactive Service Key Outbound *@regression*', async function () {
        metadatacustomcsidJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatacustomcsidJsonContent, onePagePdf)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        // Validating send_router 
        // Validating acs_data
        expect(response.body.metadata.job_data.csid, "Response metadata csid does not contain respective data")
            .to.equal(metadatacustomcsidJsonContent.job_data.csid)
        expect(response.body.metadata.job_data.fax_recipient.fax_number, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(metadatacustomcsidJsonContent.job_data.fax_recipient.fax_number);
        expect(response.body.metadata.job_data.repository_id, "Response metadata  repository_id does not contain respective data")
            .to.equal(metadatacustomcsidJsonContent.job_data.repository_id);
        expect(response.body.metadata.job_id, "Response metadata job_id does not contain respective data")
            .to.equal(jobId);
    })

    it('C69060 Validate .vsd/.vsdx File Format *@regression*', async function () {
        // metadatadocJsonContent.job_data.originator.service_key = serviceKey
        // metadatadocJsonContent.job_data.fax_recipient.fax_number = faxNumber
        metadatavsdJsonContent.job_data.fax_recipient.name = NAMER
        const res = await metadata(metadatavsdJsonContent, vsdFile)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;


    })

    it('C86074: Send a fax without attachment > IRIS-API > Validate Success *@regression* ', async function () {
        metadataSendFaxNoAttachment.job_data.fax_recipient.name = NAMER
        metadataSendFaxNoAttachment.job_data.originator.service_key = serviceKey


        const res = await metadataNoFile(metadataSendFaxNoAttachment)
        const jobId = res.body.job_id

        response = await waitForJobCompletion(getJobInfodata, jobId, 400000)

        // Log addition
        addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
        addContext(this, `${endpoint} response time in ms: ${response.time}`);
        this.test.response = response;

        await rastResponse()
        expect(response.body.metadata.job_data.csid, "Response metadata csid does not contain respective data")
            .to.equal(metadataSendFaxNoAttachment.job_data.csid)
        expect(response.body.metadata.job_data.fax_recipient.fax_number, "Response metadata  fax_recipient does not contain respective data")
            .to.equal(metadataSendFaxNoAttachment.job_data.fax_recipient.fax_number);
        expect(response.body.metadata.job_data.repository_id, "Response metadata  repository_id does not contain respective data")
            .to.equal(metadataSendFaxNoAttachment.job_data.repository_id);
        expect(response.body.metadata.job_id, "Response metadata job_id does not contain respective data")
            .to.equal(jobId);
    })
})



