// utils:
const { expect, addContext, faker, config } = require('../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../helpers/utils');

// APIs:
const AddressBookAPI = require('../../helpers/services/addressBook');

const addressBookAPI = new AddressBookAPI();

// validation schemas:
const errorsSchema = require('../../schemas/errors');

const URL = config.get('apis.enterprise_api.baseUrl');

describe('DELETE /addressbook @addressbook', async () => {
  const endpoint = 'DELETE /addressbook/{addressbook-id}';

  context('need valid address book id', async () => {
    let contactId;
    let addressBookId

    beforeEach('get address Book Id', async () => {
      // create contact:
      const contact = await addressBookAPI.createContact();
      // extract contact id:
      contactId = contact.body.results[0].contact.contact_id;
      // extract addressbook id:
      addressBookId = contact.body.addressbook_id;
    });

    it('C96603 > should delete Address Book @sanity', async function() {
      this.test.testRailIds = ['96603'];

      // WHEN
      const response = await addressBookAPI.deleteAddressBook({
        addressBookId
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(204);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

      const responseGetContact = await addressBookAPI.getContact({})

      expect(responseGetContact.status, 'Response status code is incorrect').to.equal(200);
      expect(responseGetContact.body.addressbook_id).to.equal(null);
      expect(responseGetContact.body.contacts).to.have.length(0);
      expect(responseGetContact.body.paging.number_of_elements).to.equal(0);

      const responseGetContactById = await addressBookAPI.getContactId({
        singleContactId: contactId,
        allowErrors: true
      })

      expect(responseGetContactById.status, 'Response status code is incorrect').to.equal(404);
      expect(responseGetContactById.response.text, 'error_code in response is incorrect').to.contain('RESOURCE_NOT_FOUND');
      expect(responseGetContactById.response.text, `developer_message in response is incorrect`).to.contain(`contactId ${contactId} not found`);
      expect(responseGetContactById.response.text, `user_message in response is incorrect`).to.contain('Requested resource not found');
    });

    it('C61498 > should delete empty Address Book', async function() {
      this.test.testRailIds = ['61498'];

      // WHEN
      await addressBookAPI.deleteContact({
        singleContactId: contactId
      });

      const response = await addressBookAPI.deleteAddressBook({
        addressBookId
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(204);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

      const responseGetContact = await addressBookAPI.getContact({})

      expect(responseGetContact.status, 'Response status code is incorrect').to.equal(200);
      expect(responseGetContact.body.addressbook_id).to.equal(null);
      expect(responseGetContact.body.contacts).to.have.length(0);
      expect(responseGetContact.body.paging.number_of_elements).to.equal(0);

      const responseGetContactById = await addressBookAPI.getContactId({
        singleContactId: contactId,
        allowErrors: true
      })

      expect(responseGetContactById.status, 'Response status code is incorrect').to.equal(404);
      expect(responseGetContactById.response.text, 'error_code in response is incorrect').to.contain('RESOURCE_NOT_FOUND');
      expect(responseGetContactById.response.text, `developer_message in response is incorrect`).to.contain(`contactId ${contactId} not found`);
      expect(responseGetContactById.response.text, `user_message in response is incorrect`).to.contain('Requested resource not found');
    });
  })

  context('do not need valid address book id', async () => {
    it(' C58366 > should return error message for invalid address book id', async function() {
      this.test.testRailIds = ['58366'];

      // GIVEN
      const invalidAddressBookId = 'invalid'
      const expectedError = [{
        error_code: 'INVALID_VALUE',
        element_name: 'address_book_id',
        developer_message: `address_book_id value [${invalidAddressBookId}] is invalid`,
        user_message: `address_book_id value [${invalidAddressBookId}] is invalid`
      }];

      // WHEN
      const response = await addressBookAPI.deleteAddressBook({
        addressBookId: invalidAddressBookId,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.headers, 'Headers contain do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it(' C58458 > should return error message for non-existing address book id', async function() {
      this.test.testRailIds = ['58458'];

      // GIVEN
      const nonExistingAddressBookId = faker.random.uuid()
      const expectedError = [{
        error_code: 'RESOURCE_NOT_FOUND',
        element_name: 'addressbook_id',
        developer_message: `addressbook_id ${nonExistingAddressBookId} not found`,
        user_message: `Requested resource not found.`
      }];

      // WHEN
      const response = await addressBookAPI.deleteAddressBook({
        addressBookId: nonExistingAddressBookId,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response.status, 'Response status code is incorrect').to.equal(404);
      expect(response.response.headers, 'Headers contain do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it(' C58457 > should return error message if not passing address book id', async function() {
      this.test.testRailIds = ['58457'];

      // GIVEN
      const expectedError = [{
        error_code: 'UNEXPECTED_ERROR',
        developer_message: `Unexpected exception has occured: No static resource addressbook for request '/addressbook'.`,
        user_message: `Unexpected exception has occured: No static resource addressbook for request '/addressbook'.`
      }];

      // WHEN
      const response = await addressBookAPI.deleteAddressBook({
        urlPath: `${URL  }/addressbook/`,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response.status, 'Response status code is incorrect').to.equal(404);
      expect(response.response.headers, 'Headers contain do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();      
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it(' C61494 > should return error message for passing invalid token', async function() {
      this.test.testRailIds = ['61494'];

      // GIVEN
      const addressBookId = faker.random.uuid()
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: `Authentication token is missing or invalid.`
      }];

      // WHEN
      const response = await addressBookAPI.deleteAddressBook({
        addressBookId,
        accessToken: { Authorization: `Bearer invalid` },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response.status, 'Response status code is incorrect').to.equal(401);
      expect(response.response.headers, 'Headers contain do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });

    it(' C61477 > should return error message for not passing token', async function() {
      this.test.testRailIds = ['61477'];

      // GIVEN
      const addressBookId = faker.random.uuid()
      const expectedError = [{
        error_code: 'UNAUTHORIZED',
        developer_message: 'null',
        user_message: `Authentication token is missing or invalid.`
      }];

      // WHEN
      const response = await addressBookAPI.deleteAddressBook({
        addressBookId,
        accessToken: {},
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;

      expect(response.status, 'Response status code is incorrect').to.equal(401);
      expect(response.response.headers, 'Headers contain do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id']).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(errorsSchema);
      expect(response.response.body.errors).to.deep.equal(expectedError);
    });
  })
})