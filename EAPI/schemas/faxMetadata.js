module.exports = {
  inboundFaxMetadata: {
    title: 'Get Inbound Fax Metadata',
    type: 'object',
    required: ['fax_id', 'size', 'duration', 'pages', 'image_downloaded', 'fax_status', 'completed_timestamp',
      'originating_fax_number', 'direction'],
    properties: {
      fax_id: { type: 'string', format: 'uuid' },
      size: { type: 'integer' },
      duration: { type: 'integer' },
      pages: { type: 'integer' },
      image_downloaded: { type: 'boolean' },
      fax_status: { type: 'string', enum: ['STORED', 'NOT_STORED'] },
      completed_timestamp: { type: 'string' },
      submitted_timestamp: { type: 'string' },
      direction: { type: 'string', enum: ['INBOUND', 'OUTBOUND'] },
      originating_fax_number: { type: 'string' },
      originating_fax_tsid: { type: 'string' }
    },
    additionalProperties: false
  },
  outboundFaxMetadata: {
    title: 'Get Outbound Fax Metadata',
    type: 'object',
    required: ['fax_id', 'size', 'duration', 'pages', 'image_downloaded', 'fax_status', 'direction'],
    properties: {
      fax_id: { type: 'string', format: 'uuid' },
      size: { type: 'integer' },
      duration: { type: 'integer' },
      pages: { type: 'integer' },
      image_downloaded: { type: 'boolean' },
      fax_status: { type: 'string', enum: ['STORED', 'NOT_STORED'] },
      completed_timestamp: { type: 'string' },
      direction: { type: 'string', enum: ['INBOUND', 'OUTBOUND'] },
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
          transmission_status: { type: 'string' },
          billable_retries: { type: 'integer' },
          error_code: { type: 'string' },
          error_message: { type: 'string' }
        }
      }
    },
    additionalProperties: false
  }
};
