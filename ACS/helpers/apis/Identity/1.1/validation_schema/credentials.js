module.exports = {
  title: 'Credentials Schema',
  type: 'object',
  required: [
    'credential_id',
    'principal_id',
    'expiration_ts',   
    'created_ts',
    'updated_ts'
  ],
  properties: {
    credential_id: { type: 'string', format: 'uuid' },    
    principal_id: { type: 'string', format: 'uuid' },   
    expiration_ts: { type: 'string' },   
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
