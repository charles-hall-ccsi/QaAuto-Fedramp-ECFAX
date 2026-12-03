const { config, faker, lodash: { merge } } = require('../common_libs');
const CONFIG = require('../../config/constants');

const faxUser = config.get(CONFIG.ACCOUNT.DETAILS);


const generateFaxDestinations = (faxNumber = faxUser.did, onlyRequiredParameters = true, count = 1, anotherNumber) => {
  let faxNumbers = [];
  if (faxUser.dids.length > 0 && anotherNumber === false) {
    faxNumbers = faxUser.dids
  } else {
    faxNumbers.push(faxNumber)
  }

  if (faxUser.dids.length < count && count > 1) {
    for (let i = 1; i < count; i+=1) {
      faxNumbers.push(`${faker.random.number({ min: 11000000000, max: 19000000000 })}`)
    }
  }
  const faxDestinations = [];
  for (let i = 0; i < count; i+=1) {
   if (onlyRequiredParameters) {
     faxDestinations.push({
       fax_number: faxNumbers[i]
           });
   } else {
      faxDestinations.push({
        fax_number:  faxNumbers[i],
        to_name: `${faker.name.firstName()}TestName`,
        to_company: `${faker.name.firstName()}TestCompany`
      });
    }
   }
  return faxDestinations;
};

const createFaxBodyMultipart = ({
                             onlyRequiredParameters = false,
                             destinationsCount = 1,
                             destinationFaxNumber,
                             faxRecipient,
                             customTSID,
                             customCallerId,
                             includeCoverPage,
                             customVariables,
                             anotherNumber = false
                           } = {}) => {

  const faxBody = {
    destinations: faxRecipient || generateFaxDestinations(destinationFaxNumber, onlyRequiredParameters, destinationsCount, anotherNumber)
  };

  if (onlyRequiredParameters) {
    return faxBody;
  } 
    const notRequiredParams = {};
    if (customTSID) {
      merge(notRequiredParams, { fax_options: { tsid: customTSID } });
    }
    if (customCallerId) {
      merge(notRequiredParams, {
        fax_options: {
          caller_id: customCallerId
        }
      })
    }
    if (includeCoverPage || typeof includeCoverPage === 'boolean') {
      merge(notRequiredParams, {
        fax_options: {
          cover_page_options: {
              include_cover_page: includeCoverPage
          }
        }
      })
    }
  if (customVariables === true) {
    merge(notRequiredParams, {
      fax_options: {
        cover_page_options: {
          custom_variables: {
            from_name: faker.name.firstName(),
            subject: `TestSubject${faker.random.words(1)}`,
            message: faker.lorem.sentence()
          }
        }
      }
    })
  }
    return Object.assign(faxBody, notRequiredParams);
}

module.exports = {
    generateFaxDestinations,
    createFaxBodyMultipart
};
