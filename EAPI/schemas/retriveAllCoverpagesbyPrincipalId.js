module.exports = {
  type: "object",
  required: [
    "count",
    "templates",
    'paging'
  ],
  properties: {
    count: { "type": "integer" },
    templates: {
      type: "array",
      items: {
        type: "object",
        properties: {
          "template_id": {
            "type": "string"
          },
          "template_name": {
            "type": "string"
          },
          "created_by": {
            "type": "string"
          },
          "created_on": {
            "type": "string"
          },
          "last_modified_by": {
            "type": "string"
          },
          last_modified_on: { "type": "string" },
          original_file_type: { "type": "string" },
          owner_id: { "type": "string" },
          primary_principal_id: { "type": "string" },
          primary_tenant_id: { "type": "string" },
          macros: {
            type: "array",
            minItems: 0
          }
        },
        "required": [
          "template_id",
          "template_name",
          "created_by",
          "created_on",
          "last_modified_by",
          "last_modified_on",
          "original_file_type",
          "primary_principal_id",
          'primary_tenant_id',
          "macros"
        ]
      },
      minItems: 0
    },
    paging: {
      type: 'object',
      properties: {
        current_page: { type: 'integer' },
        page_size: { type: 'integer' },
        number_of_elements: { type: 'integer' }
      }
    }
  }
};