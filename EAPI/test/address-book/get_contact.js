// utils:
const { expect, addContext, faker, config } = require('../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../helpers/utils');

// APIs:
const AddressBookAPI = require('../../helpers/services/addressBook');

const addressBookAPI = new AddressBookAPI();

// validation schemas:
const getContactsSchema = require('../../schemas/getContacts');
const getContactByIDSchema = require('../../schemas/getContact');

const endpoint = 'GET /addressbook/contacts';

const DEFAULT_PAGE_SIZE = config.get('account_details.default_page_size');

describe('GET /contacts  @addressbook', async () => {
  let contactId;
  let addressBookId

  before('get contact ID', async () => {
      // crate contact:
      const contact = await addressBookAPI.createContact();

      // extract contact id:
      contactId = contact.body.results[0].contact.contact_id;

      // extract addressbook id:
      addressBookId = contact.body.addressbook_id;
  });

  after('Remove AddressBook ', async () => {
      await addressBookAPI.deleteAddressBook({ addressBookId });
    });

  it(' C55807 > Get Contacts @sanity', async function () {
      this.test.testRailIds = ['55807'];

      // WHEN
      const response = await addressBookAPI.getContact();

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(getContactsSchema);
      expect(response.body.paging.number_of_elements).to.be.greaterThan(0);
      expect(response.body.paging.page_size).to.equal(Number(DEFAULT_PAGE_SIZE));
      expect(response.body.paging.number_of_elements).lessThan(Number(DEFAULT_PAGE_SIZE+1));
    });

  it(' C55826 > Get Contacts by Contact ID @sanity', async function () {
      this.test.testRailIds = ['55826'];

      // WHEN
      const response = await addressBookAPI.getContactId({
        singleContactId: contactId
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body.contact_id).to.equal(contactId);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(getContactByIDSchema);
    });

  context('Get Contacts > Search Criteria tests (query parameters)', () => {
    it('C55809 > should return only contacts with specified first name @sanity', async function () {
      this.test.testRailIds = ['55809'];

      // WHEN
      const createResp = await addressBookAPI.createContact({});
      const secondContactId = createResp.body.results[0].contact.contact_id;
      const firstName = createResp.body.results[0].contact.first_name;

      const response = await addressBookAPI.getContact({
        parameters: { first_name: firstName }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.text.contacts[0].contact_id, 'Response do not contain the contact id').to.equal(secondContactId);
      expect(response.text.contacts[0].first_name, 'first_name is not matching').to.equal(firstName);
      expect(response.text.paging.current_page, 'current_page parameter in response is incorrect').to.equal(1);
      expect(response.text.paging.number_of_elements, 'number_of_elements parameter in response is incorrect').to.equal(1);
    });

    it('C55810 > should return only contacts with specified last name @sanity', async function () {
      this.test.testRailIds = ['55810'];

      // WHEN
      const createResp = await addressBookAPI.createContact();
      const secondContactId = createResp.body.results[0].contact.contact_id;
      const lastName = createResp.body.results[0].contact.last_name;
      const response = await addressBookAPI.getContact({
        parameters: { last_name: lastName }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.text.contacts[0].contact_id, 'Response do not contain the contact id').to.equal(secondContactId);
      expect(response.text.contacts[0].last_name, 'last_name is not matching').to.equal(lastName);
      expect(response.text.paging.current_page, 'current_page parameter in response is incorrect').to.equal(1);
    });

    it('C55811 > should return only contacts with specified fax number @sanity', async function () {
      this.test.testRailIds = ['55811'];

      // WHEN
      const createResp = await addressBookAPI.createContact();
      const secondContactId = createResp.body.results[0].contact.contact_id;
      const faxNum = createResp.body.results[0].contact.fax_number;
      const response = await addressBookAPI.getContact({
        parameters: { fax_number: faxNum }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.text.contacts[0].contact_id, 'Response do not contain the contact id').to.equal(secondContactId);
      expect(response.text.contacts[0].fax_number, 'fax_number is not matching').to.equal(faxNum);
      expect(response.text.paging.current_page, 'current_page parameter in response is incorrect').to.equal(1);
    });

    it('C55823 > Validate Successful response when first name is case insensitive in query param', async function () {
      this.test.testRailIds = ['55823'];

      // GIVEN
      const createResp = await addressBookAPI.createContact();
      const secondContactId = createResp.body.results[0].contact.contact_id;
      const firstName = createResp.body.results[0].contact.first_name;

      // WHEN
      const response = await addressBookAPI.getContact({
        parameters: { first_name: firstName.toUpperCase() }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body.contacts[0].first_name, 'first_name is not correct').to.equal(firstName);
      expect(response.body.contacts[0].contact_id, 'contact_id is not correct').to.equal(secondContactId);

    });

    it('C55824 Get Contacts >  Validate Successful response when last name is case insensitive in query param', async function () {
      this.test.testRailIds = ['55824'];

      // WHEN
      const createResp = await addressBookAPI.createContact();
      const secondContactId = createResp.body.results[0].contact.contact_id;
      const lastName = createResp.body.results[0].contact.last_name;
      const response = await addressBookAPI.getContact({
        parameters: { last_name: lastName.toUpperCase() }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body.contacts[0].last_name, 'first_name is not correct').to.equal(lastName);
      expect(response.body.contacts[0].contact_id, 'contact_id is not correct').to.equal(secondContactId);
    });

    // TODO: add validation
    it('C55812 > Validate Successful response when page number is passed in query param', async function () {
      this.test.testRailIds = ['55812'];

      // GIVEN
      const pageNumber = 2

      // WHEN
      const response = await addressBookAPI.getContact({
        parameters: { page_number: pageNumber }
    });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body.paging.current_page, 'current_page is not correct').to.equal(pageNumber);
    });

    it('C55813 > Validate Successful response when page size is passed in query param (less than default page size value)', async function () {
      this.test.testRailIds = ['55813'];

      // GIVEN
      const pageSize = faker.random.number({ min: 1, max: 99 })

      // WHEN
      const response = await addressBookAPI.getContact({
        parameters: { page_size: pageSize }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body.paging.page_size, 'page_size is not correct').to.equal(pageSize);
      expect(response.body.paging.number_of_elements).lessThan(pageSize+1);
      expect(response.body.paging.page_size).lessThan(pageSize+1);
    });

    it('C55813 > Validate Successful response when page size is passed in query param (more than default page size value)', async function () {
      this.test.testRailIds = ['55813'];

      // GIVEN
      const pageSize = faker.random.number({ min: 101, max: 500 })

      // WHEN
      const response = await addressBookAPI.getContact({
        parameters: { page_size: pageSize }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body.paging.page_size, 'page_size is not correct').to.equal(pageSize);
      expect(response.body.paging.number_of_elements).lessThan(pageSize+1);
      expect(response.body.paging.page_size).lessThan(pageSize+1);
    });

    it('C55814 > Validate Successful response when single sort_criteria is passed in query param', async function () {
      this.test.testRailIds = ['55814'];

      // WHEN
      const responseNotSorted = await addressBookAPI.getContact({});
      const arraySorted = []
      responseNotSorted.body.contacts.forEach(contact => arraySorted.push(contact.first_name))
      arraySorted.sort()

      const responseSorted = await addressBookAPI.getContact({
        parameters: {
          sort_criteria: 'first_name',
          sort_order: 'ASC'
        }
      });
      const arrayWithSortCriteria = []
      responseSorted.body.contacts.forEach(contact => arrayWithSortCriteria.push(contact.first_name))

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseSorted) });
      this.test.response = responseSorted;
      expect(responseSorted.status, 'Response status code is incorrect').to.equal(200);
      expect(arraySorted).to.deep.equal(arrayWithSortCriteria)
    });

    it('C55815 > Validate Successful response when multiple sort_criteria is passed in query param', async function () {
      this.test.testRailIds = ['55815'];

      // WHEN
      const responseSorted = await addressBookAPI.getContact({
        parameters: {
          sort_criteria: 'first_name,fax_number',
          sort_order: 'ASC'
        }
      });
      const arrayWithSortCriteria = []
      responseSorted.body.contacts.forEach(contact => arrayWithSortCriteria.push(contact.first_name))

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(responseSorted) });
      this.test.response = responseSorted;
      expect(responseSorted.status, 'Response status code is incorrect').to.equal(200);
    });

    it('C55820 > should NOT return any contact when invalid last name is passed in query param', async function () {
      this.test.testRailIds = ['55820'];

      // GIVEN
      const invalidLastName = 'wrongLastName';

      // WHEN
      const response = await addressBookAPI.getContact({
        parameters: { last_name: invalidLastName }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body.addressbook_id, 'addressbookId is not correct').to.equal(addressBookId);
      expect(response.text.paging.number_of_elements, 'number_of_elements is not correct').to.equal(0);
    });

    it('C55821 > should NOT return any contact when invalid first name is passed in query param', async function () {
      this.test.testRailIds = ['55821'];

      // GIVEN
      const invalidFirstName = 'wrongFirstName';

      // WHEN
      const response = await addressBookAPI.getContact({
        parameters: { first_name: invalidFirstName }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body.addressbook_id, 'addressbookId is not correct').to.equal(addressBookId);
      expect(response.text.paging.number_of_elements, 'number_of_elements is not correct').to.equal(0);
    });

    it('C55816 > Validate Error response when invalid sort_criteria is passed in query param', async function () {
      this.test.testRailIds = ['55815'];

      // GIVEN
      const sort_criteria = 'first_name||last_name';

      // WHEN
      const response = await addressBookAPI.getContact({
        parameters: { sort_criteria },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.text, 'error_code is not correct order').to.contain('INVALID_VALUE');
      expect(response.response.text, 'developer_message is not correct order').to.contain('sort_criteria must be one of [first_name,last_name,fax_number,company,location,phone_number,email_address]');
      expect(response.response.text, 'user_message is not correct order').to.contain('Not one of the permitted values');
    });

    it('C55819 > should NOT return any contact when invalid fax number is passed in query param', async function () {
      this.test.testRailIds = ['55819'];

      // GIVEN
      const invalidFaxNum = '1211111122112';

      // WHEN
      const response = await addressBookAPI.getContact({
        parameters: { fax_number: invalidFaxNum }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.body.addressbook_id, 'addressbookId is not correct').to.equal(addressBookId);
      expect(response.text.paging.number_of_elements, 'number_of_elements is not correct').to.equal(0);
    });

    it('C55816 Get Contacts >  Validate Error response when invalid sort_criteria is passed in query param', async function () {
      this.test.testRailIds = ['55816'];

      // WHEN
      const invalidSortVal = 'test';
      const response = await addressBookAPI.getContact({
        parameters: { sort_criteria: invalidSortVal },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.text, 'error_code is not correct').to.contain("INVALID_VALUE");
      expect(response.response.text, 'developer_msg is not correct').to.contain("sort_criteria must be one of [first_name,last_name,fax_number,company,location,phone_number,email_address]");
      expect(response.response.text, 'user_msg is not correct').to.contain("Not one of the permitted values");
    });

    it('C55817 Get Contacts >  Validate Error response when invalid page number is passed in query param', async function () {
      this.test.testRailIds = ['55817'];

      // WHEN
      const invalidPageNum = -1;
      const response = await addressBookAPI.getContact({
        parameters: { page_number: invalidPageNum },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.text, 'error_code is not correct').to.contain("INVALID_VALUE");
      expect(response.response.text, 'developer_msg is not correct').to.contain(`page_number value [${invalidPageNum}] is invalid`);
      expect(response.response.text, 'user_msg is not correct').to.contain(`page_number value [${invalidPageNum}] is invalid`);
    });

    it('C55818 Get Contacts >  Validate Error response when invalid page size is passed in query param', async function () {
      this.test.testRailIds = ['55818'];

      // WHEN
      const invalidPageSize = -1;
      const response = await addressBookAPI.getContact({
        parameters: { page_size: invalidPageSize },
        allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.text, 'error_code is not correct').to.contain("INVALID_VALUE");
      expect(response.response.text, 'developer_msg is not correct').to.contain(`page_size value [${invalidPageSize}] is invalid`);
      expect(response.response.text, 'user_msg is not correct').to.contain(`page_size value [${invalidPageSize}] is invalid`);
    });
  })

    it(' C55828 > Get Contacts by Contact ID > Validate Error response when contact id is invalid', async function () {
      this.test.testRailIds = ['55828'];

      // WHEN
      const invalidContactId = '54776f27-65b6-11ed-947d-4ff55be899d3';
      const response = await addressBookAPI.getContactId({ singleContactId: invalidContactId, allowErrors: true });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(404);
      expect(response.response.text, 'error_code in response is incorrect').to.contain('RESOURCE_NOT_FOUND');
      expect(response.response.text, `developer_message in response is incorrect`).to.contain(`contactId ${invalidContactId} not found`);
      expect(response.response.text, `user_message in response is incorrect`).to.contain('Requested resource not found');
    });

    it(' C55829 > Get Contacts by Contact ID> Validate Error response when contact id is associated to different user', async function () {
      this.test.testRailIds = ['55829'];

      // WHEN
      const differentContactId = '51776f27-65b6-11ed-947d-4ff55be899d3';
      const response = await addressBookAPI.getContactId({ singleContactId: differentContactId, allowErrors: true });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(404);
      expect(response.response.text, 'error_code in response is incorrect').to.contain('RESOURCE_NOT_FOUND');
      expect(response.response.text, `developer_message in response is incorrect`).to.contain('contactId 51776f27-65b6-11ed-947d-4ff55be899d3 not found');
      expect(response.response.text, `user_message in response is incorrect`).to.contain('Requested resource not found');
    });

    it(' C55830 > Get Contacts by Contact ID> Validate Error response when token is invalid', async function () {
      this.test.testRailIds = ['55830'];

      // WHEN
      const token = "2322322dadaa";
      const dummyAuthHeader = { Authorization: `Bearer ${token}` };
      const response = await addressBookAPI.getContactId({ singleContactId: contactId,accessToken:dummyAuthHeader,allowErrors:true });
      
      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(401);
      expect(response.response.text, 'error_code in response is incorrect').to.contain('UNAUTHORIZED');
      expect(response.response.text, `developer_message in response is incorrect`).to.contain('null');
      expect(response.response.text, `user_message in response is incorrect`).to.contain('Authentication token is missing or invalid');
    });

    it('C58326 > Get Contacts by Contact ID > Validate Successful response with auto generated Correlation id', async function () {
      this.test.testRailIds = ['58326'];

      // WHEN
      const response = await addressBookAPI.getContactId({ singleContactId: contactId });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
    });

    it('C58328 > Get Contacts by Contact ID > Validate Successful response with no transaction id	', async function () {
      this.test.testRailIds = ['58328'];

      // WHEN
      const response = await addressBookAPI.getContactId({ singleContactId: contactId });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.headers).to.contain.keys('transaction-id');
      expect(response.headers).to.not.contain.keys('transaction_id');
    });

    it('C58327 > Get Contacts by Contact ID > Validate Successful response with given Correlation id', async function () {
      this.test.testRailIds = ['58327'];

      // WHEN
      const response = await addressBookAPI.getContactId({ singleContactId: contactId,headers:{'x-correlation-id':'3ab150c4-4c37-11ed-a102-21c1cc356d99'} });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.headers['x-correlation-id'],'Response headers contains wrong x-correlation-id value').equal('3ab150c4-4c37-11ed-a102-21c1cc356d99');
    });

    it(' C58329 > Get Contacts by Contact ID > Validate Successful response with transaction id provided', async function () {
      this.test.testRailIds = ['58329'];

      // GIVEN
      const transactionId = faker.random.uuid();

      // WHEN
      const response = await addressBookAPI.getContactId({ singleContactId: contactId,headers:{'transaction-id': transactionId} });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.headers['transaction-id'], `Response header transaction-id is not expected one`).equal(transactionId);
    });

    it(' C55808 > Get Contacts > Validate Successful response when principal id is valid and address having multiple contacts @sanity', async function () {
      this.test.testRailIds = ['55808'];

      // GIVEN
      const createResp = await addressBookAPI.createContact();
      const secondContactId = createResp.body.results[0].contact.contact_id;

      // WHEN
      const response = await addressBookAPI.getContact();
      await addressBookAPI.deleteContact({ singleContactId: secondContactId });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.text.paging.current_page, 'current_page parameter in response is incorrect').to.equal(1);
      expect(response.text.paging.number_of_elements, 'number_of_elements parameter in response is incorrect').to.greaterThan(1);
    });

    it(' C58322 > Get Contacts > Validate Successful response with auto generated Correlation id', async function () {
      this.test.testRailIds = ['58322'];

      // WHEN
      const response = await addressBookAPI.getContact();

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      
    });

    it('C58324 > Get Contacts > Validate Successful response with no transaction id', async function () {
      this.test.testRailIds = ['58324'];

      // WHEN
      const response = await addressBookAPI.getContact();

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.headers).to.contain.keys('transaction-id');
      expect(response.headers).to.not.contain.keys('transaction_id');
    });

    it(' C58323 > Get Contacts > Validate Successful response with given Correlation id', async function () {
      this.test.testRailIds = ['58323'];

      // WHEN
      const response = await addressBookAPI.getContact({headers:{'x-correlation-id':'3ab150c4-4c37-11ed-a102-21c1cc356d99'}});

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.headers['x-correlation-id'],'Response headers contains wrong x-correlation-id value').equal('3ab150c4-4c37-11ed-a102-21c1cc356d99');
    });

    it(' C58325 > Get Contacts > Validate Successful response with transaction id provided', async function () {
      this.test.testRailIds = ['58325'];

      // GIVEN
      const transactionId = faker.random.uuid()

      // WHEN
      const response = await addressBookAPI.getContact({
        headers: {
        'transaction-id': transactionId
        }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.headers['transaction-id'],'Response headers contains wrong transaction-id value').equal(transactionId);
    });
});