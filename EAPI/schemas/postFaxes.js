module.exports = {
    title: 'POST faxes schema',
    description: 'POST faxes response',
    type: 'array',
    items: {
      type: 'object',
      required: [ 'fax_id', 'job_id', 'service_key' ],
      properties: {
        job_id: { type: 'string', format: 'uuid' },
        fax_id: { type: 'string', format: 'uuid' },
        service_key: { type: 'string' },
        destination_number: { type: 'string' }
      },
      additionalProperties: false
    },
    minItems: 0
};
