module.exports = {
  "title": "Generated schema for Root",
  "type": "object",
  "properties": {
    "password_algorithm_id": {
      "type": "string"
    },
    "algorithm": {
      "type": "string"
    },
    "attributes": {
      "type": "object",
      "properties": {
        "secret": {
          "type": "string"
        },
        "salt_length": {
          "type": "string"
        },
        "iterations": {
          "type": "string"
        },
        "hash_width": {
          "type": "string"
        },
        "encode_base64": {
          "type": "string"
        },
        "secret_key_factory_algorithm": {
          "type": "string"
        }
      }
    },
    "owner": {
      "type": "string"
    },
    "tenant_id": {
      "type": "string"
    },
    "active": {
      "type": "boolean"
    },
    "created_ts": {
      "type": "string"
    },
    "updated_ts": {
      "type": "string"
    }
  },
  "required": [
    "password_algorithm_id",
    "algorithm",
    "attributes",
    "owner",
    "active",
    "tenant_id",
    "created_ts",
    "updated_ts"
  ]
};
