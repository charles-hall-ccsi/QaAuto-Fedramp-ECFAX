module.exports = {
  inboundLogs (inboundCsid) {
    return {
      "params": {
                 "body": {
                          "query": {
                                    "bool": {
                                              "filter": [
                                                          {
                                                            "multi_match": {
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
                                   },
                   "size": 500
                         }
               }
    }
  },

  returnLogswithRepoidandProgram (repositoryId, program) {
    return {
      "params": {
                 "body": {
                          "query": {
                                    "bool": {
                                             "filter": [
                                               {
                                                 "match_all": {}
                                               },
                                                         {
                                                            "multi_match": {
                                                                              "lenient": true,
                                                                              "query": repositoryId,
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
                                    },
                   "size": 500
                        }
        }
    }
  },

  returnLogs (repositoryId, queryString, program) {
    return {
      "params": {
                 "body": {
                          "query": {
                                    "bool": {
                                             "filter": [
                                                         {
                                                            "multi_match": {
                                                                              "lenient": true,
                                                                              "query": repositoryId,
                                                                              "type": "phrase"
                                                                           }
                                                         },
                                                         {
                                                            "multi_match": {
                                                                              "lenient": true,
                                                                              "query": queryString,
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
                                    },
                   "size": 500
                        }
                }
    }
  },
}