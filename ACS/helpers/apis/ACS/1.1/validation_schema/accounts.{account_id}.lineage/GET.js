module.exports = {
  title: `GET Account's Lineage Response Schema`,
  type: 'object',
  required: [
    'fqdn',
    'lineage'
  ],
  properties: {
    fqdn: { type: 'string' },
    lineage: {
      type: 'object',
      required: [
        'account_id',
        'name',
        'org_level'
      ],
      properties: {
        account_id: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        org_level: { type: 'string' },
        parent: {
          type: 'object',
          // required: [
          //  'account_id',
          //  'name',
          //  'org_level'
          // ],
          properties: {
            account_id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            org_level: { type: 'string' },
            parent: {
              type: 'object',
              // required: [
              //   'account_id',
              //  'name',
              //  'org_level',
              // ],
              properties: {
                account_id: { type: 'string', format: 'uuid' },
                name: { type: 'string' },
                org_level: { type: 'string' },
                parent: {
                  type: 'object',
                  // required: [
                  //   'account_id',
                  //  'name',
                  //  'org_level',
                  // ],
                  properties: {
                    account_id: { type: 'string', format: 'uuid' },
                    name: { type: 'string' },
                    org_level: { type: 'string' },
                    parent: {
                      type: 'object',
                      // required: [
                      //  'account_id',
                      //  'name',
                      //  'org_level',
                      // ],
                      properties: {
                        account_id: { type: 'string', format: 'uuid' },
                        name: { type: 'string' },
                        org_level: { type: 'string' },
                        parent: {
                          type: 'object'
                        }
                      },
                      additionalProperties: false
                    }
                  },
                  additionalProperties: false
                }
              },
              additionalProperties: false
            }
          },
          additionalProperties: false
        }
      },
      additionalProperties: false
    }
  },
  additionalProperties: false
};
