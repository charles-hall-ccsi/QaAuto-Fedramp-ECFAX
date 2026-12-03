module.exports = {
        "title": "Generated schema for Usage Sumarry by Usage ID",
        "type": "object",
        "properties": {
          "usageSeq": {
            "type": "number"
          },
          "usageId": {
            "type": "string"
          },
          "tenantId": {
            "type": "string"
          },
          "accountId": {
            "type": "string"
          },
          "principalId": {
            "type": "string"
          },
          "subscriptionId": {
            "type": "string"
          },
          "serviceType": {
            "type": "string"
          },
          "serviceId": {
            "type": "string"
          },
          "serviceKey": {
            "type": "number"
          },
          "accountMetadata": {
            "type": ["object", "null"]
          },
          "submittedTs": {
            "type": "string"
          },
          "usageTs": {
            "type": "string"
          },
          "messageId": {
            "type": "string"
          },
          "repositoryId": {
            "type": "string"
          },
          "duration": {
            "type": "number"
          },
          "totalDuration": {
            "type": "number"
          },
          "pages": {
            "type": "number"
          },
          "transmittedPages": {
            "type": "number"
          },
          "fromNumber": {
            "type": "string"
          },
          "toNumber": {
            "type": "string"
          },
          "toName": {
            "type": ["string", "null"]
          },
          "subject": {
            "type": ["string", "null"]
          },
          "tsid": {
            "type": ["string", "null"]
          },
          "csid": {
            "type": ["string", "null"]
          },
          "callerId": {
            "type": ["string", "null"]
          },
          "status": {
            "type": "string"
          },
          "statusCode": {
            "type": "string"
          },
          "attemptCount": {
            "type": "number"
          },
          "faxpedite": {
            "type": "number"
          },
          "metadata": {
            "type": ["object", "null"],
            "properties": {},
            "required": []
          },
          "principalsIdList": {
            "type": "array",
            "items": {
              "type": "string"
            }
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
                      "required": [
                        "external_system",
                        "external_id"
                      ]
                    }
                  },
                  "required": [
                    "last_name",
                    "first_name",
                    "email",
                    "service_name",
                    "team_name",
                    "federation"
                  ]
                }
              },
              "required": [
                "principal_id",
                "display_name",
                "subject_type",
                "subject"
              ]
            }
          },
          "createdTs": {
            "type": "string"
          },
          "updatedTs": {
            "type": "string"
          },
          "updatedUser": {
            "type": ["string", "null"]
          },
          "dataSource": {
            "type": ["string", "null"]
          }
        },
        "required": [
          "usageSeq",
          "usageId",
          "tenantId",
          "accountId",
          "principalId",
          "subscriptionId",
          "serviceType",
          "serviceId",
          "serviceKey",
          "accountMetadata",
          "submittedTs",
          "usageTs",
          "messageId",
          "repositoryId",
          "duration",
          "totalDuration",
          "pages",
          "transmittedPages",
          "fromNumber",
          "toNumber",
          "tsid",
          "csid",
          "callerId",
          "status",
          "statusCode",
          "attemptCount",
          "faxpedite",
          "metadata",
          "principalsIdList",
          "principals",
          "createdTs",
          "updatedTs",
          "updatedUser"
        ]
      };