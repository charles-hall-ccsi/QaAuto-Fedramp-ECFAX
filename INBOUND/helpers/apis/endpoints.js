module.exports = {
    iris: {
        token: '/tokens',
        sendfaxes: '/faxes',
        job: '/jobs/{job_id}',
        jobs: '/jobs'
    },
    irissendapi: {
        jobs: '/jobs',
        batch: '/jobs/batch'
    },
    eapi: {
        sendfaxes: '/faxes',
        tokens : '/tokens?',
        notifications : '/notify/notifications'
    },
    fstor: {
        faxes: '/faxes',
        receivedfaxes:  '/receivedfaxes',
        sentfaxes : '/sentfaxes',
        fmr:{
            receivedfaxes:  '/fmr/receivedfaxes'
        }
    },
    notify: {
        statusinfo : 'status/info',
        statushealth : 'status/health'
    },
    usage: {
        summary : '/usage/summary',
        attemptlogs: '/usage/{usage_id}/attempt_logs',
        reports : '/reports',
    },
    psrv:{
        insubscription: '/subscriptions/fax_inbound/{did}',
        inboundsubscriptionbyfaxnumber: '/subscriptions/fax_inbound/{fax_number}',
        outsubscription: '/subscriptions/{sub}',
        principal: '/subscriptions/{inbound_subscription}/principals',
        recipient: '/principals/byid/{principal_id}',
        subscriptionGenerciAttributes: '/subscriptions/{sub}/attributes',
        subcriptionCoreAttributesEndpoint: '/subscriptions/{sub}/principals',
        PatchSubscription: '/api/crud/db_subscriptions/{sub}',
        getPrincipalSubscription: '/api/crud/db_principal_subscriptions/search/findAllBySubscriptionId?subscription_id={sub}',
        subscriptions_subscriptionId: '/subscriptions/{subscription_id}'   
    },
    identity:{
        services_mintUserToken: '/services/mint_user_token'
    },
    openSearch: {
        search: '/_search',
        dashboardSearch: '/_dashboards/internal/search/opensearch'
    }
}