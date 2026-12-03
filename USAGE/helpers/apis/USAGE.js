const { config, format } = require('../common_libs');
const { request } = require('../http');
const endpoints = require('./endpoints').usage;

const URL = config.get('apis.usage_api.baseUrl')
const sentFaxesEndpoint = endpoints.sendfaxes
const statusInfoEndpoint = endpoints.info
const statusHealthEndpoint = endpoints.health

class USAGE {
    constructor () {    
      this.url = URL;
      this.authorizationHeader = {};
    } 

    static authHeader () {
      const token = config.get('apis.jwt.access_token');
      return { authorization: `Bearer ${token}` };
    }

    async postReportUsageSummary ({ payload, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'POST',
        url: format(this.url + endpoints.usagereport),
        payload,
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }

    async postExportReportUsageSummary ({ payload, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'POST',
        url: format(this.url + endpoints.usagereport_export),
        payload,
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }

    async getUsageSummaryCSV ({ usageDate, tenantId, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'GET',
        url: format(this.url + endpoints.usagesummary_csv),
        parameters: {        
          ...(usageDate !== undefined ? { usage_date : usageDate } : {}),
          ...(tenantId !== undefined ? { tenant_id: tenantId } : {}),          
        },
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }

    async getReportUsageSummary ({ usageDate, tenantId, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'GET',
        url: format(this.url + endpoints.usagereport),
        parameters: {        
          ...(usageDate !== undefined ? { usage_date : usageDate } : {}),
          ...(tenantId !== undefined ? { tenant_id: tenantId } : {}),          
        },
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    } 
    
    async deleteReportUsageSummary ({ usageDate, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'DELETE',
        url: format(this.url + endpoints.deleltereport,{usageDateValue: usageDate}),       
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    } 
    
    async getUsageSummary ({ page, size,field, order, servicekey, fromDatetime, toDatetime, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'GET',
        url: format(this.url + endpoints.usagesummary),
        parameters: {
          ...(servicekey ? {servicekey} : {}),         
          ...(fromDatetime !== undefined ? { from_date: fromDatetime } : {}),
          ...(toDatetime !== undefined ? { to_date: toDatetime } : {}),
          ...(page ? { page } : {}),
          ...(size ? { size } : {}),
          ...(field ? { field } : {}),
          ...(order ? { order } : {})
        },
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }    

    async getUsageSummaryByUsageId ({ usageId, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'GET',
        url: format(this.url + endpoints.usageusageId, { usage_id: usageId }),
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    } 

    async getUsageSummaryByMessageId ({ messageId, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'GET',
        url: format(this.url + endpoints.usagemessagId, { message_id: messageId }),
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }

    async getUsageAttemptsLogs ({ usageId, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'GET',
        url: format(this.url + endpoints.usageId_attemptlogs, { usage_id: usageId }),
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    } 

    async postFax ({additionalHeaders, reqPayload, authorized = true}) {
      return request({
        method: 'POST',
        url: URL + sentFaxesEndpoint,
        headers: authorized ? { ...(await this.authHeader()), ...additionalHeaders } : additionalHeaders,
        payload: reqPayload,
        allowErrors: false
      });
    }

    async getUsageInfo ({statusEndpoint, authorized = true}) {
          let usageStatusEndpoint
    
          switch (statusEndpoint) {
            case "STATUS_INFO":
              usageStatusEndpoint = statusInfoEndpoint
                break
            case "STATUS_HEALTH":
              usageStatusEndpoint = statusHealthEndpoint
                break
            default: 
                break
          }
    
          return request({
            method: 'GET',
            url: this.url + usageStatusEndpoint,
            headers:  authorized ? { ...(USAGE.authHeader()) }: {},
            allowErrors: false
          });
        }

    // Reports V2 endpoints

    async listReportsV2 ({ page, size, sort, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'GET',
        url: format(this.url + endpoints.reportsV2),
        parameters: {
          ...(page !== undefined ? { page } : {}),
          ...(size !== undefined ? { size } : {}),
          ...(sort ? { sort } : {})
        },
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }

    async createReportV2 ({ payload, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'POST',
        url: format(this.url + endpoints.reportsV2),
        payload,
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }

    async getReportV2ById ({ reportId, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'GET',
        url: format(this.url + endpoints.reportsV2ById, { report_id: reportId }),
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }

    async deleteReportV2 ({ reportId, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'DELETE',
        url: format(this.url + endpoints.reportsV2ById, { report_id: reportId }),
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }

    // Reports (legacy) endpoint

    async postReports ({ payload, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'POST',
        url: format(this.url + endpoints.reports),
        payload,
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }

    // Exports endpoints

    async getExports ({ tenantId, status, startDate, endDate, page = 0, size = 10, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'GET',
        url: format(this.url + endpoints.exports),
        parameters: {
          tenantId,
          page,
          size,
          ...(status ? { status } : {}),
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {})
        },
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }

    async getExportById ({ usageId, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'GET',
        url: format(this.url + endpoints.exportsById, { usageId }),
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }

    async resubmitExport ({ usageId, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'POST',
        url: format(this.url + endpoints.exportsResubmit, { usageId }),
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }

    async resubmitExportsBulk ({ tenantId, startDate, endDate, additionalHeaders, authorized = true, allowErrors = false }) {
      return request({
        method: 'POST',
        url: format(this.url + endpoints.exportsBulkResubmit),
        parameters: {
          tenantId,
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {})
        },
        headers: authorized ? { ...USAGE.authHeader(), ...additionalHeaders } : additionalHeaders,
        allowErrors
      });
    }
  
}

module.exports = USAGE;