module.exports = {
  "title": "Generated schema for usage Summary Report",
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "usage_date": {
        "type": "string"
      },
      "tenant_id": {
        "type": "string"
      },
      "account_id": {
        "type": "string"
      },
      "service_type": {
        "type": "string"
      },
      "account_name": {
        "type": "string"
      },
      "account_lineage": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "submitted_pages": {
        "type": "number"
      },
      "transmitted_pages": {
        "type": "number"
      },
      "request_count": {
        "type": "number"
      },
      "success_count": {
        "type": "number"
      },
      "attempt_count": {
        "type": "number"
      }
    },
    "required": [
      "usage_date",
      "tenant_id",
      "account_id",
      "service_type",
      "account_name",
      "account_lineage",
      "submitted_pages",
      "transmitted_pages",
      "request_count",
      "success_count",
      "attempt_count"
    ]
  }
};