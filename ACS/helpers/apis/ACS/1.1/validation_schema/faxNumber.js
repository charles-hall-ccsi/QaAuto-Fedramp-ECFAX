module.exports = {
  title: 'Fax Number Schema',
  type: 'object',
  required: [
    'faxnumber_id',
    'did_number',
    'status',
    'country_calling_code',
    'area_code',
    'is_tollfree',
    'origin',
    'created_ts',
    'updated_ts'
  ],
  properties: {
    faxnumber_id: { type: 'string', format: 'uuid' },
    did_number: { type: 'integer' },
    status: { type: 'string', enum: ['AVAILABLE', 'ASSIGNED', 'RECYCLING', 'DECOMMED'] },
    country_calling_code: { type: 'integer' },
    area_code: { type: 'integer' },
    is_tollfree: { type: 'boolean' },
    tenant_id: { type: 'string', format: 'uuid' },
    origin: { type: 'string', enum: ['PURCHASED', "PORTED"] },
    assigned_ts: { type: 'string', format: 'date-time' },
    released_ts: { type: 'string', format: 'date-time' },
    reserved_ts: { type: 'string', format: 'date-time' },
    created_ts: { type: 'string', format: 'date-time' },
    updated_ts: { type: 'string', format: 'date-time' }
  },
  additionalProperties: false
};
