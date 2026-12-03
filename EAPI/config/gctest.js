const ssmPath = '/dev/usgw1/qaauto/common/';

module.exports = {
  env: 'test',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,
  ssm_path:{
    account_access_token_ssm_path:`${ssmPath}account_config_api_token`,
    eapi_pk_ssm_path: '/dev/usgw1/qaauto/test-eapi_pk',
  },

  apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.test.ecfax-fedramp.ccs.biz'
    },

    enterprise_api:{
      baseUrl: 'https://api.enterpriseapi.test.ecfax-fedramp.ccs.biz'
    },

    acs_identity:{
      baseUrl: 'https://api.identity.test.ecfax-fedramp.ccs.biz'
    },

    jwt: {
      access_token: process.env.JWT,
      access_token2: process.env.JWT2 || ''
    },

    fstor_api:{
      baseUrl: 'https://api.fstor.test.ecfax-fedramp.ccs.biz',
      access_token: ''
    },

    opensearch_api: {
      baseUrl: 'https://opensearch.infraops.test.ecfax-fedramp.ccs.biz',
      osdVersion: '2.19.0'
    }


  },

  account_details: {
    did: '', // Will be populated from JWT inbound subscription - 	18065474844
    dids: [], // Will be populated from JWT inbound subscription
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' , // what it says in the sub
    tsidnospace: '', // how it shows in the logs
    principal_id: '7201c36b-810c-4558-a54f-0e6959f05b0b', // Will be populated from JWT
    account_id: '' ,
    inbound_subscription_id: '' ,
    outbound_subscription_id: '' ,
    tenant_id: '',
    caller_id: '',
    default_page_size: 100,
    eapi_pk_algorithm: 'RS512',
    eapi_pk_name: 'GCTest-Automation-V1-20260817204712',
    eapi_pk_principal_id: '15d23530-951d-4f9f-8047-7b777460fed2',
    eapi_token_issuer: 'GCTest-Automation-V1',
    eapi_principal_id: '85d9a3f3-f904-4bd7-9ca5-6f6e7701dded',
    eapi_pk: process.env.EAPI_PK || '', // captured from SSM during runtime (see beforeAll in globalHooks.js)
    default_attachment_count_max: 50
  },

  account_details_other_tenant: {
    did: '', // Will be populated from JWT inbound subscription
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' , // what it says in the sub
    tsidnospace: '', // how it shows in the logs
    principal_id : '4d8f90b4-b444-4ff8-9ba5-03de7e3243e7', // Will be populated from JWT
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
    myaccount_token: process.env.EAPI_TOKEN || '', // will be captured during runtime (see beforeAll in globalHooks.js),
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