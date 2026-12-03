module.exports = {
  env: 'gcpreprod',
  GET_FROM_ENV: true,
    apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.preprod.ecfax-fedramp.ccs.biz'
    },

    enterprise_api:{
      baseUrl: 'https://api.enterpriseapi.preprod.ecfax-fedramp.ccs.biz'
    },

    acs_identity:{
      baseUrl: 'https://api.identity.preprod.ecfax-fedramp.ccs.biz'
    },

    jwt: {
      access_token: process.env.JWT,
      access_token2: ''
    },

    fstor_api:{
      baseUrl: 'https://api.fstor.preprod.ecfax-fedramp.ccs.biz',
      access_token: ''
    },

    opensearch_api: {
      baseUrl: 'https://opensearch.infraops.preprod.ecfax-fedramp.ccs.biz',
      osdVersion: '2.19.0'
    }


  },

  account_details: {
    did: '',
    dids: '' || ['12066470166','12066470119'], // for multi destination tests
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' , // what it says in the sub
    tsidnospace: '', // how it shows in the logs
    principal_id: '',
    account_id: '' ,
    inbound_subscription_id: '' ,
    outbound_subscription_id: '' ,
    tenant_id: '',
    caller_id: '',
    default_page_size: 100,
    default_attachment_count_max: 50
  },

  account_details_other_tenant: {
    did: '' || '',
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' , // what it says in the sub
    tsidnospace: '', // how it shows in the logs
    principal_id_other_tenant : '' ,  
    account_id: '' ,
    inbound_subscription_id: '' ,
    outbound_subscription_id: '' ,
    tenant_id: '',
    caller_id: ''
  },

  coverpage:{
    tenent_template_owner_id:'',
    account_template_owner_id :'',
    principle_template_owner_id: '',
    myaccount_token: '',
    account_admin_1_principal_id : '',
    account_admin_1_account_id: '',
    account_admin_2_principal_id: '',
    account_admin_2_account_id:'',
    principal_1_principal_id: '',
    principal_1_account_id:'',
    principal_2_principal_id:'',
    principal_2_account_id:''
  }
};