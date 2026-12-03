module.exports = {
    type: "object",
    properties: {
      template_id: { type: "string", format: 'uuid' },
      template_name: { "type": "string" },
      template_type: { type: 'string', enum: ['PRINCIPAL', 'ACCOUNT', 'TENANT'] },
      created_by: { "type": "string" },
      created_on: { "type": "string" },
      last_modified_by: { "type": "string" },
      last_modified_on: { "type": "string" },
      original_file_type: { "type": "string" },
      owner_id: { "type": "string" },
      primary_principal_id: { "type": "string" },
      macros: { "type": "array" }
    },
    required: [
      "template_id",
      "template_name",
      "template_type",
      "created_by",
      "created_on",
      "last_modified_by",
      "last_modified_on",
      "original_file_type",
      "owner_id",
      "primary_principal_id",
      "macros"
    ]
};