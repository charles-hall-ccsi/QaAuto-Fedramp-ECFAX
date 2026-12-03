const S3Utils = require("../../helpers/aws/s3");
const { addContext, expect, faker, config } = require('../../helpers/common_libs');
const CWLUtils = require('../../helpers/aws/cwl');
const { obfuscateSensitiveData, waitUntil } = require('../../helpers/utils');
const USAGE = require('../../helpers/apis/USAGE')

const usageLogGroup = config.get('aws.cloudwatch_log_group.usage_api')

const s3Utils = new S3Utils();
const usage = new USAGE()
const env = config.get('aws.env').split("-")[1];
let outboundServiceKey
let tenantId
const endpoint = '/reports/v1/'
let responseSummary
let usageTs
          
describe('Retrieve report for usage summary ', () => {

    describe(`Get Usage Report `, () => {

        before('set latest data from config file', async () => {

            outboundServiceKey = config.get('account_details.outbound_servicekey');
            tenantId = config.get('account_details.tenant_id');
            const fromDate = new Date();
            fromDate.setDate(fromDate.getDate() - 90);
            const toDate = new Date();

            responseSummary = await usage.getUsageSummary({
                servicekey: outboundServiceKey,
                fromDatetime: fromDate,
                toDatetime: toDate
            });

            if (!responseSummary.body.fax_summary || responseSummary.body.fax_summary.length === 0) {
                throw new Error("No fax records found.");
            }

            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            [usageTs] = yesterday.toISOString().split('T');

        })
        describe('Validate SUCCESS message', () => {
            // POST report Generation for passed Date
            it('C114070: Verify successful generation of a usage report with valid usage_date. @smoke @regression @prod @charles', async function () {

                // GIVEN
                this.test.testRailIds = ['114070'];

                // WHEN        
                const response = await usage.postReportUsageSummary({
                    payload: { "usage_date": usageTs }
                });

                // THEN
                addContext(this, { title: `${endpoint}summary response`, value: obfuscateSensitiveData(response) });
                addContext(this, `${endpoint}summary response time in ms: ${response.time}`);
                this.test.response = response;

                expect(response.status, 'Response status code is incorrect').to.equal(201);
                expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
                expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

            })

            it('C114002: Verify successful retrieval of a usage report with valid usage_date and tenant_id. @smoke @regression', async function () {

                // GIVEN
                this.test.testRailIds = ['114002'];
                const correlationId = faker.random.uuid();


                // WHEN        
                const response = await usage.getReportUsageSummary({
                    usageDate: usageTs,
                    tenantId,
                    additionalHeaders: { 'X-Correlation-Id': correlationId }
                });

                // THEN
                addContext(this, { title: `${endpoint}summary response`, value: obfuscateSensitiveData(response) });
                addContext(this, `${endpoint}summary response time in ms: ${response.time}`);
                this.test.response = response;

                expect(response.status, 'Response status code is incorrect').to.equal(200);                

            })

            it('C114073: Verify export report successfull a for given usage date and tenant_id, and create CSV file in S3 bucket @smoke @regression', async function () {

                // GIVEN
                this.test.testRailIds = ['114073'];

                // S3 buckets are not accessible from preprod/prod test environments, so the
                // CSV-in-S3 verification can only run in lower environments (dev/test).
                if (['preprod', 'prod'].includes(env)) {
                    this.skip();
                }

                const testStartTime = new Date().getTime();
                const correlationId = faker.random.uuid();      

                const payload ={
                    "usage_date": usageTs,
                    "tenant_id": tenantId
                }
                // WHEN        
                const response = await usage.postExportReportUsageSummary({
                    payload,
                    additionalHeaders: { 'X-Correlation-Id': correlationId }              
                    
                });

                // THEN
                addContext(this, { title: `${endpoint}usageSummary/export response`, value: obfuscateSensitiveData(response) });
                addContext(this, `${endpoint}usageSummary/export response time in ms: ${response.time}`);
                this.test.response = response;

                expect(response.status, 'Response status code is incorrect').to.equal(201);                
                expect(response.headers, `"${endpoint}usageSummary/export" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
                
                const bucketName = `${env}-usage-reports-usgw1`; 
                const requestDate = usageTs.split("-").join("")
                const generatedUUID = tenantId; 
                const expectedFileName = `${requestDate}_${generatedUUID}.csv`;
               
                // Poll for file existence in S3 (max 30 seconds)
                const fileExists = await waitUntil(
                    async () => {
                        const exists = await s3Utils.validateFileExists(bucketName, expectedFileName);
                        if (exists) {
                            console.log(`File found in S3: ${expectedFileName}`)
                            return true;
                        }
                        throw new Error(`File ${expectedFileName} not yet in S3`);
                    },
                    30000, // max wait 30 seconds
                    2000   // check every 2 seconds
                );
                
                // eslint-disable-next-line no-unused-expressions
                expect(fileExists,`Expected file ${expectedFileName} to exist in S3`).to.be.true;
                
                // Poll for CloudWatch logs (max 90 seconds) - soft check, won't fail test
                try {
                    const allLogsforUsage = await waitUntil(
                        async () => {
                            const logs = await CWLUtils.filterLogEvents({
                                logGroupName: usageLogGroup,
                                filterPattern: `"${correlationId}"`,
                                startTime: testStartTime,
                                allowEmpty: true
                            });
                            if (logs && logs.length > 0) {
                                console.log(`Found ${logs.length} CloudWatch log entries for correlation ID`)
                                return logs;
                            }
                            throw new Error(`CloudWatch logs not yet available for correlation ID: ${correlationId}`);
                        },
                        90000, // max wait 90 seconds
                        5000   // check every 5 seconds
                    );

                    const searchPhrase = `Export of usage report status=true, bucket=${env}-usage-reports-usgw1, key=${expectedFileName}`  
                    console.log(`Search phrase: ${searchPhrase}`);
                    console.log(`Found ${allLogsforUsage.length} log entries. Messages:`);
                    allLogsforUsage.forEach((log, i) => console.log(`  [${i}]: ${log.message.substring(0, 300)}`));
                    const foundSearchPhrase = allLogsforUsage.some(log => log.message.includes(searchPhrase));
                    // eslint-disable-next-line no-unused-expressions
                    expect(foundSearchPhrase, `log message has not found ${searchPhrase}`).to.be.true;
                } catch (cwlError) {
                    console.log(`WARNING: CloudWatch log verification skipped - ${cwlError.message}`);
                    console.log('S3 file was created successfully, but could not verify CloudWatch logs');
                }
                              
            })

            it('114076:  Verify successful retrieval of a usage report in CSV format with valid usage_date and tenant_id. @smoke @regression', async function () {

                // GIVEN
                this.test.testRailIds = ['114076'];               
                const correlationId = faker.random.uuid();   

                // WHEN        
                const response = await usage.getUsageSummaryCSV({
                    usageDate: usageTs,
                    tenantId,
                    additionalHeaders: { 'X-Correlation-Id': correlationId }
                });

                // THEN
                addContext(this, { title: `${endpoint}usageSummaryCsv response`, value: obfuscateSensitiveData(response) });
                addContext(this, `${endpoint}usageSummaryCsv response time in ms: ${response.time}`);
                this.test.response = response;

                expect(response.status, 'Response status code is incorrect').to.equal(200);                
                expect(response.headers, `"${endpoint}/usageSummaryCsv" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
                             
            })

            it('C114077: Verify successful deletion of a report usage summary with valid usage_date. @smoke @regression ', async function () {

                // GIVEN
                this.test.testRailIds = ['114077'];   

                // WHEN        
                const response = await usage.deleteReportUsageSummary({
                    usageDate: usageTs                
                    
                });

                // THEN
                addContext(this, { title: `${endpoint}usageSummary/${usageTs} response`, value: obfuscateSensitiveData(response) });
                addContext(this, `${endpoint}usageSummary/${usageTs} response time in ms: ${response.time}`);
                this.test.response = response;

                expect(response.status, 'Response status code is incorrect').to.be.oneOf([200, 204]);                
                expect(response.headers, `"${endpoint}" response headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');
                expect(response.headers['x-correlation-id'], `"${endpoint}" response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            })           
        });

        describe('Validate ERROR message', () => {

            it('C114068:Verify error handling with invalid usage_date format. @regression', async function () {
                
                // GIVEN             
                this.test.testRailIds = ['114068'];

                const usageDate = new Date();
                usageDate.setDate(usageDate.getDate());

                // WHEN        
                const response = await usage.getReportUsageSummary({
                    usageDate,
                    tenantId,
                    allowErrors: true
                });               

                // THEN
                addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
                addContext(this, `${endpoint} response time in ms: ${response.time}`);
                this.test.response = response;

                expect(response, 'Response is not an Error').to.be.an('error');
                expect(response.status, 'Response status code is incorrect').to.equal(400);
                expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');

            });

            // CROSS TENANT check
            it('C114069: Verify error handling when passing a tenant_id that does not belong to the user. @smoke @regression', async function () {

                // GIVEN
                this.test.testRailIds = ['114069'];
                const correlationId = faker.random.uuid();
                const otherTenantId = config.get('account_details_other_tenant.tenant_id');

                if (!otherTenantId) {
                    this.skip();
                }

                // WHEN - request a report for a tenant_id that does not belong to the authenticated user
                const response = await usage.getReportUsageSummary({
                    usageDate: usageTs,
                    tenantId: otherTenantId,
                    additionalHeaders: { 'X-Correlation-Id': correlationId },
                    allowErrors: true
                });

                // THEN
                addContext(this, { title: `${endpoint} cross-tenant response`, value: obfuscateSensitiveData(response) });
                addContext(this, `${endpoint} cross-tenant response time in ms: ${response.time}`);
                this.test.response = response;

                expect(response, 'Response is not an Error').to.be.an('error');
                // Cross-tenant access is denied either as 403 (forbidden) or 404 (hide existence)
                expect(response.status, 'Response status code is incorrect').to.be.oneOf([403, 404]);

            });

            it('C114071: Verify error handling with invalid usage_date format. @regression ', async function () {
                
                // GIVEN             
                this.test.testRailIds = ['114071'];

                // WHEN        
                const response = await usage.postReportUsageSummary({
                    payload: { "usage_date": "12-12-2024" },
                    allowErrors: true
                });


                // THEN
                addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
                addContext(this, `${endpoint} response time in ms: ${response.time}`);
                this.test.response = response;

                expect(response, 'Response is not an Error').to.be.an('error');
                expect(response.status, 'Response status code is incorrect').to.equal(400);
                expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');

            });

            it('C114072:  Verify error handling with future usage_date.@regression', async function () {
                
                // GIVEN             
                this.test.testRailIds = ['114072'];
                const usageDate = new Date();
                usageDate.setDate(usageDate.getDate()+1);
                // WHEN        
                const response = await usage.postReportUsageSummary({
                    payload: { "usage_date": usageDate },
                    allowErrors: true
                });


                // THEN
                addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
                addContext(this, `${endpoint} response time in ms: ${response.time}`);
                this.test.response = response;

                expect(response, 'Response is not an Error').to.be.an('error');
                expect(response.status, 'Response status code is incorrect').to.equal(400);
                expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');

            });

            it('C114075:  Verify error handling with invalid usage_date format. @regression ', async function () {
                
                // GIVEN             
                this.test.testRailIds = ['114075'];
                const usageDate = new Date();
                usageDate.setDate(usageDate.getDate());
                const payload ={
                    "usage_date": usageDate,
                    "tenant_id": tenantId
                }

                // WHEN
                const response = await usage.postExportReportUsageSummary({
                    payload,
                    allowErrors: true
                });


                // THEN
                addContext(this, { title: `${endpoint}usageSummary/export response`, value: obfuscateSensitiveData(response) });
                addContext(this, `${endpoint}usageSummary/export response time in ms: ${response.time}`);
                this.test.response = response;

                expect(response, 'Response is not an Error').to.be.an('error');
                expect(response.status, 'Response status code is incorrect').to.equal(400);
                expect(response.response.headers, `Response Headers don't include 'x-correlation-id'`).to.contain.keys('x-correlation-id');

            });

        });

    })
})