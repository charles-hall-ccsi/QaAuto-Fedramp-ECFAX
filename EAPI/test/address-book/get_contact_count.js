// utils:
const { expect, addContext, faker } = require('../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../helpers/utils');

// APIs:
const AddressBookAPI = require('../../helpers/services/addressBook');

const addressBookAPI = new AddressBookAPI();

describe('GET /contacts/count @addressbook', async () => {
  const endpoint = 'GET /addressbook/contacts/count';

  context('should get contacts count', async () => {
    let contactId;
    let generatedContactId;
    let addressBookId

    before('get contact ID', async () => {

      // create contact:
      contactId = await addressBookAPI.createContact();

      // extract contact id:
      generatedContactId = contactId.body.results[0].contact.contact_id;

      // extract contact id:
      addressBookId = contactId.body.addressbook_id;
    });

    after('Remove the contact ', async () => {
      await addressBookAPI.deleteAddressBook({
        addressBookId
      });
    });

    it(' C55803 > Validate Successful response with valid token @sanity', async function () {
      this.test.testRailIds = ['55803'];

      // WHEN
      const response = await addressBookAPI.getContactCount();

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body, 'Response  do not contain addressbook_id').to.contain.keys('addressbook_id');
      expect(response.body.addressbook_id, `addressbook_id is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.contain.keys('contacts_count');
      expect(response.body.contacts_count).to.be.greaterThan(0);
    });

    it(' C55804 > Validate Successful response when token is valid and having no contacts ', async function () {
      this.test.testRailIds = ['55804'];

      // WHEN
      await addressBookAPI.deleteContact({ singleContactId: generatedContactId });
      const response = await addressBookAPI.getContactCount();

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body, 'Response  do not contain addressbook_id').to.contain.keys('addressbook_id');
      expect(response.body.addressbook_id, `addressbook_id is not a uuid`).to.be.a.uuid();
      expect(response.body.contacts_count, 'Response body contacts_count is not as expected').to.equal(0);
    });

    it(' C55805 > Validate Error response when token is invalid', async function () {
      this.test.testRailIds = ['55805'];

      // WHEN
      const dummyAuthHeader = { Authorization: `Bearer invalidToken` };
      const response = await addressBookAPI.getContactCount({ accessToken: dummyAuthHeader,allowErrors:true });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(401);
      expect(response.response.text, 'error_code in response is incorrect').to.contain('UNAUTHORIZED');
      expect(response.response.text, `developer_message in response is incorrect`).to.contain('null');
      expect(response.response.text, `user_message in response is incorrect`).to.contain('Authentication token is missing or invalid');
    });

    it(' C58331 > Validate Successful response with auto generated Correlation id	', async function () {
      this.test.testRailIds = ['58331'];

      // WHEN
      const response = await addressBookAPI.getContactCount();

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body, 'Response  do not contain addressbook_id').to.contain.keys('addressbook_id');
      expect(response.body.addressbook_id, `addressbook_id is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.contain.keys('contacts_count');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
    });

    it(' C58333 > Validate Successful response with no transaction id	', async function () {
      this.test.testRailIds = ['58333'];

      // WHEN
      const response = await addressBookAPI.getContactCount();

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body, 'Response  do not contain addressbook_id').to.contain.keys('addressbook_id');
      expect(response.body.addressbook_id, `addressbook_id is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.contain.keys('contacts_count');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers).to.contain.keys('transaction-id');
      expect(response.headers).to.not.contain.keys('transaction_id');
    });

    it(' C58332 > Validate Successful response with given Correlation id', async function () {
      this.test.testRailIds = ['58332'];

      // GIVEN
      const correlationId = faker.random.uuid()

      // WHEN
      const response = await addressBookAPI.getContactCount({headers:{'x-correlation-id': correlationId}});

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body, 'Response  do not contain addressbook_id').to.contain.keys('addressbook_id');
      expect(response.body.addressbook_id, `addressbook_id is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.contain.keys('contacts_count');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'],'Response headers contains wrong x-correlation-id value').equal(correlationId);
    });

    it(' C58334 > Validate Successful response with transaction id provided', async function () {
      this.test.testRailIds = ['58334'];

      // GIVEN
      const transactionId = faker.random.uuid()

      // WHEN
      const response = await addressBookAPI.getContactCount({headers:{'transaction-id': transactionId}});

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body, 'Response  do not contain addressbook_id').to.contain.keys('addressbook_id');
      expect(response.body.addressbook_id, `addressbook_id is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.contain.keys('contacts_count');
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['transaction-id'], `Response header transaction-id is not expected one`).equal(transactionId);
    });
  });
});