module.exports = {
  title: 'Status Info Object Schema',
  type: 'object',
  required: ['build'],
  properties: {
    build: {
      type: 'object',
      required: ['artifact', 'name', 'time', 'version', 'group'],
      properties: {
        artifact: { type: 'string', minLength: 1 },
        name: { type: 'string', minLength: 1 },
        time: { type: 'string', format: 'date-time' },
        version: { type: 'string', minLength: 1 },
        group: { type: 'string', minLength: 1 }
      }
    },
    additionalProperties: false
  }
};
