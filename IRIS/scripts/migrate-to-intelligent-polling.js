#!/usr/bin/env node

/**
 * Script to migrate tests from waitForAPIResponse to waitForJobCompletion
 * 
 * Replaces patterns like:
 *   await consoleWait();
 *   await waitForAPIResponse(400000);
 *   response = await getJobInfodata(jobId);
 * 
 * With:
 *   response = await waitForJobCompletion(getJobInfodata, jobId, 400000);
 */

const fs = require('fs');

function migrateFile(filePath) {
  console.log(`Migrating: ${filePath}`);
  
  let content = fs.readFileSync(filePath, 'utf8');
  let migratedCount = 0;
  const warnings = [];
  
  // Pattern 1: Standard pattern with consoleWait
  // await consoleWait();
  // await waitForAPIResponse(TIMEOUT)
  // response = await getJobInfodata(jobId)
  const pattern1 = /(\s*)await consoleWait\(\);?\s*\n\s*await waitForAPIResponse\((\d+)\)\s*(?:\/\/[^\n]*)?\s*\n\s*response = await getJobInfodata\((\w+)\)/g;
  
  content = content.replace(pattern1, (match, indent, timeout, jobIdVar) => {
    migratedCount += 1;
    
    // Warn about suspiciously short timeouts
    if (parseInt(timeout) < 10000) {
      warnings.push(`Line with jobId '${jobIdVar}': timeout ${timeout}ms seems too short (< 10s). Please verify.`);
    }
    
    return `${indent}response = await waitForJobCompletion(getJobInfodata, ${jobIdVar}, ${timeout})`;
  });
  
  // Pattern 2: Without consoleWait
  // await waitForAPIResponse(TIMEOUT)
  // response = await getJobInfodata(jobId)
  const pattern2 = /(\s*)await waitForAPIResponse\((\d+)\)\s*(?:\/\/[^\n]*)?\s*\n\s*response = await getJobInfodata\((\w+)\)/g;
  
  content = content.replace(pattern2, (match, indent, timeout, jobIdVar) => {
    migratedCount += 1;
    return `${indent}response = await waitForJobCompletion(getJobInfodata, ${jobIdVar}, ${timeout})`;
  });
  
  // Pattern 3: Inline pattern (same line)
  // await consoleWait(); await waitForAPIResponse(TIMEOUT)
  const pattern3 = /(\s*)await consoleWait\(\);?\s*await waitForAPIResponse\((\d+)\)\s*(?:\/\/[^\n]*)?\s*\n\s*response = await getJobInfodata\((\w+)\)/g;
  
  content = content.replace(pattern3, (match, indent, timeout, jobIdVar) => {
    migratedCount += 1;
    return `${indent}response = await waitForJobCompletion(getJobInfodata, ${jobIdVar}, ${timeout})`;
  });
  
  // Pattern 4: With blank lines
  const pattern4 = /(\s*)await consoleWait\(\);?\s*\n\s*\n\s*await waitForAPIResponse\((\d+)\)\s*(?:\/\/[^\n]*)?\s*\n\s*\n\s*response = await getJobInfodata\((\w+)\)/g;
  
  content = content.replace(pattern4, (match, indent, timeout, jobIdVar) => {
    migratedCount += 1;
    return `${indent}response = await waitForJobCompletion(getJobInfodata, ${jobIdVar}, ${timeout})`;
  });
  
  fs.writeFileSync(filePath, content);
  console.log(`  Migrated ${migratedCount} instances`);
  
  if (warnings.length > 0) {
    console.log(`  ⚠️  WARNINGS:`);
    warnings.forEach(warning => console.log(`     ${warning}`));
  }
  
  return migratedCount;
}

// Migrate the main test file
const filesToMigrate = [
  'test/IRIS/IRISSEND.js'
];

let totalMigrated = 0;

for (const file of filesToMigrate) {
  if (fs.existsSync(file)) {
    totalMigrated += migrateFile(file);
  } else {
    console.log(`Skipping ${file} (not found)`);
  }
}

console.log(`\nTotal instances migrated: ${totalMigrated}`);
console.log('\nMigration complete! Please review the changes and run tests.');
