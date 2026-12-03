const AcsDbCrudAPI = require('../../helpers/apis/ACS/1.1/db_crud_operations');

const acsDbCrudAPI = new AcsDbCrudAPI();


// the script is disabled to not run it accidentally
xdescribe('Cleanup ACS Test Account (@clean)', () => {
  
  let allAccountIds
  before('Load all account numbers', async () => {
     allAccountIds = [   
      //  remove this line and add comm seperated accountid need to delete.    
      // 'b1ca0e46-b7ab-4971-8678-2785edbfec07',
      // '3aa27a1e-2956-4eb7-9065-6116698887cb'
     ]
  });

  xit('cleanup the DIDs if related subscriptions are not in use (@clean )', async () => {
    console.log("----Start Processing-----")
    await acsDbCrudAPI.deleteAccountsAndRelatedData(allAccountIds);    
    console.log("----End Processing-----")    
  });
});
