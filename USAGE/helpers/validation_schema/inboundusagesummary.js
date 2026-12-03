module.exports = {
    "title": "Generated schema for Root",
    "type": "object",
    "properties": {
      "account": {
        "type": ["object","null"],
        "properties": {
          "tenant_id": {
            "type": "string"
          },
          "account_id": {
            "type": "string"
          },
          "service_key": {
            "type": "number"
          },
          "subscription_id": {
            "type": "string"
          },
          "service_type": {
            "type": "string"
          }
        },
        "required": [
          "tenant_id",
          "account_id",
          "service_key",
          "subscription_id",
          "service_type"
        ]
      },
      "fax_summary": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "usage_id": {
              "type": "string"
            },
            "submitted_ts": {
              "type": "string"
            },
            "usage_ts": {
              "type": "string"
            },
            "message_id": {
              "type": "string"
            },
            "repository_id": {
              "type": "string"
            },
            "duration": {
              "type": "number"
            },
            "total_duration": {
              "type": "number"
            },
            "pages": {
              "type": "number"
            },
            "transmitted_pages": {
              "type": "number"
            },
            "from_number": {
              "type": "string"
            },
            "to_number": {
              "type": "string"
            },
            "tsid": {
              "type": ["string",'null']
            },
            "csid": {
              "type": ["string",'null']
            },
            "caller_id": {
              "type": "string"
            },
            "status": {
              "type": "string"
            },
            "status_code": {
              "type": "string"
            },
            "attempt_count": {
              "type": "number"
            },
            "faxpedite": {
              "type": "number"
            },
            "metadata": {
                "type": ["object","null"]
              },
            "principals_id_list": {
              "type": "array"              
            },
            "principals": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "principal_id": {
                    "type": "string"
                  },
                  "display_name": {
                    "type": "string"
                  },
                  "subject_type": {
                    "type": "string"
                  },
                  "subject": {
                    "type": "object",
                    "properties": {
                      "last_name": {
                        "type": "string"
                      },
                      "first_name": {
                        "type": "string"
                      },
                      "email": {
                        "type": "string"
                      },
                      "service_name": {},
                      "team_name": {},
                      "federation": {
                        "type": "object",
                        "properties": {
                          "external_system": {
                            "type": "string"
                          },
                          "external_id": {
                            "type": "string"
                          }
                        },                        
                      }
                    },                  
                  }
                },
                "required": [
                  "principal_id"                 
                ]
              }
            }
          },
          "required": [
            "usage_id",
            "submitted_ts",
            "usage_ts",
            "message_id",
            "repository_id",
            "duration",
            "total_duration",
            "pages",
            "transmitted_pages",
            "from_number",
            "to_number",
            "tsid",
            "csid",
            "caller_id",
            "status",
            "status_code",
            "attempt_count",
            "faxpedite",           
            "principals_id_list",
            "principals"
          ]
        }
      },
      "total_records": {
        "type": "number"
      },
      "current_page": {
        "type": "number"
      },
      "total_pages": {
        "type": "number"
      }
    },
    "required": [
      "account",
      "fax_summary",
      "total_records",
      "current_page",
      "total_pages"
    ]
  };