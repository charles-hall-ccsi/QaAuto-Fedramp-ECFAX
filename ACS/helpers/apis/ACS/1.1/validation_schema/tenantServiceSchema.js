module.exports = {
  title: 'Tenant Service Schema',
  "type": ['array', 'object'],
  "properties": {
    "tenant_id": {
      "type": "string"
    },
    "tenant_service_id": {
      "type": "string"
    },
    "service_id": {
      "type": "string"
    },
    "status": {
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
    },
    "max_subscriptions": {
      "type": "number"
    },
    "current_subscriptions": {
      "type": "number"
    }
  },
  "required": [
    "tenant_id",
    "tenant_service_id",
    "service_id",
    "status",
    "attributes",
    "name",
    "type",
    "SKU",
    "max_subscriptions",
    "current_subscriptions"
  ]
};
