module.exports = {
  title: 'Account Service Schema',
  "type": ['array', 'object'],
  "properties": {
    "account_id": {
      "type": "string"
    },
    "account_service_id": {
      "type": "string"
    },
    "service_id": {
      "type": "string"
    },
    "attributes": {
      "type": "object",
      "properties": {},
      "required": []
    },
    "name": {
      "type": "string"
    },
    "type": {
      "type": "string"
    },
    "SKU": {
      "type": "string"
    }
  },
  "required": [
    "account_id",
    "account_service_id",
    "service_id",    
    "attributes",
    "name",
    "type",
    "SKU"
  ]
};
