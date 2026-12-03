module.exports = {        
    "title": "Account Schema",
    "type": "object",
    "properties": {
        "parent": {
        "type": "object",
        "properties": {
            "value": {
            "type": "string"
            },
            "$ref": {
            "type": "string"
            }
        },
        "required": [
            "value",
            "$ref"
        ]
        },
        "meta": {
        "type": "object",
        "properties": {
            "resourceType": {
            "type": "string"
            },
            "created": {
            "type": ["number", "string"]
            },
            "lastModified": {
            "type": ["number", "string"]
            },
            "location": {
            "type": "string"
            }
        },
        "required": [
            "resourceType",
            "created",
            "lastModified"
        ]
        },
        "displayName": {
        "type": "string"
        },
        "schemas": {
        "type": "array",
        "items": {
            "type": "string"
        }
        },
        "externalId": {
        "type": "string"
        },
        "active": {
        "type": "boolean"
        },
        "orgLevel": {
        "type": "string"
        },
        "id": {
        "type": "string"
        },
        "subaccounts": {
            "type": "array",
            "items": {}
        }
    },
    "required": [
        "parent",
        "meta",
        "displayName",
        "schemas",
        "externalId",
        "active",
        "orgLevel",
        "id"
    ]
};
