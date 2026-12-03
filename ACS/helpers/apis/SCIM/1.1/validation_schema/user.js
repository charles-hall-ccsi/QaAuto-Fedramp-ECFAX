module.exports = {
  title: 'SCIM User Schema',
  type: 'object',
  required: [
    'timezone',
    'displayName',
    'roles',
    'urn:ccsi:params:scim:schemas:extension:custom:2.0:User',
    'active',
    'externalId',
    'userName',
    'emails',
    'meta',
    'schemas',
    'name',
    'id'
  ],
  properties: {
    timezone: { type: 'string' },
    displayName: { type: 'string' },
    roles: {
      type: 'array',
      items: {
        type: 'object',
        required: ['value'],
        properties: {
          value: { type: 'string' },
          display: { type: 'string' }
        }
      }
    },
    'urn:ccsi:params:scim:schemas:extension:custom:2.0:User': {
      type: 'object',
      required: ['attributes'],
      properties: {
        attributes: {
          type: 'object',
          required: [
            'defaultCoverPage',
            'notificationsEnabled',
            'primaryInboundSubscription',
            'primaryAccount',
            'faxInboundFileType',
            'primaryOutboundSubscription'
          ],
          properties: {
            defaultCoverPage: { type: 'string' },
            notificationsEnabled: { type: 'boolean' },
            primaryInboundSubscription: { type: 'string' },
            primaryAccount: { type: 'string' },
            faxInboundFileType: { type: 'string', enum: ['PDF', 'TIFF'] },
            primaryOutboundSubscription: { type: 'string' }
          }
        }
      },
    },
    active: { type: 'boolean' },
    externalId: { type: 'string' },
    userName: { type: 'string' },
    emails: {
      type: 'array',
      items: {
        type: 'object',
        required: ['value'],
        properties: {
          value: { type: 'string', format: 'email' },
        }
      }
    },
    meta: {
      type: 'object',
      required: [
        'resourceType',
        'created',
        'lastModified'
      ],
      properties: {
        resourceType: { type: 'string', const: 'User' },
        created: { type: ['number', 'string'] },
        lastModified: { type: ['number', 'string'] },
        location: { type: 'string', format: 'uri' },
      }
    },
    schemas: {
      type: 'array',
      items: { type: 'string' }
    },
    name: {
      type: 'object',
      required: [
        'givenName',
        'familyName'
      ],
      properties: {
        givenName: { type: 'string' },
        familyName: { type: 'string' }
      }
    },
    id: { type: 'string', format: 'uuid' }
  }
};
