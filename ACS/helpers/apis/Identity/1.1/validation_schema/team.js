module.exports = {
  title: 'Team Schema',
  type: 'object',
  required: [
    'principal_id',
    'team_name',
    'created_ts',
    'updated_ts'
  ],
  properties: {
    principal_id: { type: 'string', format: 'uuid' },
    team_name: { type: 'string' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
