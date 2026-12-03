module.exports = {
  title: 'Service Catalog Schema',
  type: 'object',
  required: [
    'servicecatalog_id',
    'start_date',
    'services',
    'created_ts',
    'updated_ts'
  ],
  properties: {
    servicecatalog_id: { type: 'string', format: 'uuid' },
    start_date: { type: 'string', format: 'date-time' },
    end_date: { type: 'string', format: 'date-time' },
    services: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'service_id',
          'name',
          'type',
          'SKU'
        ],
        properties: {
          service_id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          type: { type: 'string' },
          brand: { type: 'string' },
          SKU: { type: 'string' }
        }
      }
    },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
