module.exports = {
  title: 'Controlpoint Schema',
  type: 'object',
  required: [
    'controlpoint_id',
    'platform',
    'system',
    'operation'
  ],
  properties: {
    controlpoint_id: { type: 'string', format: 'uuid' },
    platform: { type: 'string' },
    system: { type: 'string' },
    operation: { type: 'string' }
  },
  additionalProperties: false
};
