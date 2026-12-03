module.exports = {
  title: 'Authentication State Schema',
  type: 'object',
  required: [
    'authn_attempts',
    'locked_until_ts',
    'last_attempt_ts',
    'created_ts',
    'updated_ts',
    'principal_id'
  ],
  properties: {
    authn_attempts: { type: 'number' },
    locked_until_ts: { type: ['string', 'null'] },
    last_attempt_ts: { type: 'string', format: 'date-time' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' },
    principal_id: { type: 'string', format: 'uuid' },
  },
  additionalProperties: false
};
