module.exports = {
    inboundLogsWithCsid (inboundCsid) {
      return {
        "params": {
                   "body": {
                            "query": {
                                      "bool": {
                                                "filter": [
                                                            {
                                                              "multi_match":  {
                                                                                "lenient": true,
                                                                                "query": inboundCsid,
                                                                                "type": "phrase"
                                                                              }
                                                                                
                                                            },
                                                            {
                                                             "match_phrase": {
                                                                              "program": "ecfax-inbound-freeswitch-controller"
                                                                             }
                                                            }
                                                          ]
                                              }
                                     }
                           }
                 }
      }
    },
    inboundLogsWithRepositoryIdAndPhrase (repositoryId, phrase) {
      return {
        "params": {
                   "body": {
                            "query": {
                                      "bool": {
                                                "filter": [
                                                            {
                                                              "multi_match": {
                                                                                  "lenient": true,
                                                                                  "query": phrase,
                                                                                  "type": "phrase"
                                                                             }
                                                            },
                                                            {
                                                             "match_phrase": {
                                                                              "repository_id": repositoryId
                                                                             }
                                                            },
                                                            {
                                                             "match_phrase": {
                                                                              "program": "ecfax-inbound-freeswitch-controller"
                                                                             }
                                                            }
                                                          ]
                                              }
                                     }
                           }
                 }
      }
    },
    inboundLogsWithTimestamp (timestamp, phrase) {
      return {
        "params": {
                   "body": {
                            "query": {
                                      "bool": {
                                                "filter": [
                                                            {
                                                              "range":{
                                                                        "@timestamp":{
                                                                                        "gte":timestamp
                                                                                      }
                                                                      }
                                                            },
                                                            {
                                                              "multi_match": {
                                                                                "lenient": true,
                                                                                "query": phrase,
                                                                                "type": "phrase"
                                                                             }
                                                            },
                                                            {
                                                             "match_phrase": {
                                                                              "program": "ecfax-inbound-freeswitch-controller"
                                                                             }
                                                            },
                                                            
                                                          ]
                                              }
                                     }
                           }
                 }
      }
    },
    logsWithProgramAndPhrase (program, phrase) {
      return {
        "params": {
                   "body": {
                            "query": {
                                      "bool": {
                                                "filter": [
                                                            {
                                                              "multi_match": {
                                                                                  "lenient": true,
                                                                                  "query": phrase,
                                                                                  "type": "phrase"
                                                                             }
                                                            },
                                                            {
                                                             "match_phrase": {
                                                                              "program": program
                                                                             }
                                                            }
                                                          ]
                                              }
                                     }
                           }
                 }
      }
    },
}