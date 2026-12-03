const { lodash: { merge } } = require('../../common_libs');

const generateMetadataObject = ({
  workflowName,
  fileNames,
  serviceKey,
  email,
  tsid,
  callerId,
  recipientName,
  recipientCompany,
  faxNumbers,
  coverPageSubject,
  coverPageMessage,
  suppressCoverPage,
  intervalSec,
  maxRetry,
  maxRetryConnect,
  maxRetryNoconnect,
  retryPagePolicy,
  transactionId,
  repositoryId
}) => {
  const metadata = {
    workflow_name: workflowName || 'ecfax-send',
    job_data: {
      ...(transactionId ? { transaction_id: transactionId } : {}),
      originator: {
        ...(serviceKey ? { service_key: serviceKey.toString() } : {}),
        ...(tsid ? { tsid } : {}),
        ...(callerId ? { caller_id: callerId } : {}),
        ...(email ? { email } : {})
      },
      fax_recipient: {
        fax_number: faxNumbers[0],
        ...(recipientName ? { name: recipientName } : {}),
        ...(recipientCompany ? { company: recipientCompany } : {}),
        ...((coverPageSubject || coverPageMessage || suppressCoverPage !== undefined) ? {
          cover_page: {
            ...(coverPageSubject ? { subject: coverPageSubject } : {}),
            ...(coverPageMessage ? { message: coverPageMessage } : {}),
            ...(suppressCoverPage !== undefined ? { suppress_cover_page: suppressCoverPage } : {})
          }
        } : {})
      },
      fax_documents: fileNames,
      ...(repositoryId ? {
        fstor: {
          ...(repositoryId ? { repository_id: repositoryId } : {})
        }
      } : {}),
      ...((intervalSec || maxRetry || maxRetryConnect || maxRetryNoconnect || retryPagePolicy) ? {
        retry_policy: {
          ...(intervalSec ? { interval_sec: intervalSec } : {}),
          ...(maxRetry ? { max_retry: maxRetry } : {}),
          ...(maxRetryConnect ? { max_retry_connect: maxRetryConnect } : {}),
          ...(maxRetryNoconnect ? { max_retry_noconnect: maxRetryNoconnect } : {}),
          ...(retryPagePolicy ? { retry_page_policy: retryPagePolicy } : {})
        }
      }: {})
    }
  }
  if (faxNumbers.length === 1) {
    return metadata;
  }
  const metadatas = [];
  faxNumbers.forEach(faxNumber => {
    metadatas.push(merge(metadata, { job_data: { fax_recipient: { fax_number: faxNumber } } } ));
  });
  return metadatas;
};

module.exports = {
  generateMetadataObject
};
