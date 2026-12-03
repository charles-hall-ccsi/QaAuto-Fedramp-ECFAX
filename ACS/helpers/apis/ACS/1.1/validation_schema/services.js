module.exports = {
  title: 'Service Schema',
  type: 'object',
  properties: {
    service_id: { type: 'string' },
    service_type_id: { type: 'string' },
    service_name: { type: 'string' },
    description: { type: 'string' },
    product_sku: { type: 'string' },
    brand_code: {
      type: 'string',
    },
    attribute_bundles: { type: 'array' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' },
  },
  required: [
    'service_id',
    'service_type_id',
    'service_name',
    'brand_code',
    'attribute_bundles',
    'created_ts',
    'updated_ts',
  ],
};
