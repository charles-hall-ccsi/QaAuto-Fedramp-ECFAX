module.exports = {
  title: 'Status Health Object Schema',
  type: 'object',
  required: ['status', 'components'],
  properties: {
    status: { type: 'string', const: 'UP' },
    components: {
      type: 'object',
      required: ['accountConfigHealthCheck', 'fstorHealthCheck', 'identityHealthCheck', 'irisHealthCheck', 'internalAPI'],
      properties: {
        accountConfigHealthCheck: {
          type: 'object',
          required: ['status'],
          properties: {
            status: { type: 'string', const: 'UP' }
          }
        },
        fstorHealthCheck: {
          type: 'object',
          required: ['status'],
          properties: {
            status: { type: 'string', const: 'UP' }
          }
        },
        identityHealthCheck: {
          type: 'object',
          required: ['status'],
          properties: {
            status: { type: 'string', const: 'UP' }
          }
        },
        internalAPI: {
          type: 'object',
          required: ['status', 'details'],
          properties: {
            status: { type: 'string', const: 'UP' },
            details: {
              type: 'object',
              required: ['endpoints'],
              properties: {
                endpoints: { type: 'object' }
              }
            }
          }
        },
        irisHealthCheck: {
          type: 'object',
          required: ['status'],
          properties: {
            status: { type: 'string', const: 'UP' }
          }
        }
      }
    }
  }
};
