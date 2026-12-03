const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const IdentityAPI = require('../../helpers/apis/Identity/1.1');
const AcsAPI = require('../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../helpers/apis/ACS/1.1/db_crud_operations');
const { lodash: { sortBy } } = require('../../helpers/common_libs');

const acsAPI = new AcsAPI();
const identityAPI = new IdentityAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();

describe('List DIDs and their assignments @list_dids_info', () => {
  let allFaxnumbers;

  before('get all fax numbers', async () => {
    allFaxnumbers = await acsDbCrudAPI.getAllFaxnumbers();
  });

  it('List not currently assigned DID numbers', async () => {
    const notAssignedFaxNumbers = allFaxnumbers.filter(i => i.status !== 'ASSIGNED');
    const notAssignedFaxNumbersSortedByStatus = sortBy(notAssignedFaxNumbers, 'status');
    const mappedDataArray = notAssignedFaxNumbersSortedByStatus.map(faxNumber => ({
      'did': faxNumber.fax_number,
      'status': faxNumber.status,
      'faxnumber_id': faxNumber.faxnumber_id
    }));

    console.table(mappedDataArray);

    const csvWriter = createCsvWriter({
      path: 'reports/unassigned_dids.csv',
      header: [
        {id: 'did', title: 'DID'},
        {id: 'status', title: 'status'},
        {id: 'faxnumber_id', title: 'fax number id'}
      ],
      fieldDelimiter: ';'
    });

    await csvWriter.writeRecords(mappedDataArray);
  });

  it('List assigned DID numbers and related IDs', async () => {
    const assignedFaxNumbers = allFaxnumbers.filter(i => i.status === 'ASSIGNED');
    const parallelProcessingBatchSize = 10;
    const table = [];

    console.log(`There are ${assignedFaxNumbers.length} fax numbers in the ASSIGNED status`);
    console.log('The script collects information on each of them');
    console.log('It may take some time (depends on amount of DIDs)');
    console.log('In the end you should get a results table printed into the console AND "assigned_dids.csv" file in the "reports" folder\n');

    while (assignedFaxNumbers.length) {
      const batch = assignedFaxNumbers.splice(0, parallelProcessingBatchSize)
      console.log(`processing DIDs: "${batch.map(i => i.fax_number)}"`);

      // eslint-disable-next-line no-await-in-loop
      await Promise.all(batch.map(async assignedFaxNumber => {
        const item = {
          did: assignedFaxNumber.fax_number
        };
        // eslint-disable-next-line no-await-in-loop
        const getSubscriptionByFaxNumberResponse = await acsAPI.getSubscriptionByFaxNumber({
          faxNumber: assignedFaxNumber.fax_number,
          allowErrors: true,
          logs: false
        });

        if (!getSubscriptionByFaxNumberResponse.body) {
          table.push({
            ...item,
            'error': (getSubscriptionByFaxNumberResponse.response && getSubscriptionByFaxNumberResponse.response.error) ? getSubscriptionByFaxNumberResponse.response.error.message : getSubscriptionByFaxNumberResponse.message
          });
          return Promise.resolve();
        }

        const subscriptionId = getSubscriptionByFaxNumberResponse.body.subscription_id;
        item.subscription_id = subscriptionId;

        // eslint-disable-next-line no-await-in-loop
        const getSubscriptionPrincipalsResponse = await acsAPI.getSubscriptionPrincipals({
          subscriptionId,
          allowErrors: true,
          logs: false
        });

        if (!getSubscriptionPrincipalsResponse.body) {
          table.push({
            ...item,
            'error': (getSubscriptionPrincipalsResponse.response && getSubscriptionPrincipalsResponse.response.error) ? getSubscriptionPrincipalsResponse.response.error.message : getSubscriptionPrincipalsResponse.message
          });
          return Promise.resolve();
        }

        if (!getSubscriptionPrincipalsResponse.body.length) {
          table.push(item);
          return Promise.resolve();
        }

        const assignedPrincipals = getSubscriptionPrincipalsResponse.body;

        for (const { principal_id: principalId } of assignedPrincipals) {
          // eslint-disable-next-line no-await-in-loop
          const getPrincipalResponse = await identityAPI.getPrincipal({
            principalId,
            allowErrors: true,
            logs: false
          });

          if (!getPrincipalResponse.body) {
            table.push({
              ...item,
              'principal_id': principalId,
              'error': (getPrincipalResponse.response && getPrincipalResponse.response.error) ? getPrincipalResponse.response.error.message : getPrincipalResponse.message
            })
            continue;
          }

          table.push({
            ...item,
            'principal_id': principalId,
            'display_name': getPrincipalResponse.body.display_name,
            'last_jwt_minted_ts': getPrincipalResponse.body.last_jwt_minted_ts
          });
        }
        return Promise.resolve();
      }));
    }

    console.table(sortBy(table, 'principal_id'));

    const csvWriter = createCsvWriter({
      path: 'reports/assigned_dids.csv',
      header: [
        {id: 'did', title: 'ASSIGNED DID'},
        {id: 'subscription_id', title: 'subscription id'},
        {id: 'principal_id', title: 'principal id'},
        {id: 'display_name', title: 'principal display_name'},
        {id: 'last_jwt_minted_ts', title: 'principal last_jwt_minted_ts'},
        {id: 'error', title: 'The error (if any) script has faced during data collection '},
      ],
      fieldDelimiter: ';'
    });

    await csvWriter.writeRecords(table);
  });
});
