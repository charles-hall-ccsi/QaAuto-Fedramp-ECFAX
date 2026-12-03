module.exports = {    
    type: "object",
    "properties": {
      "session_id": {
        "type": "string"
      },
      "subject_id": {
        "type": "string"
      },
      "subject_type": {
        "type": "string"
      },
      "tenant_uuid": {
        "type": "string"
      },
      "subject": {
        "type": "object",
        "properties": {
          "@type": {
            "type": "string"
          },
          "id": {
            "type": "string"
          },
          "email": {
            "type": "string"
          },
          "external_id": {
            "type": "string"
          },
          "first_name": {
            "type": "string"
          },
          "last_name": {
            "type": "string"
          },
          "time_zone": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "email",
          "external_id",
          "first_name",
          "last_name",
          "time_zone"
        ]
      },
      "original_sub": {
        "type": "string"
      },
      "skinny": {
        "type": "boolean"
      },
      "roles": {
        "type": "array",
        "items": [
          {
            "type": "object",
            "properties": {
              "role_name": {
                "type": "string"
              },
              "authority_prefix": {
                "type": "string"
              }
            },
            "required": [
              "role_name",
              "authority_prefix"
            ]
          },
          {
            "type": "object",
            "properties": {
              "role_name": {
                "type": "string"
              },
              "authority_prefix": {
                "type": "string"
              }
            },
            "required": [
              "role_name",
              "authority_prefix"
            ]
          },
          {
            "type": "object",
            "properties": {
              "role_name": {
                "type": "string"
              },
              "authority_prefix": {
                "type": "string"
              }
            },
            "required": [
              "role_name",
              "authority_prefix"
            ]
          },
          {
            "type": "object",
            "properties": {
              "role_name": {
                "type": "string"
              },
              "authority_prefix": {
                "type": "string"
              }
            },
            "required": [
              "role_name",
              "authority_prefix"
            ]
          }
        ]
      },
      "jwt_token_string": {
        "type": "string"
      },
      "subscriptions": {
        "type": "array",
        "items": [
          {
            "type": "object",
            "properties": {
              "subscription_id": {
                "type": "string"
              },
              "servicekey": {
                "type": "integer"
              },
              "account_id": {
                "type": "string"
              },
              "type": {
                "type": "string"
              },
              "entitlements": {
                "type": "array",
                "items": [
                  {
                    "type": "string"
                  },
                  {
                    "type": "string"
                  },
                  {
                    "type": "string"
                  }
                ]
              }
            },
            "required": [
              "subscription_id",
              "servicekey",
              "account_id",
              "type",
              "entitlements"
            ]
          },
          {
            "type": "object",
            "properties": {
              "subscription_id": {
                "type": "string"
              },
              "servicekey": {
                "type": "integer"
              },
              "account_id": {
                "type": "string"
              },
              "type": {
                "type": "string"
              },
              "entitlements": {
                "type": "array",
                "items": [
                  {
                    "type": "string"
                  }
                ]
              }
            },
            "required": [
              "subscription_id",
              "servicekey",
              "account_id",
              "type",
              "entitlements"
            ]
          }
        ]
      },
      "accounts": {
        "type": "array",
        "items": [
          {
            "type": "object",
            "properties": {
              "account_id": {
                "type": "string"
              },
              "name": {
                "type": "string"
              },
              "fqdn": {
                "type": "string"
              },
              "roles": {
                "type": "array",
                "items": [
                  {
                    "type": "string"
                  },
                  {
                    "type": "string"
                  },
                  {
                    "type": "string"
                  }
                ]
              }
            },
            "required": [
              "account_id",
              "name",
              "fqdn",
              "roles"
            ]
          }
        ]
      }
    },
    "required": [
      "session_id",
      "subject_id",
      "subject_type",
      "tenant_uuid",
      "subject",
      "original_sub",
      "skinny",
      "roles",
      "jwt_token_string",
      "subscriptions",
      "accounts"
    ]  
};
