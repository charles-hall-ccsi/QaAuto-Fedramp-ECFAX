module.exports = {
    title: 'GET contact by ID schema',
    description: 'GET contact response',
            type: 'object',
            required: [
                'contact_id', 'first_name', 'last_name', 'fax_number'
            ],
            properties: {
              contact_id: { type: 'string', format: 'uuid' },
              first_name: { type: 'string' },
              last_name: { type: 'string' },
              fax_number: { type: 'string' },
              title: { type: 'string' },
              company: { type: 'string' },
              location: { type: 'string' },
              phone_number: { type: 'string' },
              email_address: { type: 'string' }
            }
};