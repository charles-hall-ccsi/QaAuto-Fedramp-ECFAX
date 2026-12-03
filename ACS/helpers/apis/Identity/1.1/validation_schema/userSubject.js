// const format = require("string-template");

module.exports = {
  title: 'User Subject Schema',
  type: 'object',
  required: [
    'email',
    'first_name',
    'last_name'
  ],
  properties: {

    email: { type: 'string', format: 'email' },
    first_name: { type: 'string' },
    last_name: { type: 'string' },
    job_title: { type: 'string' },
    federation: {
      type: 'object',      
      properties: {
        external_system: { type: 'string' },
        external_id: { type: 'string' },
        registration_id: {type: 'string'}
      },
      additionalProperties: false
    },
  },
  additionalProperties: false
};
