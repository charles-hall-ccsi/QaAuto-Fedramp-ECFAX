// utils:
const { expect, addContext, faker } = require('../../helpers/common_libs');
const { obfuscateSensitiveData } = require('../../helpers/utils');
const { createContactBody } = require("../../helpers/data/randomContactGenerator");

// APIs:
const AddressBookAPI = require('../../helpers/services/addressBook');

const addressBookAPI = new AddressBookAPI();

// validation schemas:
const addressBookSchema = require('../../schemas/postContacts');
const errorsSchema = require('../../schemas/errors');

describe('POST /contacts @addressbook', async () => {
   const endpoint = 'POST /addressbook/contacts';

   after('get address Book Id', async () => {
      // extract address book id:
      const responseGetContact = await addressBookAPI.getContact({})
      const addressBookId = responseGetContact.body.addressbook_id;

      await addressBookAPI.deleteAddressBook({
         addressBookId,
         allowErrors: true
      })
   });

   context('should create a new contact', async () => {
      it('C55777 > passing only required fields @sanity', async function () {
         this.test.testRailIds = ['55777'];

         // GIVEN
         const payload = createContactBody({
            onlyRequiredParameters: true
         })

         // WHEN
         const response = await addressBookAPI.createContact({
            payload
         });
         const contactId = response.body.results[0].contact.contact_id

         // THEN
         addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
         this.test.response = response;
         expect(response.status, 'Response status code is incorrect').to.equal(200);
         expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
         expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
         expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
         expect(response.body.addressbook_id).to.be.uuid();
         expect(response.body.results_summary.total).to.equal(1)
         expect(response.body.results_summary.created).to.equal(1)
         expect(response.body.results_summary.updated).to.equal(0)
         expect(response.body.results_summary.duplicate).to.equal(0)
         expect(response.body.results_summary.failed).to.equal(0)
         expect(response.body.results).to.have.length(1);
         expect(response.body.results[0].contact.contact_id).to.be.uuid();
         expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
         expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
         expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
         expect(response.body.results[0].result).to.equal('INSERTED');

         const responseGetContact = await addressBookAPI.getContactId({
            singleContactId: contactId
         })

         expect(responseGetContact.status, 'Response status code is incorrect').to.equal(200);
         expect(responseGetContact.body).to.deep.equal(response.body.results[0].contact);
      });

      it('C58086 > passing all fields  @sanity', async function () {
      this.test.testRailIds = ['58086'];

      // GIVEN
      const payload = createContactBody({})

      // WHEN
      const response = await addressBookAPI.createContact({
         payload
      });
      const contactId = response.body.results[0].contact.contact_id

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(1)
      expect(response.body.results_summary.created).to.equal(1)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(1);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('INSERTED');

      const responseGetContact = await addressBookAPI.getContactId({
         singleContactId: contactId
      })

         expect(responseGetContact.status, 'Response status code is incorrect').to.equal(200);
         expect(responseGetContact.body.contact_id).to.equal(response.body.results[0].contact.contact_id);
         expect(responseGetContact.body.first_name).to.equal(payload.contacts[0].first_name);
         expect(responseGetContact.body.last_name).to.equal(payload.contacts[0].last_name);
         expect(responseGetContact.body.fax_number).to.equal(payload.contacts[0].fax_number);
         expect(responseGetContact.body.title).to.equal(payload.contacts[0].title);
         expect(responseGetContact.body.company).to.equal(payload.contacts[0].company);
         expect(responseGetContact.body.location).to.equal(payload.contacts[0].location);
         expect(responseGetContact.body.phone_number).to.equal(payload.contacts[0].phone_number);
         expect(responseGetContact.body.email_address).to.equal(payload.contacts[0].email_address);
      });
   });

   it('C55779 > Validate existing contact from addressbook is updated by setting overide = true @sanity', async function () {
      this.test.testRailIds = ['55779'];

      // GIVEN
      let payload = createContactBody({
         override: true
      })

      // WHEN
      await addressBookAPI.createContact({
         payload
      });

      payload.contacts[0].email_address = `${faker.internet.email()}`

      const response = await addressBookAPI.createContact({
         payload
      });
      const contactId = response.body.results[0].contact.contact_id

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(1)
      expect(response.body.results_summary.created).to.equal(0)
      expect(response.body.results_summary.updated).to.equal(1)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(1);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('UPDATED');

      const responseGetContact = await addressBookAPI.getContactId({
         singleContactId: contactId
      })

      expect(responseGetContact.status, 'Response status code is incorrect').to.equal(200);
      expect(responseGetContact.body.contact_id).to.equal(response.body.results[0].contact.contact_id);
      expect(responseGetContact.body.first_name).to.equal(payload.contacts[0].first_name);
      expect(responseGetContact.body.last_name).to.equal(payload.contacts[0].last_name);
      expect(responseGetContact.body.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(responseGetContact.body.title).to.equal(payload.contacts[0].title);
      expect(responseGetContact.body.company).to.equal(payload.contacts[0].company);
      expect(responseGetContact.body.location).to.equal(payload.contacts[0].location);
      expect(responseGetContact.body.phone_number).to.equal(payload.contacts[0].phone_number);
      expect(responseGetContact.body.email_address).to.equal(payload.contacts[0].email_address);
   });

   it('C58089 > Multiple contacts > Validate Successful response when passing only mandatory fields @sanity', async function () {
      this.test.testRailIds = ['58089'];

      // GIVEN
      // TODO: clarify how many contacts can be created per one request
      const contactsCount = faker.random.number({ min: 2, max: 5 })
      const payload = createContactBody({
         contactsCount,
         onlyRequiredParameters: true
      })

      // WHEN
      const response = await addressBookAPI.createContact({
         payload
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body.results_summary.created, `Created count in response message is incorrect`).to.equal(contactsCount);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(contactsCount)
      expect(response.body.results_summary.created).to.equal(contactsCount)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(contactsCount);
      for(let i=0; i< contactsCount; i+=1)
      {
         expect(response.body.results[i].contact.contact_id).to.be.uuid();
         expect(response.body.results[i].contact.first_name).to.equal(payload.contacts[i].first_name);
         expect(response.body.results[i].contact.last_name).to.equal(payload.contacts[i].last_name);
         expect(response.body.results[i].contact.fax_number).to.equal(payload.contacts[i].fax_number);
         expect(response.body.results[i].result).to.equal('INSERTED');
      }
   });

   it('C58092 > Multiple contacts > Validate Successful response when passing all fields @sanity', async function () {
      this.test.testRailIds = ['58092'];

      // GIVEN
      // TODO: clarify how many contacts can be created per one request
      const contactsCount = faker.random.number({ min: 2, max: 5 })
      const payload = createContactBody({
         contactsCount
      })

      // WHEN
      const response = await addressBookAPI.createContact({
         payload
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body.results_summary.created, `Created count in response message is incorrect`).to.equal(contactsCount);
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(contactsCount)
      expect(response.body.results_summary.created).to.equal(contactsCount)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(contactsCount);
      for(let i=0; i< contactsCount; i+=1)
      {
         expect(response.body.results[i].contact.contact_id).to.be.uuid();
         expect(response.body.results[i].contact.first_name).to.equal(payload.contacts[i].first_name);
         expect(response.body.results[i].contact.last_name).to.equal(payload.contacts[i].last_name);
         expect(response.body.results[i].contact.fax_number).to.equal(payload.contacts[i].fax_number);
         expect(response.body.results[i].result).to.equal('INSERTED');
      }
   });

   it('C57834 > Validate Successful response when contact first name has special character', async function () {
      this.test.testRailIds = ['57834'];

      // GIVEN
      const payload = createContactBody({})
      payload.contacts[0].first_name = 'First-Name'

      // WHEN
      const response = await addressBookAPI.createContact({
         payload
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(1)
      expect(response.body.results_summary.created).to.equal(1)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(1);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('INSERTED');
   });

   it('C57835 > Validate Successful response when contact first name has alpha numeric character', async function () {
      this.test.testRailIds = ['57835'];

      // GIVEN
      const payload = createContactBody({})
      payload.contacts[0].first_name = 'FirstName123'

      // WHEN
      const response = await addressBookAPI.createContact({
         payload
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(1)
      expect(response.body.results_summary.created).to.equal(1)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(1);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('INSERTED');
   });

   it('C57836 > Validate Successful response when contact last name has special character', async function () {
      this.test.testRailIds = ['57836'];

      // GIVEN
      const payload = createContactBody({})
      payload.contacts[0].last_name = 'Last-Name'

      // WHEN
      const response = await addressBookAPI.createContact({
         payload
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(1)
      expect(response.body.results_summary.created).to.equal(1)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(1);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('INSERTED');
   });

   it('C57837 > Validate Successful response when contact last name has alpha numeric character', async function () {
      this.test.testRailIds = ['57837'];

      // GIVEN
      const payload = createContactBody({})
      payload.contacts[0].last_name = 'LastName123'

      // WHEN
      const response = await addressBookAPI.createContact({
         payload
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(1)
      expect(response.body.results_summary.created).to.equal(1)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(1);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('INSERTED');
   });

   it('C58251 > Validate Successful response with given Correlation id', async function () {
      this.test.testRailIds = ['58251'];

      // GIVEN
      const correlationId = faker.random.uuid()

      // WHEN
      const response = await addressBookAPI.createContact({
         headers: { 'x-correlation-id': correlationId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not expected one`).equal(correlationId);
   });

   it('C58253 > Validate Successful response with transaction id provided', async function () {
      this.test.testRailIds = ['58253'];

      // GIVEN
      const transactionId = faker.random.uuid();

      // WHEN
      const response = await addressBookAPI.createContact({
         headers: { 'transaction-id': transactionId }
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.headers['transaction-id'], `Response header transaction-id is not expected one`).equal(transactionId);
   });

   it('C58097 > Validate error response when contact is duplicated (override = false)', async function () {
      this.test.testRailIds = ['58097'];

      // GIVEN
      const payload = createContactBody({})

      // WHEN
      await addressBookAPI.createContact({
         payload
      });

      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.response.body.addressbook_id).to.be.uuid();
      expect(response.response.body.results_summary.total).to.equal(1)
      expect(response.response.body.results_summary.created).to.equal(0)
      expect(response.response.body.results_summary.updated).to.equal(0)
      expect(response.response.body.results_summary.duplicate).to.equal(1)
      expect(response.response.body.results_summary.failed).to.equal(0)
      expect(response.response.body.results).to.have.length(1);
      expect(response.response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.response.body.results[0].result).to.equal('DUPLICATE');
   });

   it('C55781 >  Validate Error response when contact first name is missing', async function () {
      this.test.testRailIds = ['55781'];

      // GIVEN
      const payload = createContactBody({})
      delete payload.contacts[0].first_name

      // WHEN
      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });
      
      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.header['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.response.body.addressbook_id).to.be.uuid();
      expect(response.response.body.results_summary.total).to.be.greaterThan(0)
      expect(response.response.body.results_summary.created).to.equal(0)
      expect(response.response.body.results_summary.updated).to.equal(0)
      expect(response.response.body.results_summary.duplicate).to.equal(0)
      expect(response.response.body.results_summary.failed).to.equal(1)
      expect(response.response.body.results).to.have.length(1);
      expect(response.response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.response.body.results[0].result).to.equal('FAILED');
      expect(response.response.body.results[0].errors[0].error_code).to.equal('MISSING_VALUE');
      expect(response.response.body.results[0].errors[0].element_name).to.equal('first_name');
      expect(response.response.body.results[0].errors[0].developer_message).to.equal(`Required parameter [first_name] is not present`);
      expect(response.response.body.results[0].errors[0].user_message).to.equal('Missing Required Parameter');
   });

   it('C55782 >  Validate Error response when contact last name is missing', async function () {
      this.test.testRailIds = ['55782'];

      // WHEN
      const payload = createContactBody({})
      delete payload.contacts[0].last_name
      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.header['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.response.body.addressbook_id).to.be.uuid();
      expect(response.response.body.results_summary.total).to.be.greaterThan(0)
      expect(response.response.body.results_summary.created).to.equal(0)
      expect(response.response.body.results_summary.updated).to.equal(0)
      expect(response.response.body.results_summary.duplicate).to.equal(0)
      expect(response.response.body.results_summary.failed).to.equal(1)
      expect(response.response.body.results).to.have.length(1);
      expect(response.response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.response.body.results[0].result).to.equal('FAILED');
      expect(response.response.body.results[0].errors[0].error_code).to.equal('MISSING_VALUE');
      expect(response.response.body.results[0].errors[0].element_name).to.equal('last_name');
      expect(response.response.body.results[0].errors[0].developer_message).to.equal(`Required parameter [last_name] is not present`);
      expect(response.response.body.results[0].errors[0].user_message).to.equal('Missing Required Parameter');
   });

   it('C55783 >  Validate Error response when contact fax number is missing', async function () {
      this.test.testRailIds = ['55783'];

      // GIVEN
      const payload = createContactBody({})
      delete payload.contacts[0].fax_number

      // WHEN
      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.header['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.response.body.addressbook_id).to.be.uuid();
      expect(response.response.body.results_summary.total).to.be.greaterThan(0)
      expect(response.response.body.results_summary.created).to.equal(0)
      expect(response.response.body.results_summary.updated).to.equal(0)
      expect(response.response.body.results_summary.duplicate).to.equal(0)
      expect(response.response.body.results_summary.failed).to.equal(1)
      expect(response.response.body.results).to.have.length(1);
      expect(response.response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.response.body.results[0].result).to.equal('FAILED');
      expect(response.response.body.results[0].errors[0].error_code).to.equal('MISSING_VALUE');
      expect(response.response.body.results[0].errors[0].element_name).to.equal('fax_number');
      expect(response.response.body.results[0].errors[0].developer_message).to.equal(`Required parameter [fax_number] is not present`);
      expect(response.response.body.results[0].errors[0].user_message).to.equal('Missing Required Parameter');
   });

   context('C57833 > Validate Error response when fax number format is ', async () => {
      [
         {
            testCase: 'too short ',
            faxNumber: '12345'
         },
         {
            testCase: 'invalid',
            faxNumber: `#12345678`
         }
      ].forEach(({ testCase, faxNumber }) => {
         it(`${testCase}`, async function() {
            this.test.testRailIds = ['57833'];

            // GIVEN
            const payload = createContactBody({})
            payload.contacts[0].fax_number = faxNumber
            const expectedError = [{
               error_code: 'INVALID_FAX_NUMBER',
               developer_message: `Invalid characters present in [fax_number] field - [${faxNumber}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`,
               user_message: `Invalid characters present in [fax_number] field - [${faxNumber}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`
            }];

            // WHEN
            const response = await addressBookAPI.createContact({
               payload,
               allowErrors: true
            });
            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            this.test.response = response;
            expect(response.status, 'Response status code is incorrect').to.equal(400);
            expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
            expect(response.response.header['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
            expect(response.response.body.addressbook_id).to.be.uuid();
            expect(response.response.body.results_summary.total).to.be.greaterThan(0)
            expect(response.response.body.results_summary.created).to.equal(0)
            expect(response.response.body.results_summary.updated).to.equal(0)
            expect(response.response.body.results_summary.duplicate).to.equal(0)
            expect(response.response.body.results_summary.failed).to.equal(1)
            expect(response.response.body.results).to.have.length(1);
            expect(response.response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
            expect(response.response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
            expect(response.response.body.results[0].result).to.equal('FAILED');
            expect(response.response.body.results[0].errors).to.deep.equal(expectedError);
         });
      })
   })

   it('C57842 >  Validate Error response when when passing empty first name', async function () {
      this.test.testRailIds = ['57842'];

      // GIVEN
      const payload = createContactBody({})
      payload.contacts[0].first_name = ''

      // WHEN
      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.header['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.response.body.addressbook_id).to.be.uuid();
      expect(response.response.body.results_summary.total).to.be.greaterThan(0)
      expect(response.response.body.results_summary.created).to.equal(0)
      expect(response.response.body.results_summary.updated).to.equal(0)
      expect(response.response.body.results_summary.duplicate).to.equal(0)
      expect(response.response.body.results_summary.failed).to.equal(1)
      expect(response.response.body.results).to.have.length(1);
      expect(response.response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.response.body.results[0].result).to.equal('FAILED');
      expect(response.response.body.results[0].errors[0].error_code).to.equal('MISSING_VALUE');
      expect(response.response.body.results[0].errors[0].element_name).to.equal('first_name');
      expect(response.response.body.results[0].errors[0].developer_message).to.equal(`Required parameter [first_name] is not present`);
      expect(response.response.body.results[0].errors[0].user_message).to.equal('Missing Required Parameter');
   });

   it('C57843 >  Validate Error response when when passing empty last name', async function () {
      this.test.testRailIds = ['57843'];

      // GIVEN
      const payload = createContactBody({})
      payload.contacts[0].last_name = ''

      // WHEN
      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.header['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.response.body.addressbook_id).to.be.uuid();
      expect(response.response.body.results_summary.total).to.be.greaterThan(0)
      expect(response.response.body.results_summary.created).to.equal(0)
      expect(response.response.body.results_summary.updated).to.equal(0)
      expect(response.response.body.results_summary.duplicate).to.equal(0)
      expect(response.response.body.results_summary.failed).to.equal(1)
      expect(response.response.body.results).to.have.length(1);
      expect(response.response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.response.body.results[0].result).to.equal('FAILED');
      expect(response.response.body.results[0].errors[0].error_code).to.equal('MISSING_VALUE');
      expect(response.response.body.results[0].errors[0].element_name).to.equal('last_name');
      expect(response.response.body.results[0].errors[0].developer_message).to.equal(`Required parameter [last_name] is not present`);
      expect(response.response.body.results[0].errors[0].user_message).to.equal('Missing Required Parameter');
   });

   it('C55784 > Validate Error response when passing empty fax_number', async function () {
      this.test.testRailIds = ['55784'];

      // GIVEN
      const payload = createContactBody({})
      payload.contacts[0].fax_number = ''

      // WHEN
      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.header['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.response.body.addressbook_id).to.be.uuid();
      expect(response.response.body.results_summary.total).to.be.greaterThan(0)
      expect(response.response.body.results_summary.created).to.equal(0)
      expect(response.response.body.results_summary.updated).to.equal(0)
      expect(response.response.body.results_summary.duplicate).to.equal(0)
      expect(response.response.body.results_summary.failed).to.equal(1)
      expect(response.response.body.results).to.have.length(1);
      expect(response.response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.response.body.results[0].result).to.equal('FAILED');
      expect(response.response.body.results[0].errors[0].error_code).to.equal('MISSING_VALUE');
      expect(response.response.body.results[0].errors[0].element_name).to.equal('fax_number');
      expect(response.response.body.results[0].errors[0].developer_message).to.equal(`Required parameter [fax_number] is not present`);
      expect(response.response.body.results[0].errors[0].user_message).to.equal('Missing Required Parameter');
   });

   it('C57832 >  Validate Error response when contact email format is invalid', async function () {
      this.test.testRailIds = ['57832'];

      // GIVEN
      const payload = createContactBody({})
      payload.contacts[0].email_address = 'invalidEmail'
      const expectedError = [{
         error_code: 'INVALID_VALUE',
         element_name: 'email_address',
         developer_message: `email_address value [${payload.contacts[0].email_address}] is invalid`,
         user_message: `email_address value [${payload.contacts[0].email_address}] is invalid`
      }];

      // WHEN
      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });
      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.header['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.response.body.addressbook_id).to.be.uuid();
      expect(response.response.body.results_summary.total).to.be.greaterThan(0)
      expect(response.response.body.results_summary.created).to.equal(0)
      expect(response.response.body.results_summary.updated).to.equal(0)
      expect(response.response.body.results_summary.duplicate).to.equal(0)
      expect(response.response.body.results_summary.failed).to.equal(1)
      expect(response.response.body.results).to.have.length(1);
      expect(response.response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.response.body.results[0].result).to.equal('FAILED');
      expect(response.response.body.results[0].errors).to.deep.equal(expectedError);
   });

   context('Validate Error response when contact phone number is ', async () => {
      [
         {
            testCase: 'too short ',
            testRailIds: ['57840'],
            phoneNumber: '12345'
         },
         {
            testCase: 'invalid',
            testRailIds: ['57838'],
            phoneNumber: `#12345678`
         }
      ].forEach(({ testCase, testRailIds, phoneNumber }) => {
         it(`C${testRailIds} - ${testCase}`, async function() {
            this.test.testRailIds = testRailIds;

            // GIVEN
            const payload = createContactBody({})
            payload.contacts[0].fax_number = phoneNumber
            const expectedError = [{
               error_code: 'INVALID_FAX_NUMBER',
               developer_message: `Invalid characters present in [fax_number] field - [${phoneNumber}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`,
               user_message: `Invalid characters present in [fax_number] field - [${phoneNumber}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`
            }];

            // WHEN
            const response = await addressBookAPI.createContact({
               payload,
               allowErrors: true
            });
            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            this.test.response = response;
            expect(response.status, 'Response status code is incorrect').to.equal(400);
            expect(response.response.header, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
            expect(response.response.header['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
            expect(response.response.body.addressbook_id).to.be.uuid();
            expect(response.response.body.results_summary.total).to.be.greaterThan(0)
            expect(response.response.body.results_summary.created).to.equal(0)
            expect(response.response.body.results_summary.updated).to.equal(0)
            expect(response.response.body.results_summary.duplicate).to.equal(0)
            expect(response.response.body.results_summary.failed).to.equal(1)
            expect(response.response.body.results).to.have.length(1);
            expect(response.response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
            expect(response.response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
            expect(response.response.body.results[0].result).to.equal('FAILED');
            expect(response.response.body.results[0].errors).to.deep.equal(expectedError);
         });
      })
   })

   it(' C62426 > Validate Error response when token is invalid', async function () {
      this.test.testRailIds = ['62426'];

      // GIVEN
      const dummyAuthHeader = { Authorization: `Bearer invalidToken` };
      const expectedError = [{
         error_code: 'UNAUTHORIZED',
         developer_message: 'null',
         user_message: 'Authentication token is missing or invalid.'
      }]

      // WHEN
      const response = await addressBookAPI.createContact({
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

   it('C58252 > Validate Error response when token is missing', async function () {
      this.test.testRailIds = ['58252'];

      // GIVEN
      const expectedError = [{
         error_code: 'UNAUTHORIZED',
         developer_message: 'null',
         user_message: 'Authentication token is missing or invalid.'
      }]

      // WHEN
      const response = await addressBookAPI.createContact({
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

   it('C58093 > Validate override is false by default', async function () {
      this.test.testRailIds = ['58093'];

      // GIVEN
      const payload = createContactBody({})
      delete payload.contacts[0].override

      // WHEN
      await addressBookAPI.createContact({
         payload
      });

      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.response.body.addressbook_id).to.be.uuid();
      expect(response.response.body.results_summary.total).to.equal(1)
      expect(response.response.body.results_summary.created).to.equal(0)
      expect(response.response.body.results_summary.updated).to.equal(0)
      expect(response.response.body.results_summary.duplicate).to.equal(1)
      expect(response.response.body.results_summary.failed).to.equal(0)
      expect(response.response.body.results).to.have.length(1);
      expect(response.response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.response.body.results[0].result).to.equal('DUPLICATE');
   });

   it('C58100 > Multiple Contacts > Validate partial Success/Error response if one of mandatory field is invalid for one of contact', async function () {
      this.test.testRailIds = ['58100'];

      // GIVEN
      const invalidFaxNumber = '12345';
      const contactsCount = 2
      const payload = createContactBody({
         contactsCount
      })
      payload.contacts[1].fax_number = invalidFaxNumber

      const expectedError = [{
         error_code: 'INVALID_FAX_NUMBER',
         developer_message: `Invalid characters present in [fax_number] field - [${invalidFaxNumber}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`,
         user_message: `Invalid characters present in [fax_number] field - [${invalidFaxNumber}]. Only [1-9, (), -] characters are allowed in a phone/fax number and the length must be 8 to 18 characters.`
      }];

      // WHEN
      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(contactsCount)
      expect(response.body.results_summary.created).to.equal(1)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(1)
      expect(response.body.results).to.have.length(contactsCount);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('INSERTED');
      expect(response.body.results[1].contact.first_name).to.equal(payload.contacts[1].first_name);
      expect(response.body.results[1].contact.last_name).to.equal(payload.contacts[1].last_name);
      expect(response.body.results[1].contact.fax_number).to.equal(payload.contacts[1].fax_number);
      expect(response.body.results[1].result).to.equal('FAILED');
      expect(response.body.results[1].errors).to.deep.equal(expectedError);
   });

   it('C57839 > Multiple Contacts > Validate Error response if mandatory field is missing for one of contact', async function () {
      this.test.testRailIds = ['57839'];

      // GIVEN
      const contactsCount = 2;
      const payload = {
         override: true,
         contacts: [
            {
               first_name: `ConsensTestName`,
               last_name: `ConsensTestLastName`,
               fax_number: `18035474180`
            },
            {
               first_name: `ConsensTestName`,
               fax_number: `18035474180`
            }
         ]
      }
      const expectedError = [{
         error_code: 'MISSING_VALUE',
         element_name: 'last_name',
         developer_message: 'Required parameter [last_name] is not present',
         user_message: 'Missing Required Parameter'
      }]

      // WHEN
      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(contactsCount)
      expect(response.body.results_summary.created).to.equal(1)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(1)
      expect(response.body.results).to.have.length(contactsCount);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('INSERTED');
      expect(response.body.results[1].contact.first_name).to.equal(payload.contacts[1].first_name);
      expect(response.body.results[1].contact.last_name).to.equal(payload.contacts[1].last_name);
      expect(response.body.results[1].contact.fax_number).to.equal(payload.contacts[1].fax_number);
      expect(response.body.results[1].result).to.equal('FAILED');
      expect(response.body.results[1].errors).to.deep.equal(expectedError);
   });

   it('C58101 > Multiple Contacts > Validate partial Success/Error response if one of contact is duplicate (override = true)', async function () {
      this.test.testRailIds = ['58101'];

      // GIVEN
      const contactsCount = 2
      const payload = {
         override: true,
         contacts: [
            {
               first_name: `TestNameConsensus`,
               last_name: `LastNameConsensus`,
               fax_number: `18035474180`
            },
            {
               first_name: `TestNameConsensus`,
               last_name: `LastNameConsensus`,
               fax_number: `18035474180`,
               email_address: `${faker.internet.email()}`
            }
         ]
      }

      // WHEN
      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(contactsCount)
      expect(response.body.results_summary.created).to.equal(1)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(1)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(contactsCount);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('INSERTED');
      expect(response.body.results[1].contact.first_name).to.equal(payload.contacts[1].first_name);
      expect(response.body.results[1].contact.last_name).to.equal(payload.contacts[1].last_name);
      expect(response.body.results[1].contact.fax_number).to.equal(payload.contacts[1].fax_number);
      expect(response.body.results[1].result).to.equal('DUPLICATE');
   });

   it('C58098 > Multiple Contacts > Validate partial Success/Error response if one of contact is duplicate (override = false)', async function () {
      this.test.testRailIds = ['58098'];

      // GIVEN
      const contactsCount = 2
      const payload = {
         override: false,
         contacts: [
            {
               first_name: `TestNameConsensus`,
               last_name: `LastNameConsensus`,
               fax_number: `18035474185`
            },
            {
               first_name: `TestNameConsensus`,
               last_name: `LastNameConsensus`,
               fax_number: `18035474185`,
               email_address: `${faker.internet.email()}`
            }
         ]
      }

      // WHEN
      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(contactsCount)
      expect(response.body.results_summary.created).to.equal(1)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(1)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(contactsCount);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('INSERTED');
      expect(response.body.results[1].contact.first_name).to.equal(payload.contacts[1].first_name);
      expect(response.body.results[1].contact.last_name).to.equal(payload.contacts[1].last_name);
      expect(response.body.results[1].contact.fax_number).to.equal(payload.contacts[1].fax_number);
      expect(response.body.results[1].result).to.equal('DUPLICATE');
   });

   it('C58094 > Validate Successful response and results if Fax number is not unique', async function () {
      this.test.testRailIds = ['58094'];

      // WHEN
      const contact = await addressBookAPI.createContact();
      const faxNumber = contact.body.results[0].contact.fax_number

      const payload = createContactBody({})
      payload.contacts[0].fax_number = faxNumber

      // WHEN
      const response = await addressBookAPI.createContact({
         payload
      });
      const contactId = response.body.results[0].contact.contact_id

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(1)
      expect(response.body.results_summary.created).to.equal(1)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(1);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('INSERTED');

      const responseGetContact = await addressBookAPI.getContactId({
         singleContactId: contactId
      })

      expect(responseGetContact.status, 'Response status code is incorrect').to.equal(200);
      expect(responseGetContact.body.contact_id).to.equal(response.body.results[0].contact.contact_id);
      expect(responseGetContact.body.first_name).to.equal(payload.contacts[0].first_name);
      expect(responseGetContact.body.last_name).to.equal(payload.contacts[0].last_name);
      expect(responseGetContact.body.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(responseGetContact.body.title).to.equal(payload.contacts[0].title);
      expect(responseGetContact.body.company).to.equal(payload.contacts[0].company);
      expect(responseGetContact.body.location).to.equal(payload.contacts[0].location);
      expect(responseGetContact.body.phone_number).to.equal(payload.contacts[0].phone_number);
      expect(responseGetContact.body.email_address).to.equal(payload.contacts[0].email_address);
   });

   it('C58095 > Validate Successful response if combination first_name&last_name is not unique', async function () {
      this.test.testRailIds = ['58095'];

      // WHEN
      const contact = await addressBookAPI.createContact();
      const firstName = contact.body.results[0].contact.first_name
      const lastName = contact.body.results[0].contact.last_name

      const payload = {
         override: false,
         contacts: [
            {
               first_name: firstName,
               last_name: lastName,
               fax_number: `18035474190`
            }
         ]
      }

      // WHEN
      const response = await addressBookAPI.createContact({
         payload
      });
      const contactId = response.body.results[0].contact.contact_id

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(1)
      expect(response.body.results_summary.created).to.equal(1)
      expect(response.body.results_summary.updated).to.equal(0)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(1);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('INSERTED');

      const responseGetContact = await addressBookAPI.getContactId({
         singleContactId: contactId
      })

      expect(responseGetContact.status, 'Response status code is incorrect').to.equal(200);
      expect(responseGetContact.body.contact_id).to.equal(response.body.results[0].contact.contact_id);
      expect(responseGetContact.body.first_name).to.equal(payload.contacts[0].first_name);
      expect(responseGetContact.body.last_name).to.equal(payload.contacts[0].last_name);
      expect(responseGetContact.body.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(responseGetContact.body.title).to.equal(payload.contacts[0].title);
      expect(responseGetContact.body.company).to.equal(payload.contacts[0].company);
      expect(responseGetContact.body.location).to.equal(payload.contacts[0].location);
      expect(responseGetContact.body.phone_number).to.equal(payload.contacts[0].phone_number);
      expect(responseGetContact.body.email_address).to.equal(payload.contacts[0].email_address);
   });

   it('C58099 > Validate Error response passing invalid value for "override" field', async function () {
      this.test.testRailIds = ['58099'];

      // GIVEN
      const expectedError = [{
         error_code: 'REQUEST_BODY_NOT_READABLE',
         element_name: `n/a`,
         developer_message: `Request body not readable: JSON parse error: Cannot deserialize value of type \`boolean\` from String "invalid": only "true"/"True"/"TRUE" or "false"/"False"/"FALSE" recognized`,
         user_message: `Request body could not be read, possibly bad JSON format`
      }];

      // WHEN
      const response = await addressBookAPI.createContact({
         payloadOptions: { override: 'invalid '},
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body.errors).to.deep.equal(expectedError);
   });

   it(`C55778 > Validate "override" field is NOT case insensitive`, async function () {
      this.test.testRailIds = ['55778'];

      const expectedError = [{
         error_code: 'REQUEST_BODY_NOT_READABLE',
         element_name: `n/a`,
         developer_message: `Request body not readable: JSON parse error: Cannot deserialize value of type \`boolean\` from String "TrUe": only "true"/"True"/"TRUE" or "false"/"False"/"FALSE" recognized`,
         user_message: `Request body could not be read, possibly bad JSON format`
      }];

      // WHEN
      const response = await addressBookAPI.createContact({
         payloadOptions: { override: 'TrUe' },
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.body.errors).to.deep.equal(expectedError);
   });

   context('C57829 > Validate "override" field accepts ', async () => {
      [
         {
            overrideValue: 'True',
         },
         {
            overrideValue: 'TRUE',
         },
         {
            overrideValue: 'False',
         },
         {
            overrideValue: 'FALSE',
         }
      ].forEach(({ overrideValue }) => {
         it(`${overrideValue} values`, async function() {
            this.test.testRailIds = ['57829'];


            // WHEN
            const response = await addressBookAPI.createContact({
               payloadOptions: { override: overrideValue }
            });

            // THEN
            addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
            this.test.response = response;
            expect(response.status, 'Response status code is incorrect').to.equal(200);
            expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
            expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
            expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
            expect(response.body.addressbook_id).to.be.uuid();
            expect(response.body.results_summary.total).to.equal(1)
            expect(response.body.results_summary.created).to.equal(1)
            expect(response.body.results_summary.updated).to.equal(0)
            expect(response.body.results_summary.duplicate).to.equal(0)
            expect(response.body.results_summary.failed).to.equal(0)
            expect(response.body.results).to.have.length(1);
            expect(response.body.results[0].contact.contact_id).to.be.uuid();
            expect(response.body.results[0].result).to.equal('INSERTED');
         });
      })
   })
});

describe('POST /contacts @addressbook', async () => {
   const endpoint = 'POST /addressbook/contacts';

   after('get address Book Id', async () => {
      // extract address book id:
      const responseGetContact = await addressBookAPI.getContact({})
      const addressBookId = responseGetContact.body.addressbook_id;

      await addressBookAPI.deleteAddressBook({
         addressBookId,
         allowErrors: true
      })
   });

   it('C58090 > Validate successful update of multiple contacts (override = true)', async function() {
      this.test.testRailIds = ['58090'];

      // GIVEN
      const contactsCount = 2
      const payload = {
         override: true,
         contacts: [
            {
               first_name: `ConsensTestName`,
               last_name: `ConsensTestLastName`,
               fax_number: `18035474180`
            },
            {
               first_name: `ConsensTestName`,
               last_name: `ConsensusTestLastName`,
               fax_number: `18035474180`
            }
         ]
      }

      // WHEN
      await addressBookAPI.createContact({
         payload
      });

      payload.contacts[0].phone_number = 18035474180
      payload.contacts[1].phone_number = 18035474180

      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
      expect(response.body.results_summary.total).to.equal(contactsCount)
      expect(response.body.results_summary.created).to.equal(0)
      expect(response.body.results_summary.updated).to.equal(contactsCount)
      expect(response.body.results_summary.duplicate).to.equal(0)
      expect(response.body.results_summary.failed).to.equal(0)
      expect(response.body.results).to.have.length(contactsCount);
      expect(response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.body.results[0].result).to.equal('UPDATED');
      expect(response.body.results[1].contact.first_name).to.equal(payload.contacts[1].first_name);
      expect(response.body.results[1].contact.last_name).to.equal(payload.contacts[1].last_name);
      expect(response.body.results[1].contact.fax_number).to.equal(payload.contacts[1].fax_number);
      expect(response.body.results[1].result).to.equal('UPDATED');
   });

   it('C58091 > Validate duplicate result is returned while updating of multiple contacts (override = false)', async function() {
      this.test.testRailIds = ['58091'];

      // GIVEN
      const contactsCount = 2
      const payload = {
         override: false,
         contacts: [
            {
               first_name: `ConsTestName`,
               last_name: `ConsTestLastName`,
               fax_number: `18035474185`
            },
            {
               first_name: `ConsenTestName`,
               last_name: `ConsensusTestLastName`,
               fax_number: `18035474185`
            }
         ]
      }

      // WHEN
      await addressBookAPI.createContact({
         payload
      });

      payload.contacts[0].phone_number = 18035474180
      payload.contacts[1].phone_number = 18035474180

      const response = await addressBookAPI.createContact({
         payload,
         allowErrors: true
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(400);
      expect(response.response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.response.body.addressbook_id).to.be.uuid();
      expect(response.response.body.results_summary.total).to.equal(contactsCount)
      expect(response.response.body.results_summary.created).to.equal(0)
      expect(response.response.body.results_summary.updated).to.equal(0)
      expect(response.response.body.results_summary.duplicate).to.equal(contactsCount)
      expect(response.response.body.results_summary.failed).to.equal(0)
      expect(response.response.body.results).to.have.length(contactsCount);
      expect(response.response.body.results[0].contact.contact_id).to.be.uuid();
      expect(response.response.body.results[0].contact.first_name).to.equal(payload.contacts[0].first_name);
      expect(response.response.body.results[0].contact.last_name).to.equal(payload.contacts[0].last_name);
      expect(response.response.body.results[0].contact.fax_number).to.equal(payload.contacts[0].fax_number);
      expect(response.response.body.results[0].result).to.equal('DUPLICATE');
      expect(response.response.body.results[1].contact.first_name).to.equal(payload.contacts[1].first_name);
      expect(response.response.body.results[1].contact.last_name).to.equal(payload.contacts[1].last_name);
      expect(response.response.body.results[1].contact.fax_number).to.equal(payload.contacts[1].fax_number);
      expect(response.response.body.results[1].result).to.equal('DUPLICATE');
   });
})

describe('POST /contacts @addressbook', async () => {
   const endpoint = 'POST /addressbook/contacts';

   before('delete address Book Id', async () => {
      // extract address book id:
      const responseGetContact = await addressBookAPI.getContact({})
      const addressBookId = responseGetContact.body.addressbook_id;

      await addressBookAPI.deleteAddressBook({
         addressBookId,
         allowErrors: true
      })
   });

   after('delete address Book Id', async () => {
      // extract address book id:
      const responseGetContact = await addressBookAPI.getContact({})
      const addressBookId = responseGetContact.body.addressbook_id;

      await addressBookAPI.deleteAddressBook({
         addressBookId,
         allowErrors: true
      })
   });

   it('C58250 > Validate address book is created when a new first contact is created', async function () {
      this.test.testRailIds = ['58250'];

      // GIVEN
      const payload = createContactBody({})

      // WHEN
      const response = await addressBookAPI.createContact({
         payload
      });

      // THEN
      addContext(this, { title: `${endpoint} response`, value: obfuscateSensitiveData(response) });
      this.test.response = response;
      expect(response.status, 'Response status code is incorrect').to.equal(200);
      expect(response.headers, 'Response headers do not contain x-correlation-id').to.contain.keys('x-correlation-id');
      expect(response.headers['x-correlation-id'], `Response header 'x-correlation-id' is not a uuid`).to.be.a.uuid();
      expect(response.body, 'Response body is not as expected').to.be.jsonSchema(addressBookSchema);
      expect(response.body.addressbook_id).to.be.uuid();
   });
})