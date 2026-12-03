const { faker } = require('../common_libs');

const generateContactInfo = (count, onlyRequiredParameters = false ) => {
    const contactInfo = [];
    for (let i = 0; i < count; i += 1) {
        if (onlyRequiredParameters) {
            contactInfo.push({
                first_name: `${faker.name.firstName()}TestName`,
                last_name: `${faker.name.lastName()}`,
                fax_number: `${faker.random.number({ min: 18035474180, max: 18035474980 })}`
            })
        } else {
            contactInfo.push({
                title: `${faker.name.prefix()}TestTTitle`,
                first_name: `${faker.name.firstName()}TestName`,
                last_name: `${faker.name.lastName()}`,
                company: `${faker.company.bs()}`,
                location: `${faker.company.bs()}`,
                fax_number: `${faker.random.number({ min: 18035474180, max: 18035474980 })}`,
                phone_number: `${faker.random.number({ min: 18035474180, max: 18035474980 })}`,
                email_address: `${faker.internet.email()}`
            })
        }
    }
    return contactInfo;
};

const createContactBody = ({ contactsCount = 1, onlyRequiredParameters, override = false } = {}) => ({
    override,
    contacts: generateContactInfo(contactsCount, onlyRequiredParameters)
});

const updateContactInfo = ({ onlyRequiredParameters = false } = {}) => {
    let contactInfo;
    if (onlyRequiredParameters) {
        contactInfo = {
        first_name: `${faker.name.firstName()}TestName`,
        last_name: `${faker.name.lastName()}`,
        fax_number: `${faker.random.number({ min: 18035474180, max: 18035474980 })}`
    }
    } else {
        contactInfo = {
            title: `${faker.name.prefix()}TestTTitle`,
            first_name: `${faker.name.firstName()}TestName`,
            last_name: `${faker.name.lastName()}`,
            company: `${faker.company.bs()}`,
            location: `${faker.company.bs()}`,
            fax_number: `${faker.random.number({ min: 18035474180, max: 18035474980 })}`,
            phone_number: `${faker.random.number({ min: 18035474180, max: 18035474980 })}`,
            email_address: `${faker.internet.email()}`
        }
    }
    return contactInfo;
};

const updateContactBody = updateContactInfo()

module.exports = {
    createContactBody,
    generateContactInfo,
    updateContactBody,
    updateContactInfo
};