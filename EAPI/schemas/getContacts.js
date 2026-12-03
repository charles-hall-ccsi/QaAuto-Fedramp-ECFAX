module.exports = {
    title: 'GET contacts schema',
    description: 'GET contacts response',
            type: 'object',
            required: [
                'addressbook_id', 'contacts', 'paging'
            ],
            properties: {
              addressbook_id: { type: 'string', format: 'uuid' },
              contacts: {
                type: 'array',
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
              },
              paging: {
                type: 'object' ,
                properties: {
                  current_page: { type: 'integer', minimum: 1 },
                  page_size: { type: 'integer' },
                  number_of_elements: { type: 'integer', minimum: 0 },
                }
              },
            }
};