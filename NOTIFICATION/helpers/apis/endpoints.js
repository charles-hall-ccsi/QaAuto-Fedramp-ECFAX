module.exports = {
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
    fstor: {
        receivedfaxes:  '/receivedfaxes',
        sentfaxes : '/sentfaxes'
    },
    notify: {
        statusinfo : 'status/info',
        statushealth : 'status/health'
    },
    acs: {
        sendreceivenotificationconfigsByAccountId: '/accounts/{accountId}/sendreceivenotificationconfigs',
        userservicesByInboundSk: '/userservices?service_key={inbound_sk}',
        usersByUserId: '/users/{user_id}',
        inboundprefs: '/inboundprefs/{inbound_sk}',
        susbscriptiongenericattributes: '/subscriptions/{subscription_id}/attributes',
        principalAttributes: '/principals/{principal_id}/attributes',
        tokens: '/services/mint_user_token',
        subscriptions: '/subscriptions/',
        crudSubscription: '/api/crud/db_subscriptions/{subscription_id}',
        crudPrincipalSubscription: '/api/crud/db_principal_subscriptions/{row_id}',
        crudFindPrincipalSubscriptionsBySub: '/api/crud/db_principal_subscriptions/search/findAllBySubscriptionId?subscription_id={subscription_id}'
    },
    openSearch: {
        search: '/_search',
        dashboardSearch: '/_dashboards/internal/search/opensearch'
    }
}