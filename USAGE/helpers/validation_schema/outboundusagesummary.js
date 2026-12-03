module.exports = {
     "type": "object",
    "properties": {
      "account": {
        "type": "object",
        "properties": {
          "tenant_id": {
            "type": "string"
          },
          "account_id": {
            "type": "string"
          },
          "service_key": {
            "type": "integer"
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
        "items": [
          {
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
                "type": "integer"
              },
              "total_duration": {
                "type": "integer"
              },
              "pages": {
                "type": "integer"
              },
              "transmitted_pages": {
                "type": "integer"
              },
              "from_number": {
                "type": ["string",'null']
              },
              "to_number": {
                "type": "string"
              },
              "tsid": {
                "type": "string"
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
                "type": "integer"
              },
              "faxpedite": {
                "type": "integer"
              },
              "metadata": {
                "type": "object"
              },
              "principals_id_list": {
                "type":  ["array",'null'],
                "items": [
                  {
                    "type": "string"
                  }
                ]
              },
              "principals": {
                "type": ["array",'null'],
                "items": [
                  {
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
                          "service_name": {
                            "type": "null"
                          },
                          "team_name": {
                            "type": "null"
                          },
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
                  }
                ]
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
        ]
      },
      "total_records": {
        "type": "integer"
      },
      "current_page": {
        "type": "integer"
      },
      "total_pages": {
        "type": "integer"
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