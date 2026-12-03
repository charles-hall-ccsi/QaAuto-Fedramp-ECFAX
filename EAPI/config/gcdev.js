const ssmPath = '/dev/usgw1/qaauto/common/';

module.exports = {
  env: 'dev',
  GET_FROM_ENV: process.env.GET_FROM_ENV || false,
  ssm_path:{
    account_access_token_ssm_path:`${ssmPath}account_config_api_token`,
    eapi_pk_ssm_path: `${ssmPath}eapi_pk`,
  },

  apis:{
    acs_api:{
      baseUrl: 'https://api.account-config.dev.ecfax-fedramp.ccs.biz'
    },

    enterprise_api:{
      baseUrl: 'https://api.enterpriseapi.dev.ecfax-fedramp.ccs.biz'
    },

    acs_identity:{
      baseUrl: 'https://api.identity.dev.ecfax-fedramp.ccs.biz'
    },

    jwt: {
      access_token: process.env.JWT,
      access_token2: process.env.JWT2 || ''
    },

    fstor_api:{
      baseUrl: 'https://api.fstor.dev.ecfax-fedramp.ccs.biz',
      access_token: ''
    },

    opensearch_api: {
      baseUrl: 'https://vpc-opensearch-infraops-dev-vlzmpllwyrwvueshvf2evfxtj4.us-gov-west-1.es.amazonaws.com',
      osdVersion: '3.3.0'
    }


  },

  account_details: {
    did: '' || '14159073098', // QAAUTOMATION+13
    dids: '' || ['14159073098','14159073038'], // for multi destination tests
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' , // what it says in the sub
    tsidnospace: '', // how it shows in the logs
    principal_id: '' || 'b02deedf-dff9-42b4-aae9-bdfd1379df4f', // QAAUTOMATION+13
    account_id: '' ,
    inbound_subscription_id: '' ,
    outbound_subscription_id: '' ,
    tenant_id: '',
    caller_id: '',
    default_page_size: 100,
    default_attachment_count_max: 50,
    eapi_pk_algorithm: 'RS512',
    eapi_pk_name: 'Conductor-Dev-V1-20260203',
    eapi_pk_principal_id: '304e3f6b-620e-4798-97a3-6cca58c0a8b7',
    eapi_token_issuer: 'Conductor-Dev-V1',
    eapi_principal_id: '85d9a3f3-f904-4bd7-9ca5-6f6e7701dded',
    eapi_pk: process.env.EAPI_PK || '', // will be captured from SSM during runtime (see beforeAll in globalHooks.js)
  },

  account_details_other_tenant: {
    did: '' || '',
    outbound_servicekey: '' ,
    inbound_servicekey: '' ,
    csid: '' ,
    tsid: '' , // what it says in the sub
    tsidnospace: '', // how it shows in the logs
    principal_id : '' || 'abbe2955-90da-4028-8850-4521d0d4912c' ,  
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