const { faker, config } = require('../common_libs');
const CONFIG = require('../../config/constants');

const TEMPLATE_OWNER_ID = config.get(CONFIG.COVERPAGE.PRINCIPLE_TEMPLATE_OWNER_ID);
const FAX_NUMBER = config.get(CONFIG.ACCOUNT.FAX_NUMBER);

const generateCoverpagePayload = ({ templateName, templateType = 'PRINCIPAL', templateOwnerId = TEMPLATE_OWNER_ID } = {}) => {
  const coverpagePayload = {
    "template_name": templateName || `TestCoverPage${faker.random.words(1)}`,
    "template_type": templateType,
    "template_owner_id": templateOwnerId
  };
  return coverpagePayload;
}
const updateCoverPagePayload = ({ templateName } = {}) => {
  const coverpagePayload = {
    "template_name": templateName || `UpdatedCoverPage${faker.random.words(1)}`
  };
  return coverpagePayload;
}

const getCoverPagePayload = ({ subjectName, faxNumber, name, isEmpty= false, isEmptykeypair= false } = {}) => {
  const getcoverpagePayload = {
    "macros": {
      "Subject": subjectName || `TestSubject_${faker.random.words(1)}`,
      "fax_number": faxNumber || FAX_NUMBER,
      "from_name": name || `TestName${faker.random.words(1)}`,
      "message": `TestCoverPage ${faker.random.words(3)}`
   }
  };
  const emptyPayload ='{}';
  const emptyKeyPair = {"macros":{}};
  if(isEmptykeypair){
    return emptyKeyPair;
  }
  if(!isEmpty){
    return getcoverpagePayload;
  }
  return emptyPayload;
}

module.exports = {
  generateCoverpagePayload,
  updateCoverPagePayload,
  getCoverPagePayload
};