module.exports = {
    iris: {
        token: '/tokens',
        sendfaxes: '/faxes',
        jobs: '/jobs/{job_id}',
        status: '/status',
        validation: '/status/validation',
        health: '/status/health',
        info: '/status/info',
        activity: '/report/activities',
        activities: '/report/activities/workflow/ecfax-send'
    },
    fstor: {

    },
    acs:{
        insubscription: '/subscriptions/fax_inbound/{did}',
        outsubscription: '/subscriptions/{sub}',
        principal: '/subscriptions/{inbound_subscription}/principals',
        recipient: '/principals/byid/{principal_id}',
        subscriptions_subscriptionId: '/subscriptions/{subscription_id}'         
    },
    identity:{
        services_mintUserToken: '/services/mint_user_token',
    },
    irissendapi: {
        jobs: '/jobs',
        batch: '/jobs/batch'
    },
    irisusage: {
        status: '/status',
        validation: '/status/validation',
        health: '/status/health',
        info: '/status/info',
        data:'/usage/summary?servicekey={service_key}',
        data1:'/usage/summary?servicekey={service_key}'
    },
    irisusage_prod: {
        status: '/sentfaxes?fax_system={EFAX}&element_name={servicekey}&element_value={job_id}'
    }
}