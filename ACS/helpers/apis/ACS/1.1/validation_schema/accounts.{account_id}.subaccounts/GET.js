module.exports = {
  title: 'GET Account Sub-Accounts Response Schema',
  type: 'array',
  items: {
    type: 'object',
    required: [
      'account_id',
      'name',
      'subaccounts'
    ],
    properties: {
      account_id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      subaccounts: {
        type: 'array',
        items: {
          type: 'object',
          required: [
            'account_id',
            'name',
            'subaccounts'
          ],
          properties: {
            account_id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            subaccounts: {
              type: 'array',
              items: {
                type: 'object',
                required: [
                  'account_id',
                  'name',
                  'subaccounts'
                ],
                properties: {
                  account_id: { type: 'string', format: 'uuid' },
                  name: { type: 'string' },
                  subaccounts: {
                    type: 'array'
                    // items ...
                  }
                },
                additionalProperties: false
              }
            }
          },
          additionalProperties: false
        }
      }
    },
    additionalProperties: false
  }
};
