module.exports = {
  title: 'Audit Log Schema',
  type: 'array',
  minItems: 1,
  items: {
    type: 'object',
    // Older builds (v4.1.1) emit '@timestamp' and a serialized string 'entities';
    // newer builds emit 'timestamp' and 'entities' as an array of objects.
    required: [
      'entities',
      'tenant_id'
    ],
    anyOf: [
      { required: ['timestamp'] },
      { required: ['@timestamp'] }
    ],
    properties: {
      correlationId: { type: 'string', format: 'uuid' },
      correlation_id: { type: 'string', format: 'uuid' },
      // Support both legacy 'timestamp' and current '@timestamp'
      timestamp: { type: 'string', format: 'date-time' },
      '@timestamp': { type: 'string', format: 'date-time' },
      tenant_id: { type: 'string', format: 'uuid' },
      userId: { type: 'string' },
      ipAddress: { type: 'string' },
      serviceName: { type: 'string' },
      operation: { type: 'string' },
      result: { type: 'string' },
      // Array of objects (current) or a serialized Java toString() string (v4.1.1), e.g.
      // "[AuditLog(entityType=FAX, entityId=, ..., operation=FAX_SENT, result=SUCCESS, note=null)]"
      entities: {
        anyOf: [
          { type: 'array', items: { type: 'object' } },
          { type: 'string' }
        ]
      }
    },
    additionalProperties: true
  }
};
