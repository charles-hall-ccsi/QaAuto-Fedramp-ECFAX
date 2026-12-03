module.exports = {
  title: 'Sent faxes schema',
  description: 'Sent faxes response',
  type: 'array',
  items: {
    type: 'object',
    required: [
      'fax_id', 'size', 'duration', 'destination_fax_number', 'originating_fax_number'
    ],
    properties: {
      fax_id: { type: 'string', format: 'uuid' },
      size: { type: 'integer' },
      duration: { type: 'integer' },
      pages: { type: 'integer' },
      image_downloaded: { type: 'boolean' },
      fax_status: { type: 'string' },
      completed_timestamp: { type: 'string' },
      originating_fax_number: { type: 'string' },
      destination_fax_number: { type: 'string' },
      originating_fax_tsid: { type: 'string' },
      destination_fax_csid: { type: 'string' },
      routing_data: {
        type: 'object',
        properties: {
          to_name: { type: 'string' },
          to_company: { type: 'string' },
          subject: { type: 'string' }
        }
      },
      transmission_data: {
        type: 'object',
        required: ['transmission_status'],
        properties: {
          transmission_status: { type: 'string' },
          error_code: { type: 'string' },
          error_message: { type: 'string' }
        }
      }
    },
    additionalProperties: false
  },
  minItems: 0
};
