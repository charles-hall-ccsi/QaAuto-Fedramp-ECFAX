module.exports = {
  inboundFaxesMetadata: {
    title: 'Get Inbound Faxes Metadata',
    type: 'array',
    items: {
      type: 'object',
      required: ['fax_id', 'size', 'duration', 'pages', 'image_downloaded', 'fax_status', 'completed_timestamp', 'direction', 'originating_fax_number'],
      properties: {
        fax_id: { type: 'string', format: 'uuid' },
        size: { type: 'integer', minimum: 0 },
        duration: { type: 'integer', minimum: 0 },
        pages: { type: 'integer', minimum: 0 },
        image_downloaded: { type: 'boolean' },
        fax_status: { type: 'string', enum: ['STORED', 'NOT_STORED'] },
        completed_timestamp: { type: 'string' },
        direction: { type: 'string', enum: ['INBOUND'] },
        originating_fax_number: { type: 'string' },
        originating_fax_tsid: { type: 'string' }
      }
    },
    minItems: 0,
    additionalProperties: false
  },
  outboundFaxesMetadata: {
    title: 'Get Outbound Faxes Metadata',
    type: 'array',
    items: {
      type: 'object',
      required: ['fax_id', 'direction', 'pages', 'image_downloaded', 'fax_status', 'completed_timestamp', 'originating_fax_number', 'destination_fax_number', 'routing_data', 'transmission_data'],
      properties: {
        fax_id: { type: 'string', format: 'uuid' },
        size: { type: 'integer', minimum: 0 },
        duration: { type: 'integer', minimum: 0 },
        pages: { type: 'integer', minimum: 0 },
        image_downloaded: { type: 'boolean' },
        fax_status: { type: 'string', enum: ['STORED', 'NOT_STORED'] },
        completed_timestamp: { type: 'string' },
        direction: { type: 'string', enum: ['OUTBOUND'] },
        originating_fax_number: { type: 'string' },
        destination_fax_number: { type: 'string' },
        originating_fax_tsid: { type: 'string' },
        destination_fax_csid: { type: 'string' },
        routing_data: {
          type: 'object',
          properties: {
            to_name: { type: 'string' },
            to_company: { type: 'string' },
            subject: { type: 'string' },
            from_name: { type: 'string' }
          }
        },
        transmission_data: {
          type: 'object',
          required: ['transmission_status', 'billable_retries'],
          properties: {
            transmission_status: { type: 'string', enum: ['NEW', 'COMPLETE', 'ERROR', 'CANCELED'] },
            billable_retries: { type: 'integer', minimum: 0 },
            error_code: { type: 'string' },
            error_message: { type: 'string' }
          }
        }
      },
      additionalProperties: false
    },
    minItems: 0
  }
};
