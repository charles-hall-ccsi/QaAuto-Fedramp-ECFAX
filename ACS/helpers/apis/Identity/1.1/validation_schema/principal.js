const userSubjectSchema = require('./userSubject');
const serviceSubjectSchema = require('./serviceSubject');

module.exports = {
  title: 'Principal Schema',
  type: 'object',
  required: [
    'principal_id',
    'status',
    'subject_type',
    'display_name',
    'subject',
    'platform_roles',
    'created_ts',
    'updated_ts'
  ],
  properties: {
    principal_id: { type: 'string', format: 'uuid' },
    tenant: {
      type: 'object',
      required: [
        'tenant_id'
      ],
      properties: {
        tenant_id: { type: 'string', format: 'uuid' },
        name: { type: 'string' }
      }
    },
    status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'CLOSED'] },
    subject_type: { type: 'string', enum: ['USER', 'SERVICE'] },
    display_name: { type: 'string' },
    subject: {
      type: 'object',
      oneOf: [
        userSubjectSchema,
        serviceSubjectSchema
      ]
    },
    platform_roles: {
      type: 'array',
      minLength: 1,
      items: {
        type: 'object',
        required: [
          'role_id',
          'name'
        ],
        properties: {
          role_id: { type: 'string', format: 'uuid' },
          name: { type: 'string' }
        }
      }
    },
    last_jwt_minted_ts: { type: 'string', format: 'date-time' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
