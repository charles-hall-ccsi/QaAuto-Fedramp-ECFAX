module.exports = {
  title: 'Audit Log Schema',
  type: 'object',
  required: [
    'correlation_id',
    'client_ip',
    'program',
    'entities'
  ],
  properties: {
    correlation_id: { type: 'string', format: 'uuid' },
    timestamp: { type: 'string', format: 'date-time' },
    '@timestamp': { type: 'string', format: 'date-time' },
    principal_id: { type: 'string' },
    client_ip: { type: 'string' },
    program: { type: 'string' },
    // `entities` may arrive as a parsed array of entity objects OR as a serialized string,
    // depending on the service/log path. Both encodings are accepted here; the `items`
    // sub-schema only constrains the array form. `minItems`/`minLength` guard against empty
    // arrays and empty strings respectively.
    // TODO (ACS-BUG-AUDIT-ENTITIES): once the producer consistently emits a JSON array,
    // restrict `type` to 'array' and drop the string branch.
    entities: {
      type: ['array', 'string'],
      minLength: 1,
      minItems: 1,
      items: {
        type: 'object',
        required: [
          'entityType',
          'entityId',
          'entityName',
          'modifiedFields',
          'attributes',
          'operation',
          'result'
        ],
        properties: {
          entityType: { type: 'string' },
          entityId: { type: 'string' },
          entityName: { type: 'string' },
          modifiedFields: { type: ['array', 'null'] },
          attributes: { type: 'object' },
          operation: { type: 'string', enum: ['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'EMAIL_SENT'] },
          result: { type: 'string', enum: ['SUCCESS', 'FAILURE'] },
          note: { type: ['string', 'null'] },
        }
      }
    }
  },
  anyOf: [
    { required: ['timestamp'] },
    { required: ['@timestamp'] }
  ],
  additionalProperties: true
};
