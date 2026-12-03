// Quick diagnostic to check if regression tests complete properly
const { execSync } = require('child_process');
const fs = require('fs');

console.log('Running regression tests...\n');

try {
  // Run regression and capture output
  const output = execSync('npm run regression', { 
    encoding: 'utf-8',
    stdio: 'pipe',
    maxBuffer: 10 * 1024 * 1024 // 10MB buffer
  });
  
  console.log('✓ Regression tests completed successfully');
  console.log('\nChecking for reports...');
  
  // Check if reports exist
  const jsonExists = fs.existsSync('reports/mochawesome/mochawesome.json');
  const htmlExists = fs.existsSync('reports/mochawesome/mochawesome.html');
  
  console.log(`JSON report: ${jsonExists ? '✓ EXISTS' : '✗ MISSING'}`);
  console.log(`HTML report: ${htmlExists ? '✓ EXISTS' : '✗ MISSING'}`);
  
  if (jsonExists && !htmlExists) {
    console.log('\n⚠ JSON exists but HTML is missing - mochawesome HTML generation failed');
    console.log('This usually means the test suite didn\'t complete properly');
  }
  
} catch (error) {
  console.error('✗ Regression tests failed or were interrupted');
  console.error(`Exit code: ${error.status}`);
  console.error('\nThis is likely why the HTML report isn\'t being generated.');
  console.error('The afterAll hook in globalHooks.js may not be running.');
}
