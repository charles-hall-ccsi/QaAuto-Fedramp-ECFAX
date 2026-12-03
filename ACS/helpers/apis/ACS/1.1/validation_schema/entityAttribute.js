module.exports = {
  title: 'Entity Attribute Schema',
  type: 'object',
  required: ['name', 'type', 'value'],
  properties: {
    attribute_id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    type: {
      type: 'string',
      enum: ['STRING', 'NUMERIC', 'DATETIME', 'BOOLEAN', 'ENUM', 'JSON', 'STRINGLIST'],
    },
    description: { type: 'string' },
    is_mutable: { type: 'boolean' },
    mutable: { type: 'boolean' },
    value_source_level: { type: 'string' },
    value: { type: ['string', 'object', 'array', 'number', 'boolean','null'] },
  },
  additionalProperties: false,
};
