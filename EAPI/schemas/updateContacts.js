module.exports = {
    title: 'PUT Contacts schema',
    description: 'PUT Contacts response',
            type: 'object',
            required: ['contact_id'],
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