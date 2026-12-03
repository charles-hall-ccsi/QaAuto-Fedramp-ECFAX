const querystring = require('querystring');
const { config } = require('./common_libs');
const { request } = require('./http');

const URL = config.get('testmailapp.url');
const API_KEY = config.get('testmailapp.api_key');
const NAMESPACE = config.get('testmailapp.namespace');

const defaultUrlParameters = {
  apikey: API_KEY,
  namespace: NAMESPACE
};

const getEmails = async ({ after }) => {
  const urlParameters = { ...defaultUrlParameters};
  if (after) Object.assign(urlParameters, { timestamp_from: after });
  return request({
    method: 'GET',
    url: `${URL}?${querystring.stringify(urlParameters)}`
  });
};

module.exports = {
  getEmails
};
