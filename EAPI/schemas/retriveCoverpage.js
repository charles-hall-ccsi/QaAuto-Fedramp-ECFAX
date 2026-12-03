module.exports = {
  "type": "object",
  "required": [
    "template_id",
    "template_name",
    "created_by",
    "created_on",
    "last_modified_by",
    "last_modified_on",
    "original_file_type",
    "primary_tenant_id",
    "primary_principal_id",
    "macros",
    "file_content"
  ],
  "properties": {
      "template_id": {
        "type": "string"
      },
      "template_name": {
        "type": "string"
      },
      "template_type": {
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
      "last_modified_on": {
        "type": "string"
      },
      "original_file_type": {
        "type": "string"
      },
      "owner_id": {
        "type": "string"
      },
      "primary_tenant_id": {
        "type": "string"
      },
      "primary_principal_id": {
        "type": "string"
      },
      "macros": {
        "type": "array"
      },
      "file_content": {
        "type": "string"
      }
    }
};