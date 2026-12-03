const { config, lodash: { uniqBy } } = require('../common_libs');
const { request } = require('../http');
const endpoint = require('../endpoint');
const { createReceivedFaxBody, createSentFaxBody } = require('../data/fstorPayloadGenerator');
const CONFIG = require('../../config/constants');

const URL = config.get(CONFIG.API.FSTOR_API_BASE_URL);
const inboundFaxUrl = URL + endpoint.fstor.receivedFaxes;
const outboundFaxUrl = URL + endpoint.fstor.sentfaxes;

const FSTOR_USER = config.get(CONFIG.API.FSTOR_API);

const getAuthHeader = async () => ({ Authorization: `Bearer ${FSTOR_USER.access_token}`});

const createInboundFax = async ({ payload, headers = {}, authorized = true, allowErrors = false } = {}) => request({
    method: 'POST',
    url: inboundFaxUrl,
    payload: payload || await createReceivedFaxBody(),
    headers: authorized ? Object.assign(await getAuthHeader(), headers) : headers,
    allowErrors
  });

const createOutboundFax = async ({ payload, payloadOptions, headers = {}, authorized = true, allowErrors = false } = {}) => request({
    method: 'POST',
    url: outboundFaxUrl,
    payload: payload || await createSentFaxBody(payloadOptions),
    headers: authorized ? Object.assign(await getAuthHeader(), headers) : headers,
    allowErrors
  });

const updateFax = async ({ faxId, payload, headers = {}, allowErrors = false, authorized = true }) => request({
    method: 'PUT',
    url: `${URL}/fstor-oauth/faxes/${faxId}`,
    payload: Object.assign(payload, { api_client_ip_address: '127.0.0.1' }),
    headers: authorized ? Object.assign(await getAuthHeader(), headers) : {},
    allowErrors
  });

const getSingleFax = async ({ faxId, headers = {}, allowErrors = false, authorized = true }) => request({
    method: 'GET',
    url: `${URL}/faxes/${faxId}`,
    parameters: 'set_is_read=false',
    headers: authorized ? Object.assign(await getAuthHeader(), headers) : {},
    allowErrors
  });

const getReceivedFaxes = async ({ headers = {}, allowErrors = false, authorized = true, params = {} }) => request({
    method: 'GET',
    url: `${URL}/receivedfaxes`,
    parameters: {
      set_is_read: false,
      ...params
    },
    headers: authorized ? Object.assign(await getAuthHeader(), headers) : {},
    allowErrors
  });

const getFaxes = async ({ headers = {}, allowErrors = false, authorized = true, parameters = {} }) => request({
    method: 'GET',
    url: `${URL}/fstor-oauth/faxes`,
    parameters,
    headers: authorized ? Object.assign(await getAuthHeader(), headers) : {},
    allowErrors
  });

const getSentFaxes = async ({ headers = {}, allowErrors = false, authorized = true, params = {} }) => request({
    method: 'GET',
    url: `${URL}/sentfaxes`,
    parameters: {
      set_is_read: false,
      ...params
    },
    headers: authorized ? Object.assign(await getAuthHeader(), headers) : {},
    allowErrors
  });

const getNsentFaxes = async ({ params = {}, headers = {}, allowErrors = false, authorized = true, minAmount = 1, allFaxes = [], paginationOffset = 0 }) => {
  const { body: { faxes } } = await getSentFaxes({ headers, allowErrors, authorized, params: { pagination_offset: paginationOffset, ...params } });
  allFaxes.push(...faxes);
  const allUniqueFaxes = uniqBy(allFaxes, 'repository_id');
  if (allUniqueFaxes.length < minAmount && faxes.length === 100) {
    return getNsentFaxes({ headers, allowErrors, authorized, minAmount, allUniqueFaxes, paginationOffset: paginationOffset + 100 });
  }
  return allUniqueFaxes;
};

const getFaxImages = async ({ faxId, parameters = {}, headers = {}, allowErrors = false, authorized = true }) => request({
    method: 'GET',
    url: `${URL}/faxes/${faxId}/images`,
    parameters: {
      set_is_read: false,
      ...parameters
    },
    headers: authorized ? Object.assign(await getAuthHeader(), headers) : {},
    allowErrors
  });

const sampleFaxWithValidImage = async ({ faxes }) => {
  let faxId;
  for await (const fax of faxes) {
    const res = await getFaxImages({ faxId: fax.repository_id, allowErrors: true });
    if (res.status === 200) {
      faxId = fax.repository_id;
      break;
    }
  }
  // throw exception unless fax is found:
  if (!faxId) throw new Error('There are no valid received faxes with images');
  return faxId;
};

const updateTags = async ({ faxId, tagsArr, headers = {}, allowErrors = false, authorized = true }) => request({
    method: 'PUT',
    url: `${URL}/faxes/${faxId}/tags`,
    payload: { tags: tagsArr },
    headers: authorized ? Object.assign(await getAuthHeader(), headers) : {},
    allowErrors
  });

module.exports = {
  createInboundFax,
  createOutboundFax,
  updateFax,
  getSingleFax,
  getReceivedFaxes,
  getFaxes,
  getSentFaxes,
  getNsentFaxes,
  getFaxImages,
  sampleFaxWithValidImage,
  updateTags
};
