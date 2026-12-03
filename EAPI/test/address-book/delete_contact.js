// utils:
const { expect, addContext, faker } = require('../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../helpers/utils');

// APIs:
const AddressBookAPI = require('../../helpers/services/addressBook');

const addressBookAPI = new AddressBookAPI();

describe('DELETE /contacts @addressbook', async () => {
  const endpoint = 'DELETE /addressbook/contacts/contact-id';

  context('should delete contact (positive cases)', async () => {
    let contactId;

    beforeEach('get contact ID', async () => {
      // create contact:
      const contact = await addressBookAPI.createContact();

      // extract contact id:
      contactId = contact.body.results[0].contact.contact_id;
    });

    it(' C55799 > Delete a contact @sanity', async function () {
      this.test.testRailIds = ['55799'];

      // WHEN
      const response = await addressBookAPI.deleteContact({
        singleContactId: contactId
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(204);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

      const responseGetContact = await addressBookAPI.getContactId({
        singleContactId: contactId,
        allowErrors: true
      })

      expect(responseGetContact.status, 'Response status code is incorrect').to.equal(404);
      expect(responseGetContact.response.text, 'error_code in response is incorrect').to.contain('RESOURCE_NOT_FOUND');
      expect(responseGetContact.response.text, `developer_message in response is incorrect`).to.contain(`contactId ${contactId} not found`);
      expect(responseGetContact.response.text, `user_message in response is incorrect`).to.contain('Requested resource not found');
    });

    it(' C56409 > Validate contact is deleted and address book still exist (only one contact was in address book before deleting)', async function () {
      this.test.testRailIds = ['56409'];

      // WHEN
      const response = await addressBookAPI.deleteContact({ singleContactId: contactId });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(204);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();

      const responseAddressBook = await addressBookAPI.getContactCount({});
      expect(responseAddressBook.status, 'Response status code is incorrect').to.equal(200);
      expect(responseAddressBook.body, 'Response  do not contain addressbook_id').to.contain.keys('addressbook_id');
      expect(responseAddressBook.body.addressbook_id, `addressbook_id is not a uuid`).to.be.a.uuid();
      expect(responseAddressBook.body.contacts_count).to.equal(0);
    });

    it(' C55800 > Validate Error response when token is invalid and contact Id are valid', async function () {
      this.test.testRailIds = ['55800'];

      // WHEN
      const token = "2322322dadaa";
      const dummyAuthHeader = { Authorization: `Bearer ${token}` };
      const response = await addressBookAPI.deleteContact({ singleContactId: contactId, accessToken: dummyAuthHeader, allowErrors: true });

      await addressBookAPI.deleteContact({ singleContactId: contactId });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(401);
      expect(response.response.text, 'error_code in response is incorrect').to.contain('UNAUTHORIZED');
      expect(response.response.text, `developer_message in response is incorrect`).to.contain('null');
      expect(response.response.text, `user_message in response is incorrect`).to.contain('Authentication token is missing or invalid');
    });

    it(' C55801 > Validate Error response when contact Id is already deleted', async function () {
      this.test.testRailIds = ['55801'];

      // WHEN
     await addressBookAPI.deleteContact({
        singleContactId: contactId
      });

      const response = await addressBookAPI.deleteContact({
        singleContactId: contactId,
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(404);
      expect(response.response.text, 'error_code in response is incorrect').to.contain('RESOURCE_NOT_FOUND');
      expect(response.response.text, `developer_message in response is incorrect`).to.contain(`contactId ${contactId} not found`);
      expect(response.response.text, `user_message in response is incorrect`).to.contain('Requested resource not found');
    });

    it(' C58318 > Validate Successful response with auto generated Correlation id', async function () {
      this.test.testRailIds = ['58318'];

      // WHEN
      const response = await addressBookAPI.deleteContact({ singleContactId: contactId });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(204);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
    });

    it(' C58320 > Validate Successful response with no transaction id', async function () {
      this.test.testRailIds = ['58320'];

      // WHEN
      const response = await addressBookAPI.deleteContact({ singleContactId: contactId });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(204);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers).to.contain.keys('transaction-id');
      expect(response.headers).to.not.contain.keys('transaction_id');
    });

    it(' C58319 > Validate Successful response with given Correlation id', async function () {
      this.test.testRailIds = ['58319'];

      // GIVEN
      const correlationId = faker.random.uuid()

      // WHEN
      const response = await addressBookAPI.deleteContact({ singleContactId: contactId, headers: {'x-correlation-id': correlationId } });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(204);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'],'Response headers contains wrong x-correlation-id value').equal( correlationId);
    });

    it(' C58321 > Validate Successful response with transaction id provided', async function () {
      this.test.testRailIds = ['58321'];

      // GIVEN
      const transactionId = faker.random.uuid()

      // WHEN
      const response = await addressBookAPI.deleteContact({ singleContactId: contactId,headers:{'transaction-id': transactionId } });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(204);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['transaction-id'], `Response header transaction-id is not expected one`).equal(transactionId);
    });
  });

  context('should NOT delete contact (negative cases)', async () => {
    it(' C55801 > Validate Error response when contact Id is invalid', async function () {
      this.test.testRailIds = ['55801'];

      // WHEN
      const invalidContactId = "bce688d5-1e58-4e69-96fa-b80ea71c80fe";
      const response = await addressBookAPI.deleteContact({ singleContactId: invalidContactId, allowErrors: true });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(404);
      expect(response.response.text, 'error_code in response is incorrect').to.contain('RESOURCE_NOT_FOUND');
      expect(response.response.text, `developer_message in response is incorrect`).to.contain(`contactId ${invalidContactId} not found`);
      expect(response.response.text, `user_message in response is incorrect`).to.contain('Requested resource not found');
    });
  })
});