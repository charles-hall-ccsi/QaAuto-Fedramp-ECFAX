// utils:
const { expect, addContext } = require('../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../helpers/utils');
const { faker } = require('../../helpers/common_libs');

// APIs:
const AddressBookAPI = require('../../helpers/services/addressBook');
const { updateContactInfo } = require("../../helpers/data/randomContactGenerator");

const addressBookAPI = new AddressBookAPI();

// validation schemas:
const successSchema = require('../../schemas/updateContacts');
const errorsSchema = require('../../schemas/errors');

describe('PUT /contacts @addressbook ', async () => {
  const endpoint = 'PUT /addressbook/contacts/contact_id';

  context('should update a contact', async () => {
    let contactId;

    before('get contact ID', async () => {
      // create contact:
      contactId = await addressBookAPI.createContact();

      // extract contact id:
      contactId = contactId.body.results[0].contact.contact_id;
    });

    after('Remove contact', async () => {
      await addressBookAPI.deleteContact({ singleContactId: contactId });
    });

    it('C55788 > Update contact passing only required parameters @sanity', async function () {
      this.test.testRailIds = ['55788'];

      // GIVEN
      const payload = updateContactInfo({
        onlyRequiredParameters: true
      })

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.contact_id).to.equal(contactId);
      expect(response.body.first_name).to.equal(payload.first_name);
      expect(response.body.last_name).to.equal(payload.last_name);
      expect(response.body.fax_number).to.equal(payload.fax_number);
      expect(response.text).to.not.have.keys('location');
      expect(response.text).to.not.have.keys('title');
      expect(response.text).to.not.have.keys('company');
      expect(response.text).to.not.have.keys('phone_number');
      expect(response.text).to.not.have.keys('email_address');
    });

    it('C58316 > Validate passing all parameters @sanity', async function () {
      this.test.testRailIds = ['58316'];

      // GIVEN
      const payload = updateContactInfo({})

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.contact_id).to.equal(contactId);
      expect(response.body.first_name).to.equal(payload.first_name);
      expect(response.body.last_name).to.equal(payload.last_name);
      expect(response.body.fax_number).to.equal(payload.fax_number);
      expect(response.body.title).to.equal(payload.title);
      expect(response.body.company).to.equal(payload.company);
      expect(response.body.location).to.equal(payload.location);
      expect(response.body.phone_number).to.equal(payload.phone_number);
      expect(response.body.email_address).to.equal(payload.email_address);
    });

    it('C58315 > Validate Successful response with given Correlation id', async function () {
      this.test.testRailIds = ['58315'];

      // GIVEN
      const correlationID = faker.random.uuid()

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId ,
        headers: { 'x-correlation-id': correlationID }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a correct one`).equal(correlationID);
    });

    it('C58317 > Validate Successful response with transaction id provided', async function () {
      this.test.testRailIds = ['58317'];

      // GIVEN
      const transactionID = faker.random.uuid()

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        headers: { 'transaction-id': transactionID }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['transaction-id'], `Response header 'transaction-id' is not a correct one`).equal(transactionID);
    });

    it('C55790 > Validate Error response when contact id is invalid', async function () {
      this.test.testRailIds = ['55790'];

      // GIVEN
      const invalidContactId = `${faker.random.uuid()}bnvhj`
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: 'contact_id',
        developer_message: `contact_id value [${invalidContactId}] is invalid`,
        user_message: `contact_id value [${invalidContactId}] is invalid`
      }];

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: invalidContactId,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C55791 > Validate Error response when contact id is non-existing', async function () {
      this.test.testRailIds = ['55791'];

      // GIVEN
      const nonExistingContactId = faker.random.uuid()

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: nonExistingContactId,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(404);
      expect(response.response.text, 'Developer message is not correct').to.contain(`contactId ${nonExistingContactId} not found`);
      expect(response.response.text, 'User message is not correct').to.contain('Requested resource not found');
      expect(response.response.text, 'Error code is not correct').to.contain('RESOURCE_NOT_FOUND');
    });

    it('C55792 > Validate Error response when first name is missing in the body', async function () {
      this.test.testRailIds = ['55792'];

      // GIVEN
      const payload = updateContactInfo({
        onlyRequiredParameters: true
      })
      delete payload.first_name
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: 'first_name',
        developer_message: `Required parameter [first_name] is not present`,
        user_message: `Missing Required Parameter`
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C55793 > Validate Error response when last name is missing in the body', async function () {
      this.test.testRailIds = ['55793'];

      // GIVEN
      const payload = updateContactInfo({
        onlyRequiredParameters: true
      })
      delete payload.last_name
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: 'last_name',
        developer_message: `Required parameter [last_name] is not present`,
        user_message: `Missing Required Parameter`
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C55796 > Validate Error response when fax_number is missing in the body', async function () {
      this.test.testRailIds = ['55796'];

      // GIVEN
      const payload = updateContactInfo({
        onlyRequiredParameters: true
      })
      delete payload.fax_number
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: 'fax_number',
        developer_message: `Required parameter [fax_number] is not present`,
        user_message: `Missing Required Parameter`
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C57845 > Validate Error response when contact email format is invalid', async function () {
      this.test.testRailIds = ['57845'];

      // GIVEN
      const payload = updateContactInfo({})
      payload.email_address = 'invalidEmail'
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: 'email_address',
        developer_message: `email_address value [${payload.email_address}] is invalid`,
        user_message: `email_address value [${payload.email_address}] is invalid`
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C57846 > Validate Error response when fax number format is invalid (too short)', async function () {
      this.test.testRailIds = ['57846'];

      // GIVEN
      const payload = updateContactInfo({})
      payload.fax_number = '1234'
      const expectedError = [{
        error_code: 'INVALID_FAX_NUMBER',
        developer_message: `Invalid characters present in [fax_number] field - [${payload.fax_number}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`,
        user_message: `Invalid characters present in [fax_number] field - [${payload.fax_number}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C57847 > Validate Error response when fax number has special characters', async function () {
      this.test.testRailIds = ['57847'];

      // GIVEN
      const payload = updateContactInfo({})
      payload.fax_number = '#12345678'
      const expectedError = [{
        error_code: 'INVALID_FAX_NUMBER',
        developer_message: `Invalid characters present in [fax_number] field - [${payload.fax_number}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`,
        user_message: `Invalid characters present in [fax_number] field - [${payload.fax_number}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C57849 > Validate Error response when contact phone number format is invalid (too short)', async function () {
      this.test.testRailIds = ['57849'];

      // GIVEN
      const payload = updateContactInfo({})
      payload.phone_number = '1234'
      const expectedError = [{
        error_code: 'INVALID_FAX_NUMBER',
        developer_message: `Invalid characters present in [phone_number] field - [${payload.phone_number}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`,
        user_message: `Invalid characters present in [phone_number] field - [${payload.phone_number}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C57850 >  Validate Error response when contact phone number has special characters', async function () {
      this.test.testRailIds = ['57850'];

      // GIVEN
      const payload = updateContactInfo({})
      payload.phone_number = '#12345678'
      const expectedError = [{
        error_code: 'INVALID_FAX_NUMBER',
        developer_message: `Invalid characters present in [phone_number] field - [${payload.phone_number}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`,
        user_message: `Invalid characters present in [phone_number] field - [${payload.phone_number}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C58314 > Validate error response passing invalid token', async function () {
      this.test.testRailIds = ['58314'];

      // GIVEN
      const dummyAuthHeader = { Authorization: `Bearer invalidToken` };
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: 'Authentication token is missing or invalid.'
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        authorized: false,
        accessToken: dummyAuthHeader,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(401);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C57851 > Validate error response not passing SSO token', async function () {
      this.test.testRailIds = ['57851'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: 'Authentication token is missing or invalid.'
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        authorized: false,
        accessToken: '',
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(401);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C57852 > Validate Success response when same contact exist in Address book', async function () {
      this.test.testRailIds = ['57852'];

      // GIVEN
      const reponseCreateContact = await addressBookAPI.createContact({})

      expect(reponseCreateContact.status, 'Response status code is incorrect').to.equal(200);
      const firstName = reponseCreateContact.body.results[0].contact.first_name;
      const lastName = reponseCreateContact.body.results[0].contact.last_name;
      const faxNumber = reponseCreateContact.body.results[0].contact.fax_number;

      const expectedError = [{
        error_code: 'NO_UPDATED_IT_IS_DUPLICATED',
        developer_message: `Contact could not be updated, unique fields combination is duplicated`,
        user_message: `Contact could not be updated, unique fields combination is duplicated`
      }]


      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload: {
          first_name: firstName,
          last_name: lastName,
          fax_number: faxNumber
        },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    // todo: change test cases
    it('C55794 > Validate error response passing empty first name', async function () {
      this.test.testRailIds = ['55794'];

      // GIVEN
      const payload = updateContactInfo({
        onlyRequiredParameters: true
      })
      payload.first_name = ''
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: 'first_name',
        developer_message: `Required parameter [first_name] is not present`,
        user_message: `Missing Required Parameter`
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C55795 > Validate error response passing empty last name', async function () {
      this.test.testRailIds = ['55795'];

      // GIVEN
      const payload = updateContactInfo({
        onlyRequiredParameters: true
      })
      payload.last_name = ''
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: 'last_name',
        developer_message: `Required parameter [last_name] is not present`,
        user_message: `Missing Required Parameter`
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C55797 > Validate error response passing empty fax number', async function () {
      this.test.testRailIds = ['55797'];

      // GIVEN
      const payload = updateContactInfo({
        onlyRequiredParameters: true
      })
      payload.fax_number = ''
      const expectedError = [{
        error_code: 'MISSING_VALUE',
        element_name: 'fax_number',
        developer_message: `Required parameter [fax_number] is not present`,
        user_message: `Missing Required Parameter`
      }]

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it('C55798 > Validate Successful response when contact last name has special character', async function () {
      this.test.testRailIds = ['55798'];

      // GIVEN
      const payload = updateContactInfo({
        onlyRequiredParameters: false
      })
      payload.last_name = 'Last-Name'

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.contact_id).to.equal(contactId);
      expect(response.body.first_name).to.equal(payload.first_name);
      expect(response.body.last_name).to.equal(payload.last_name);
      expect(response.body.fax_number).to.equal(payload.fax_number);
      expect(response.body.title).to.equal(payload.title);
      expect(response.body.company).to.equal(payload.company);
      expect(response.body.location).to.equal(payload.location);
      expect(response.body.phone_number).to.equal(payload.phone_number);
      expect(response.body.email_address).to.equal(payload.email_address);
    });

    it('C57848 > Validate Successful response when contact first name has special character', async function () {
      this.test.testRailIds = ['57848'];

      // GIVEN
      const payload = updateContactInfo({
        onlyRequiredParameters: false
      })
      payload.first_name = `First-Name'`

      // WHEN
      const response = await addressBookAPI.updateContact({
        singleContactId: contactId,
        payload
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(successSchema);
      expect(response.body.contact_id).to.equal(contactId);
      expect(response.body.first_name).to.equal(payload.first_name);
      expect(response.body.last_name).to.equal(payload.last_name);
      expect(response.body.fax_number).to.equal(payload.fax_number);
      expect(response.body.title).to.equal(payload.title);
      expect(response.body.company).to.equal(payload.company);
      expect(response.body.location).to.equal(payload.location);
      expect(response.body.phone_number).to.equal(payload.phone_number);
      expect(response.body.email_address).to.equal(payload.email_address);
    });
  });
});