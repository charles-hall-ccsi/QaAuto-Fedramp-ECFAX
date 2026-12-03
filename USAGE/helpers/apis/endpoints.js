module.exports = {
    usage: {
        health: '/status/health',
        info: '/status/info',
        usagesummary:'/usage/summary',
        usageusageId: '/usage/{usage_id}',
        usagemessagId: '/usage/message_id/{message_id}',
        usageId_attemptlogs: '/usage/{usage_id}/attempt_logs',
        usagereport: '/reports/v1/usageSummary',
        usagesummary_csv: '/reports/v1/usageSummaryCsv',        
        usagereport_export: '/reports/v1/usageSummary/export',
        deleltereport: '/reports/v1/usageSummary/{usageDateValue}',
        reports: '/reports',
        reportsV2: '/reports/v2/usage',
        reportsV2ById: '/reports/v2/usage/{report_id}',
        exports: '/exports',
        exportsById: '/exports/{usageId}',
        exportsResubmit: '/exports/{usageId}/resubmit',
        exportsBulkResubmit: '/exports/resubmit'
    },    
    iris: {
        token: '/tokens',
        sendfaxes: '/faxes',
        job: '/jobs/{job_id}',
        jobs: '/jobs'
    },
    eapi: {
        sendfaxes: '/faxes',
        notifications : '/notify/notifications',
        receivedfaxes: '/faxes/received'
    },    
    acs: {
        sendreceivenotificationconfigsByAccountId: '/accounts/{accountId}/sendreceivenotificationconfigs',
        userservicesByInboundSk: '/userservices?service_key={inbound_sk}',
        usersByUserId: '/users/{user_id}',
        inboundprefs: '/inboundprefs/{inbound_sk}',
        susbscriptiongenericattributes: '/subscriptions/{subscription_id}/attributes',
        principalAttributes: '/principals/{principal_id}/attributes',
        tokens: '/services/mint_user_token',
        subscriptions: '/subscriptions/'
    }
}