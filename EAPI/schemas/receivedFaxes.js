module.exports = {
  title: 'Received faxes schema',
  description: 'Received faxes response',
  type: 'array',
  items: {
    type: 'object',
    required: [
      'fax_id', 'size', 'duration', 'pages', 'image_downloaded', 'fax_status', 'completed_timestamp'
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
      originating_fax_tsid: { type: 'string' }
    }
  },
  minItems: 0
};
