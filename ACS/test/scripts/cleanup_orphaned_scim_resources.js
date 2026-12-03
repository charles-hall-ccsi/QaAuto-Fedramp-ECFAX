/**
 * One-time cleanup script for orphaned SCIM test resources
 * 
 * This script cleans up principals and accounts that were left behind
 * from test runs before the cleanup bugs were fixed.
 * 
 * Usage: npx mocha test/scripts/cleanup_orphaned_scim_resources.js
 */

const IdentityAPI = require('../../helpers/apis/Identity/1.1');
const IdentityDbCrudAPI = require('../../helpers/apis/Identity/1.1/db_crud_operations');
const AcsDbCrudAPI = require('../../helpers/apis/ACS/1.1/db_crud_operations');

describe('Cleanup orphaned SCIM test resources', () => {
  const identityAPI = new IdentityAPI();
  const identityDbCrudAPI = new IdentityDbCrudAPI();
  const acsDbCrudAPI = new AcsDbCrudAPI();
  
  it('should find and delete orphaned test principals', async function() {
    this.timeout(300000); // 5 minutes
    
    console.log('\n=== Finding Orphaned Test Principals ===');
    
    // Get all principals
    const { body } = await identityAPI.getPrincipals({ size: 1000 });
    
    // Filter for test principals (created by SCIM tests)
    // Pattern: FirstName.LastName.{timestamp}@gmail.com
    const testPrincipals = body.principals.filter(p => {
      const email = p.subject?.email || '';
      return email.includes('@gmail.com') && /\d{13}/.test(email);
    });
    
    console.log(`Found ${testPrincipals.length} orphaned test principals:`);
    testPrincipals.forEach(p => {
      console.log(`  - ${p.subject.email} (${p.principal_id})`);
    });
    
    if (testPrincipals.length === 0) {
      console.log('✓ No orphaned principals found!');
      return;
    }
    
    // Delete them
    const principalIds = testPrincipals.map(p => p.principal_id);
    
    console.log('\n=== Deleting Orphaned Principals ===');
    await acsDbCrudAPI.deletePrincipalsAndRelatedData(principalIds);
    await identityDbCrudAPI.deletePrincipalsAndRelatedData(principalIds);
    
    console.log(`✓ Deleted ${principalIds.length} orphaned principals\n`);
  });
  
  it('should find and delete orphaned test accounts', async function() {
    this.timeout(300000); // 5 minutes
    
    console.log('\n=== Finding Orphaned Test Accounts ===');
    
    // Get all accounts
    const { body } = await acsDbCrudAPI.getAccounts({ size: 1000 });
    
    // Filter for test accounts
    // eslint-disable-next-line no-underscore-dangle
    const allAccounts = body._embedded?.db_accounts || [];
    const testAccounts = allAccounts.filter(a => 
      a.name.includes('ACS Test Account (can be deleted)') ||
      a.name.includes('Automatically created account') ||
      a.name.includes('ACS SCIM Test Account')
    );
    
    console.log(`Found ${testAccounts.length} orphaned test accounts:`);
    testAccounts.forEach(a => {
      console.log(`  - ${a.name} (${a.account_id})`);
    });
    
    if (testAccounts.length === 0) {
      console.log('✓ No orphaned accounts found!');
      return;
    }
    
    // Delete them (in reverse order to handle parent-child relationships)
    const accountIds = testAccounts.map(a => a.account_id);
    
    console.log('\n=== Deleting Orphaned Accounts ===');
    await acsDbCrudAPI.deleteAccountsAndRelatedData(accountIds);
    
    console.log(`✓ Deleted ${accountIds.length} orphaned accounts\n`);
  });
});
